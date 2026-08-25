import { app, shell, BrowserWindow, ipcMain, dialog, Notification } from 'electron'
import { autoUpdater } from 'electron-updater'
import { join, parse, resolve, extname } from 'path'
import { access, mkdir, readdir, stat, readFile, rename, unlink } from 'fs/promises'
import sharp from 'sharp'
import decodeHeic from 'heic-decode'
import icon from '../../resources/icon.png?asset'
import os from 'os'

// --- PERFORMANCE & MEMORY OPTIMIZATIONS ---
sharp.cache(false) // Zero-leak memory management during large batches
const totalCores = os.cpus().length
const CONCURRENCY_LIMIT = Math.max(1, Math.min(4, Math.floor(totalCores / 2)))
sharp.concurrency(CONCURRENCY_LIMIT)

const HEIC_EXTENSIONS = new Set(['.heic', '.heif', '.hif', '.heics', '.heifs'])
const INPUT_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
  '.hif',
  '.heics',
  '.heifs',
  '.gif',
  '.svg',
  '.bmp'
])
const OUTPUT_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'tiff'])
const FORMAT_ALIASES = {
  jpg: 'jpeg',
  tif: 'tiff',
  heic: 'jpeg',
  heif: 'jpeg',
  hif: 'jpeg',
  heics: 'jpeg',
  heifs: 'jpeg',
  svg: 'png',
  original: 'original'
}

let isOptimizationCancelled = false

function normalizeInputPaths(inputPaths) {
  if (!Array.isArray(inputPaths)) return []
  return [...new Set(inputPaths)]
    .filter((value) => typeof value === 'string' && value.trim().length > 0)
    .map((value) => resolve(value.trim()))
}

function isSupportedInput(filePath) {
  return INPUT_EXTENSIONS.has(extname(filePath).toLowerCase())
}

function toOutputExtension(format) {
  if (format === 'jpeg') return 'jpg'
  if (format === 'tiff') return 'tif'
  return format
}

async function decodeHeicToSharp(inputBuffer) {
  const { width, height, data } = await decodeHeic({ buffer: inputBuffer })
  return {
    width,
    height,
    pipeline: sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
      raw: { width, height, channels: 4 }
    })
  }
}

async function createImagePipeline(sourcePath) {
  const ext = extname(sourcePath).toLowerCase()
  if (HEIC_EXTENSIONS.has(ext)) {
    const inputBuffer = await readFile(sourcePath)
    const decoded = await decodeHeicToSharp(inputBuffer)
    return decoded.pipeline
  }

  try {
    return sharp(sourcePath, { failOn: 'none' }).rotate()
  } catch {
    // If it's a misnamed HEIC file
    const inputBuffer = await readFile(sourcePath)
    const decoded = await decodeHeicToSharp(inputBuffer)
    return decoded.pipeline
  }
}

async function getImageMetadata(sourcePath) {
  const ext = extname(sourcePath).toLowerCase()
  if (HEIC_EXTENSIONS.has(ext)) {
    const inputBuffer = await readFile(sourcePath)
    const { width, height } = await decodeHeic({ buffer: inputBuffer })
    return { width, height, format: 'heic' }
  }

  try {
    return await sharp(sourcePath, { failOn: 'none' }).metadata()
  } catch {
    const inputBuffer = await readFile(sourcePath)
    const { width, height } = await decodeHeic({ buffer: inputBuffer })
    return { width, height, format: 'heic' }
  }
}

function sanitizeOptions(options) {
  const parsedQuality = Number.parseInt(options?.quality, 10)
  const quality = Number.isFinite(parsedQuality) ? Math.min(100, Math.max(1, parsedQuality)) : 80

  const rawFormat = typeof options?.format === 'string' ? options.format.toLowerCase() : 'original'
  const format = FORMAT_ALIASES[rawFormat] ?? rawFormat
  const outputFormat = format === 'original' || OUTPUT_FORMATS.has(format) ? format : 'original'

  const outputDir =
    typeof options?.outputDir === 'string' && options.outputDir.trim().length > 0
      ? resolve(options.outputDir.trim())
      : ''

  const parsedWidth = Number.parseInt(options?.width, 10)
  const width = Number.isFinite(parsedWidth) && parsedWidth > 0 ? parsedWidth : null

  const parsedHeight = Number.parseInt(options?.height, 10)
  const height = Number.isFinite(parsedHeight) && parsedHeight > 0 ? parsedHeight : null

  const validFits = new Set(['inside', 'cover', 'fill', 'contain'])
  const fit = validFits.has(options?.fit) ? options.fit : 'inside'

  const parsedScale = Number.parseInt(options?.scalePercent, 10)
  const scalePercent = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : null

  const preserveMetadata = Boolean(options?.preserveMetadata)
  const lossless = Boolean(options?.lossless)
  const accelMode =
    options?.accelMode === 'gpu' || options?.accelMode === 'cpu' ? options.accelMode : 'auto'

  return {
    quality,
    format: outputFormat,
    outputDir,
    width,
    height,
    fit,
    scalePercent,
    preserveMetadata,
    lossless,
    accelMode
  }
}

