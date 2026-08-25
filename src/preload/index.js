import { contextBridge, ipcRenderer, webUtils } from 'electron'

const api = {
  selectInputs: () => ipcRenderer.invoke('optimizer:select-inputs'),
  selectFolderInput: () => ipcRenderer.invoke('optimizer:select-folder-input'),
  selectOutputFolder: () => ipcRenderer.invoke('optimizer:select-output-folder'),
  openPath: (targetPath) => ipcRenderer.invoke('optimizer:open-path', targetPath),
  optimizeImages: (payload) => ipcRenderer.invoke('optimizer:optimize-images', payload),
  cancelOptimization: () => ipcRenderer.invoke('optimizer:cancel'),
  getPreview: (payload) => ipcRenderer.invoke('optimizer:get-preview', payload),
  getVersions: () => ipcRenderer.invoke('optimizer:get-versions'),
  getGpuInfo: () => ipcRenderer.invoke('optimizer:get-gpu-info'),
  readFileBuffer: (filePath) => ipcRenderer.invoke('optimizer:read-file-buffer', filePath),
  optimizeRawImage: (payload) => ipcRenderer.invoke('optimizer:optimize-raw-image', payload),
  setProgressBar: (progressValue) =>
    ipcRenderer.invoke('optimizer:set-progress-bar', progressValue),
  showNotification: (payload) => ipcRenderer.invoke('optimizer:show-notification', payload),

  onProgress: (callback) => {
    ipcRenderer.on('optimizer:progress', (_, data) => callback(data))
  },
  removeProgressListener: () => ipcRenderer.removeAllListeners('optimizer:progress'),

  // --- AUTO UPDATER BRIDGE ---
  onUpdateAvailable: (callback) => ipcRenderer.on('update_available', (_, info) => callback(info)),
  onUpdateDownloaded: (callback) => ipcRenderer.on('update_downloaded', () => callback()),
  downloadUpdate: () => ipcRenderer.invoke('download_update'),
  restartApp: () => ipcRenderer.invoke('restart_app'),
  openReleasesPage: () => ipcRenderer.invoke('open_releases_page'),

  // Use Electron's native webUtils to securely extract hidden OS path
  getFilePath: (file) => {
    if (typeof webUtils !== 'undefined' && webUtils.getPathForFile) {
      return webUtils.getPathForFile(file)
    }
    return file.path
  }
}

try {
  contextBridge.exposeInMainWorld('electronAPI', api)
} catch (error) {
  console.error(error)
}
