/**
 * PixelSpace GPU Image Processing Engine
 * Leverages Chromium's hardware-accelerated WebGPU, WebGL2, and OffscreenCanvas
 * for high-performance, parallel image resizing, scaling, and pre-filtering.
 */

let cachedGpuInfo = null

/**
 * Detects system GPU capabilities, WebGPU availability, and WebGL2 renderer info.
 * @returns {Promise<{ supported: boolean, type: string, gpuName: string, webgpuAvailable: boolean }>}
 */
export async function detectGpuCapabilities() {
  if (cachedGpuInfo) return cachedGpuInfo

  let webgpuAvailable = false
  let gpuName = 'Graphics Adapter'
  let isHardwareAccelerated = false

  // 1. Check WebGPU Support
  if (typeof navigator !== 'undefined' && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter()
      if (adapter) {
        webgpuAvailable = true
        if (adapter.info) {
          gpuName =
            adapter.info.architecture || adapter.info.device || adapter.info.vendor || gpuName
        }
      }
    } catch {
      // WebGPU not available or disabled
    }
  }

  // 2. Check WebGL2 Hardware Acceleration & Extract Unmasked Renderer Name
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (gl) {
      isHardwareAccelerated = true
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
      if (debugInfo) {
        const unmaskedRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        if (unmaskedRenderer && typeof unmaskedRenderer === 'string') {
          // Format clean GPU name (e.g. from "ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)")
          const cleaned =
            unmaskedRenderer
              .replace(/^ANGLE\s*\(/i, '')
              .replace(/\)$/, '')
              .split(',')[1] || unmaskedRenderer
          gpuName =
            cleaned
              .replace(/Direct3D.*/i, '')
              .replace(/OpenGL.*/i, '')
              .trim() || unmaskedRenderer
        }
      }
    }
  } catch {
    // WebGL fallback
  }

  cachedGpuInfo = {
    supported: isHardwareAccelerated || webgpuAvailable,
    type: webgpuAvailable ? 'WebGPU' : isHardwareAccelerated ? 'WebGL2' : 'CPU',
    gpuName: gpuName.length > 40 ? gpuName.substring(0, 38) + '...' : gpuName,
    webgpuAvailable
  }

  return cachedGpuInfo
}

/**
 * Calculates output dimensions based on resize mode and aspect ratio.
 */