function resolveOutputFormat(sourcePath, requestedFormat) {
  if (requestedFormat && requestedFormat !== 'original') return requestedFormat
  const sourceExtension = extname(sourcePath).toLowerCase().replace('.', '')
  const format = FORMAT_ALIASES[sourceExtension] ?? sourceExtension
  if (OUTPUT_FORMATS.has(format)) return format
  if (HEIC_EXTENSIONS.has(extname(sourcePath).toLowerCase())) return 'jpeg'
  return 'jpeg'
}

function getOutputDirectory(sourcePath, selectedOutputDir) {
  if (selectedOutputDir) return selectedOutputDir
  return join(parse(sourcePath).dir, 'optimized')
}

async function pathExists(targetPath) {
  try {
    await access(targetPath)
    return true
  } catch {
    return false
  }
}

async function getUniqueOutputPath(directory, baseName, extension) {
  let attempt = 0
  while (true) {
    const suffix = attempt === 0 ? '-optimized' : `-optimized-${attempt}`
    const candidatePath = join(directory, `${baseName}${suffix}.${extension}`)
    if (!(await pathExists(candidatePath))) return candidatePath
    attempt += 1
  }
}

function applyOutputFormat(pipeline, format, quality, lossless = false) {
  if (format === 'jpeg') {
    return pipeline.jpeg({ quality, mozjpeg: true })
  }
  if (format === 'png') {
    if (lossless) {
      return pipeline.png({ compressionLevel: 9, progressive: true })
    }
    const compressionLevel = Math.round(((100 - quality) / 100) * 9)
    return pipeline.png({ compressionLevel, quality, progressive: true })
  }
  if (format === 'webp') {
    return pipeline.webp({ quality, lossless: Boolean(lossless), effort: 4 })
  }
  if (format === 'avif') {
    return pipeline.avif({ quality, lossless: Boolean(lossless), effort: 4 })
  }
  if (format === 'tiff') {
    return pipeline.tiff({ quality, compression: 'jpeg' })
  }
  throw new Error(`Unsupported output format: ${format}`)
}

// Single-Layer (1-Layer Flat) Directory Reading
async function collectImageInputs(inputPaths) {
  const discovered = new Set()
  const images = []

  for (const currentPath of inputPaths) {
    if (!currentPath || discovered.has(currentPath)) continue

    discovered.add(currentPath)

    let currentStats
    try {
      currentStats = await stat(currentPath)
    } catch {
      continue
    }

    if (currentStats.isFile() && isSupportedInput(currentPath)) {
      images.push(currentPath)
    } else if (currentStats.isDirectory()) {
      let entries = []
      try {
        entries = await readdir(currentPath, { withFileTypes: true })
      } catch {
        continue
      }

      for (const entry of entries) {
        if (entry.isFile()) {
          const entryPath = join(currentPath, entry.name)
          if (isSupportedInput(entryPath) && !discovered.has(entryPath)) {
            discovered.add(entryPath)
            images.push(entryPath)
          }
        }
      }
    }
  }

  return images
}

async function writePipelineAtomic(pipeline, finalOutputPath) {
  const tempPath = `${finalOutputPath}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  try {
    await pipeline.toFile(tempPath)
    const tempStats = await stat(tempPath)
    if (tempStats.size === 0) {
      throw new Error('Encoded image resulted in 0 bytes')
    }
    await rename(tempPath, finalOutputPath)
    return tempStats
  } catch (error) {
    try {
      await unlink(tempPath)
    } catch {
      // ignore temp cleanup error
    }
    throw error
  }
}

async function optimizeImage(sourcePath, options) {
  const outputFormat = resolveOutputFormat(sourcePath, options.format)
  if (!outputFormat) throw new Error('Could not determine output format for this file.')

  const sourceStats = await stat(sourcePath)
  const outputDirectory = getOutputDirectory(sourcePath, options.outputDir)
  const outputExtension = toOutputExtension(outputFormat)
  const sourceName = parse(sourcePath).name

  await mkdir(outputDirectory, { recursive: true })
  const outputPath = await getUniqueOutputPath(outputDirectory, sourceName, outputExtension)

  let pipeline = await createImagePipeline(sourcePath)

  if (options.scalePercent) {
    const meta = await getImageMetadata(sourcePath)
    if (meta.width && meta.height) {
      const targetW = Math.max(1, Math.round(meta.width * (options.scalePercent / 100)))
      const targetH = Math.max(1, Math.round(meta.height * (options.scalePercent / 100)))
      pipeline = pipeline.resize(targetW, targetH, {
        fit: options.fit || 'inside',
        withoutEnlargement: true
      })
    }
  } else if (options.width || options.height) {
    pipeline = pipeline.resize(options.width, options.height, {
      fit: options.fit || (options.width && options.height ? 'fill' : 'inside'),
      withoutEnlargement: true
    })
  }

  if (options.preserveMetadata && !HEIC_EXTENSIONS.has(extname(sourcePath).toLowerCase())) {
    try {
      pipeline = pipeline.withMetadata({ icc: 'srgb' })
    } catch {
      try {
        pipeline = pipeline.withMetadata()
      } catch {
        // ignore
      }
    }
  }

  pipeline = applyOutputFormat(pipeline, outputFormat, options.quality, options.lossless)
  const optimizedStats = await writePipelineAtomic(pipeline, outputPath)

  const savedBytes = sourceStats.size - optimizedStats.size
  const savingsPercent =
    sourceStats.size > 0 ? Number(((savedBytes / sourceStats.size) * 100).toFixed(2)) : 0

  return {
    status: 'success',
    inputPath: sourcePath,
    outputPath,
    originalBytes: sourceStats.size,
    optimizedBytes: optimizedStats.size,
    savedBytes,
    savingsPercent,
    outputFormat: outputExtension,
    engine: 'cpu'
  }
}

async function optimizeRawImage(payload) {
  const { sourcePath, rawBuffer, width, height, channels = 4, options } = payload
  const sanitized = sanitizeOptions(options)
  const outputFormat = resolveOutputFormat(sourcePath, sanitized.format)
  if (!outputFormat) throw new Error('Could not determine output format for this file.')

  const sourceStats = await stat(sourcePath)
  const outputDirectory = getOutputDirectory(sourcePath, sanitized.outputDir)
  const outputExtension = toOutputExtension(outputFormat)
  const sourceName = parse(sourcePath).name

  await mkdir(outputDirectory, { recursive: true })
  const outputPath = await getUniqueOutputPath(outputDirectory, sourceName, outputExtension)

  const buffer = Buffer.isBuffer(rawBuffer) ? rawBuffer : Buffer.from(rawBuffer)
  let pipeline = sharp(buffer, {
    raw: {
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      channels: parseInt(channels, 10) || 4
    }
  })

  pipeline = applyOutputFormat(pipeline, outputFormat, sanitized.quality, sanitized.lossless)
  const optimizedStats = await writePipelineAtomic(pipeline, outputPath)

  const savedBytes = sourceStats.size - optimizedStats.size
  const savingsPercent =
    sourceStats.size > 0 ? Number(((savedBytes / sourceStats.size) * 100).toFixed(2)) : 0

  return {
    status: 'success',
    inputPath: sourcePath,
    outputPath,
    originalBytes: sourceStats.size,
    optimizedBytes: optimizedStats.size,
    savedBytes,
    savingsPercent,
    outputFormat: outputExtension,
    engine: 'gpu'
  }
}

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 860,
    show: false,
    autoHideMenuBar: true,
    icon: icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      devTools: false
    }
  })

  mainWindow.removeMenu()

  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isDevToolsKey =
      (input.control && input.shift && input.key.toLowerCase() === 'i') ||
      (input.meta && input.alt && input.key.toLowerCase() === 'i') ||
      input.key === 'F12'

    if (isDevToolsKey) {
      event.preventDefault()
    }
  })

  mainWindow.webContents.on('devtools-opened', () => {
    mainWindow.webContents.closeDevTools()
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('com.pixelspace')

  ipcMain.handle('optimizer:select-inputs', async () => {
    const selected = await dialog.showOpenDialog(mainWindow, {
      title: 'Select image files',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Images',
          extensions: [
            'jpg',
            'jpeg',
            'png',
            'webp',
            'avif',
            'heic',
            'heif',
            'hif',
            'heics',
            'heifs',
            'tif',
            'tiff',
            'gif',
            'svg',
            'bmp'
          ]
        }
      ]
    })
    if (selected.canceled) return []
    return normalizeInputPaths(selected.filePaths)
  })

  ipcMain.handle('optimizer:select-folder-input', async () => {
    const selected = await dialog.showOpenDialog(mainWindow, {
      title: 'Select a folder to process',
      properties: ['openDirectory']
    })
    if (selected.canceled || selected.filePaths.length === 0) return []
    return normalizeInputPaths(selected.filePaths)
  })

  ipcMain.handle('optimizer:select-output-folder', async () => {
    const selected = await dialog.showOpenDialog(mainWindow, {
      title: 'Select output folder',
      properties: ['openDirectory', 'createDirectory']
    })
    if (selected.canceled || selected.filePaths.length === 0) return ''
    return resolve(selected.filePaths[0])
  })

  ipcMain.handle('optimizer:open-path', async (_event, targetPath) => {
    if (typeof targetPath !== 'string' || targetPath.trim().length === 0) return false
    const normalizedPath = resolve(targetPath.trim())
    if (!(await pathExists(normalizedPath))) return false
    const openError = await shell.openPath(normalizedPath)
    return openError.length === 0
  })

  ipcMain.handle('optimizer:cancel', () => {
    isOptimizationCancelled = true
    return true
  })

  ipcMain.handle('optimizer:get-versions', () => {
    return {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      sharp: sharp.versions?.vips || 'libvips'
    }
  })

  ipcMain.handle('optimizer:get-gpu-info', async () => {
    try {
      const featureStatus = app.getGPUFeatureStatus()
      const basicInfo = await app.getGPUInfo('basic')
      return {
        featureStatus,
        basicInfo
      }
    } catch {
      return {
        featureStatus: {},
        basicInfo: {}
      }
    }
  })

  ipcMain.handle('optimizer:read-file-buffer', async (_event, filePath) => {
    if (!filePath || !(await pathExists(filePath))) {
      throw new Error('File not found')
    }
    const buf = await readFile(filePath)
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  })

  ipcMain.handle('optimizer:optimize-raw-image', async (_event, payload) => {
    return await optimizeRawImage(payload)
  })

  ipcMain.handle('optimizer:set-progress-bar', (_event, progressValue) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setProgressBar(typeof progressValue === 'number' ? progressValue : -1)
    }
    return true
  })

  ipcMain.handle('optimizer:show-notification', (_event, payload = {}) => {
    const { title = 'PixelSpace', body = '' } = payload
    try {
      if (Notification.isSupported()) {
        new Notification({ title, body, icon }).show()
      }
    } catch {
      // ignore
    }
    return true
  })

  ipcMain.handle('optimizer:get-preview', async (_event, payload = {}) => {
    const { sourcePath, options = {} } = payload
    if (!sourcePath || !(await pathExists(sourcePath))) {
      throw new Error('File not found')
    }

    const sourceStats = await stat(sourcePath)
    if (sourceStats.isDirectory()) {
      throw new Error('Cannot generate preview for a folder')
    }
    const sanitized = sanitizeOptions(options)
    const outputFormat = resolveOutputFormat(sourcePath, sanitized.format) || 'jpeg'

    const metadata = await getImageMetadata(sourcePath)

    // Fast original thumbnail
    let origThumbPipeline = await createImagePipeline(sourcePath)
    const origThumbBuffer = await origThumbPipeline
      .resize(600, 600, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer()

    const originalDataUrl = `data:image/jpeg;base64,${origThumbBuffer.toString('base64')}`

    // Preview pipeline simulation
    let previewPipeline = await createImagePipeline(sourcePath)

    if (sanitized.scalePercent) {
      if (metadata.width && metadata.height) {
        const targetW = Math.max(1, Math.round(metadata.width * (sanitized.scalePercent / 100)))
        const targetH = Math.max(1, Math.round(metadata.height * (sanitized.scalePercent / 100)))
        previewPipeline = previewPipeline.resize(targetW, targetH, {
          fit: sanitized.fit || 'inside',
          withoutEnlargement: true
        })
      }
    } else if (sanitized.width || sanitized.height) {
      previewPipeline = previewPipeline.resize(sanitized.width, sanitized.height, {
        fit: sanitized.fit || (sanitized.width && sanitized.height ? 'fill' : 'inside'),
        withoutEnlargement: true
      })
    }

    if (sanitized.preserveMetadata && !HEIC_EXTENSIONS.has(extname(sourcePath).toLowerCase())) {
      try {
        previewPipeline = previewPipeline.withMetadata()
      } catch {
        // ignore
      }
    }

    previewPipeline = applyOutputFormat(
      previewPipeline,
      outputFormat,
      sanitized.quality,
      sanitized.lossless
    )
    const compressedBuffer = await previewPipeline.toBuffer()

    const compressedThumbBuffer = await sharp(compressedBuffer, { failOn: 'none' })
      .resize(600, 600, { fit: 'inside', withoutEnlargement: true })
      .toFormat(outputFormat === 'original' ? 'jpeg' : outputFormat)
      .toBuffer()

    const mime =
      outputFormat === 'webp'
        ? 'image/webp'
        : outputFormat === 'avif'
          ? 'image/avif'
          : outputFormat === 'png'
            ? 'image/png'
            : 'image/jpeg'

    const previewDataUrl = `data:${mime};base64,${compressedThumbBuffer.toString('base64')}`
    const savedBytes = sourceStats.size - compressedBuffer.length
    const savingsPercent =
      sourceStats.size > 0 ? Number(((savedBytes / sourceStats.size) * 100).toFixed(2)) : 0

    return {
      original: {
        dataUrl: originalDataUrl,
        width: metadata.width,
        height: metadata.height,
        size: sourceStats.size,
        format: metadata.format || 'heic'
      },
      preview: {
        dataUrl: previewDataUrl,
        size: compressedBuffer.length,
        format: toOutputExtension(outputFormat),
        savingsPercent,
        savedBytes
      }
    }
  })

  ipcMain.handle('optimizer:optimize-images', async (_event, payload = {}) => {
    isOptimizationCancelled = false
    const options = sanitizeOptions(payload.options)
    const inputPaths = normalizeInputPaths(payload.inputPaths)
    const imagePaths = await collectImageInputs(inputPaths)
    const results = []

    if (imagePaths.length === 0) {
      return {
        total: 0,
        successCount: 0,
        failureCount: 0,
        results: [],
        outputDirectory: '',
        cancelled: false
      }
    }

    // Parallel Worker Pool with Bounded Concurrency to prevent memory spikes
    const concurrency = Math.max(1, Math.min(CONCURRENCY_LIMIT, imagePaths.length))
    let currentIndex = 0
    let completedCount = 0

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setProgressBar(0)
    }

    async function processWorker() {
      while (currentIndex < imagePaths.length) {
        if (isOptimizationCancelled) break

        const index = currentIndex++
        const imagePath = imagePaths[index]

        try {
          const optimized = await optimizeImage(imagePath, options)
          results.push(optimized)
        } catch (error) {
          results.push({
            status: 'error',
            inputPath: imagePath,
            message: error instanceof Error ? error.message : 'Unknown processing error'
          })
        }

        completedCount++
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setProgressBar(completedCount / imagePaths.length)
        }
        _event.sender.send('optimizer:progress', {
          current: completedCount,
          total: imagePaths.length,
          cancelled: isOptimizationCancelled
        })
      }
    }

    const workers = Array.from({ length: concurrency }, () => processWorker())
    await Promise.all(workers)

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setProgressBar(-1)
    }

    const successCount = results.filter((result) => result.status === 'success').length
    const failureCount = results.length - successCount

    const firstSuccess = results.find((r) => r.status === 'success')
    const outputDirectory = firstSuccess
      ? parse(firstSuccess.outputPath).dir
      : options.outputDir || ''

    return {
      total: results.length,
      successCount,
      failureCount,
      results,
      outputDirectory,
      cancelled: isOptimizationCancelled
    }
  })

  createWindow()

  // --- AUTO UPDATER ---
  if (!process.env['ELECTRON_RENDERER_URL']) {
    autoUpdater.autoDownload = false
    autoUpdater.checkForUpdates()
  }

  autoUpdater.on('update-available', (info) => {
    if (mainWindow) mainWindow.webContents.send('update_available', { version: info.version })
  })

  autoUpdater.on('update-downloaded', () => {
    if (mainWindow) mainWindow.webContents.send('update_downloaded')
  })

  ipcMain.handle('download_update', () => {
    autoUpdater.downloadUpdate()
  })

  ipcMain.handle('restart_app', () => {
    autoUpdater.quitAndInstall()
  })

  ipcMain.handle('open_releases_page', () => {
    shell.openExternal('https://github.com/SuyashSharma1710/PixelSpace/releases')
  })

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