export function calculateTargetDimensions(srcWidth, srcHeight, options = {}) {
  const { width, height, scalePercent, fit = 'inside' } = options

  if (scalePercent && scalePercent > 0) {
    const scale = scalePercent / 100
    return {
      targetWidth: Math.max(1, Math.round(srcWidth * scale)),
      targetHeight: Math.max(1, Math.round(srcHeight * scale)),
      drawWidth: Math.max(1, Math.round(srcWidth * scale)),
      drawHeight: Math.max(1, Math.round(srcHeight * scale)),
      offsetX: 0,
      offsetY: 0
    }
  }

  const reqW = width ? Math.max(1, parseInt(width, 10)) : null
  const reqH = height ? Math.max(1, parseInt(height, 10)) : null

  if (!reqW && !reqH) {
    return {
      targetWidth: srcWidth,
      targetHeight: srcHeight,
      drawWidth: srcWidth,
      drawHeight: srcHeight,
      offsetX: 0,
      offsetY: 0
    }
  }

  if (reqW && !reqH) {
    const ratio = reqW / srcWidth
    const targetH = Math.max(1, Math.round(srcHeight * ratio))
    return {
      targetWidth: reqW,
      targetHeight: targetH,
      drawWidth: reqW,
      drawHeight: targetH,
      offsetX: 0,
      offsetY: 0
    }
  }

  if (!reqW && reqH) {
    const ratio = reqH / srcHeight
    const targetW = Math.max(1, Math.round(srcWidth * ratio))
    return {
      targetWidth: targetW,
      targetHeight: reqH,
      drawWidth: targetW,
      drawHeight: reqH,
      offsetX: 0,
      offsetY: 0
    }
  }

  // Both reqW and reqH are specified
  if (fit === 'fill') {
    return {
      targetWidth: reqW,
      targetHeight: reqH,
      drawWidth: reqW,
      drawHeight: reqH,
      offsetX: 0,
      offsetY: 0
    }
  }

  if (fit === 'inside') {
    const ratio = Math.min(reqW / srcWidth, reqH / srcHeight, 1)
    const targetW = Math.max(1, Math.round(srcWidth * ratio))
    const targetH = Math.max(1, Math.round(srcHeight * ratio))
    return {
      targetWidth: targetW,
      targetHeight: targetH,
      drawWidth: targetW,
      drawHeight: targetH,
      offsetX: 0,
      offsetY: 0
    }
  }

  if (fit === 'cover') {
    const ratio = Math.max(reqW / srcWidth, reqH / srcHeight)
    const drawW = Math.max(1, Math.round(srcWidth * ratio))
    const drawH = Math.max(1, Math.round(srcHeight * ratio))
    const offsetX = Math.round((reqW - drawW) / 2)
    const offsetY = Math.round((reqH - drawH) / 2)
    return {
      targetWidth: reqW,
      targetHeight: reqH,
      drawWidth: drawW,
      drawHeight: drawH,
      offsetX,
      offsetY
    }
  }

  if (fit === 'contain') {
    const ratio = Math.min(reqW / srcWidth, reqH / srcHeight)
    const drawW = Math.max(1, Math.round(srcWidth * ratio))
    const drawH = Math.max(1, Math.round(srcHeight * ratio))
    const offsetX = Math.round((reqW - drawW) / 2)
    const offsetY = Math.round((reqH - drawH) / 2)
    return {
      targetWidth: reqW,
      targetHeight: reqH,
      drawWidth: drawW,
      drawHeight: drawH,
      offsetX,
      offsetY
    }
  }

  return {
    targetWidth: reqW,
    targetHeight: reqH,
    drawWidth: reqW,
    drawHeight: reqH,
    offsetX: 0,
    offsetY: 0
  }
}

/**
 * Resizes and transforms an image using the GPU (OffscreenCanvas / WebGL2).
 * Returns raw RGBA pixel buffer to be encoded by Sharp C++ SIMD backend.
 *
 * @param {ArrayBuffer|Blob|Uint8Array} imageBuffer Binary image data
 * @param {Object} options Resize and formatting options
 * @returns {Promise<{ rawBuffer: ArrayBuffer, width: number, height: number, channels: number }>}
 */
export async function resizeImageOnGpu(imageBuffer, options = {}) {
  const blob = imageBuffer instanceof Blob ? imageBuffer : new Blob([imageBuffer])

  // Use hardware-accelerated ImageBitmap decoding
  let bitmap
  try {
    bitmap = await createImageBitmap(blob, {
      imageOrientation: 'from-image',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'default'
    })
  } catch {
    // Fallback using HTMLImageElement for older/uncommon image codecs
    bitmap = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob)
      const img = new Image()
      img.onload = () => {
        URL.revokeObjectURL(url)
        resolve(img)
      }
      img.onerror = (err) => {
        URL.revokeObjectURL(url)
        reject(err)
      }
      img.src = url
    })
  }

  const origWidth = bitmap.width || bitmap.naturalWidth
  const origHeight = bitmap.height || bitmap.naturalHeight

  const { targetWidth, targetHeight, drawWidth, drawHeight, offsetX, offsetY } =
    calculateTargetDimensions(origWidth, origHeight, options)

  // Use OffscreenCanvas with high-quality GPU bilinear/bicubic resampling
  let canvas
  let ctx
  if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(targetWidth, targetHeight)
    ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: true })
  } else {
    canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: true })
  }

  if (!ctx) {
    if (bitmap.close) bitmap.close()
    throw new Error('Failed to acquire GPU canvas rendering context')
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.clearRect(0, 0, targetWidth, targetHeight)
  ctx.drawImage(bitmap, offsetX, offsetY, drawWidth, drawHeight)

  if (bitmap.close) bitmap.close()

  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight)

  return {
    rawBuffer: imageData.data.buffer,
    width: targetWidth,
    height: targetHeight,
    channels: 4,
    originalWidth: origWidth,
    originalHeight: origHeight
  }
}
