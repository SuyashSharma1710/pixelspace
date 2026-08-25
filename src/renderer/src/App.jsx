import { useState, useMemo } from 'react'
import FileDropZone from './components/FileDropZone'
import FolderDropZone from './components/FolderDropZone'
import ErrorBoundary from './components/ErrorBoundary'
import PreviewModal from './components/PreviewModal'
import ResultsTable from './components/ResultsTable'
import Versions from './components/Versions'
import { useTheme } from './hooks/useTheme'
import { useHardwareAcceleration } from './hooks/useHardwareAcceleration'
import { useAutoUpdater } from './hooks/useAutoUpdater'
import { useImageBatch } from './hooks/useImageBatch'
import { useOptimizer } from './hooks/useOptimizer'
import logoImg from './assets/icon.png'
import logomoon from './assets/moon.svg'
import logosun from './assets/sun.svg'

const IMAGE_EXTENSIONS = new Set([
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
])

function App() {
  const { theme, toggleTheme } = useTheme()
  const { accelMode, setAccelMode, gpuInfo } = useHardwareAcceleration()
  const {
    updateAvailable,
    updateVersion,
    updateDownloading,
    updateReady,
    updateDismissed,
    setUpdateDismissed,
    startDownload,
    restartApp,
    openReleases
  } = useAutoUpdater()

  const {
    inputPaths,
    inputMode,
    outputDir,
    setOutputDir,
    handlePathsAdded,
    handleRemoveItem,
    handleClear,
    handleBrowseInputs,
    handleBrowseFolderInput,
    handleSelectOutputFolder,
    handleSwitchMode
  } = useImageBatch()

  // Navigation State
  const [activeTab, setActiveTab] = useState('compress') // 'compress' | 'resize'

  // Image Processing Options
  const [format, setFormat] = useState('webp')
  const [quality, setQuality] = useState(80)
  const [lossless, setLossless] = useState(false)
  const [preserveMetadata, setPreserveMetadata] = useState(false)

  // Resizing Controls
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [fitMode, setFitMode] = useState('inside')
  const [scalePercent, setScalePercent] = useState('')
  const [enableResizeInCompress, setEnableResizeInCompress] = useState(false)

  // Preview Modal Target
  const [previewPath, setPreviewPath] = useState(null)

  // Dimension Presets
  const applyPresetScale = (pct) => {
    setScalePercent(pct ? String(pct) : '')
    setWidth('')
    setHeight('')
  }

  const applyPresetResolution = (w, h) => {
    setScalePercent('')
    setWidth(String(w))
    setHeight(String(h))
  }

  // Active options memo
  const currentOptions = useMemo(() => {
    const isCompressTab = activeTab === 'compress'
    const sendResize = !isCompressTab || enableResizeInCompress

    return {
      format,
      quality: parseInt(quality, 10) || 80,
      outputDir: outputDir || '',
      width: sendResize && width ? parseInt(width, 10) : undefined,
      height: sendResize && height ? parseInt(height, 10) : undefined,
      fit: fitMode,
      scalePercent: sendResize && scalePercent ? parseInt(scalePercent, 10) : undefined,
      preserveMetadata,
      lossless,
      accelMode
    }
  }, [
    activeTab,
    enableResizeInCompress,
    format,
    quality,
    outputDir,
    width,
    height,
    fitMode,
    scalePercent,
    preserveMetadata,
    lossless,
    accelMode
  ])

  // Optimization Hook
  const {
    isProcessing,
    isCancelling,
    results,
    progress,
    handleOptimize,
    handleCancel,
    handleClearResults
  } = useOptimizer({
    inputPaths,
    currentOptions,
    activeTab,
    enableResizeInCompress,
    width,
    height,
    scalePercent,
    accelMode,
    gpuInfo
  })

  return (
    <ErrorBoundary>
      <div className="app-shell">
        {/* --- HEADER TOP BAR --- */}
        <header className="app-header">
          <div className="logo-area">
            <img src={logoImg} alt="PixelSpace Logo" className="app-logo" />
            <span>PixelSpace</span>
          </div>

          <nav className="main-nav" aria-label="Main Navigation">
            <button
              type="button"
              className={`nav-item ${activeTab === 'compress' ? 'active' : ''}`}
              onClick={() => setActiveTab('compress')}
              aria-pressed={activeTab === 'compress'}
            >
              ⚡ Image Compress
            </button>
            <button
              type="button"
              className={`nav-item ${activeTab === 'resize' ? 'active' : ''}`}
              onClick={() => setActiveTab('resize')}
              aria-pressed={activeTab === 'resize'}
            >
              📐 Image Size Adjuster
            </button>
          </nav>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label="Toggle dark and light theme"
          >
            {theme === 'light' ? (
              <>
                <img src={logomoon} alt="" className="theme-icon" aria-hidden="true" /> Dark
              </>
            ) : (
              <>
                <img src={logosun} alt="" className="theme-icon" aria-hidden="true" /> Light
              </>
            )}
          </button>
        </header>

        {/* --- HERO SECTION --- */}
        {activeTab === 'compress' ? (
          <header className="hero">
            <p className="eyebrow">Local Engine • Parallel C++ &amp; GPU</p>
            <h1>Batch Image Optimizer</h1>
            <p className="hero-subtitle">
              Crush heavy images into modern WebP/AVIF formats at multi-core speeds right on your
              machine.
            </p>
          </header>
        ) : (
          <header className="hero">
            <p className="eyebrow">Local Engine • Precision Scaling</p>
            <h1>Image Size Adjuster</h1>
            <p className="hero-subtitle">
              Scale images to exact dimensions or percentage presets without distortion or blur.
            </p>
          </header>
        )}

        {/* --- MAIN INTERFACE GRID --- */}
        <div className="layout-grid">
          <main className="panel">
            <div className="panel-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
                <h2>Source Files</h2>
                {inputPaths.length > 0 && (
                  <span className="badge-count">
                    {inputPaths.length} {inputPaths.length === 1 ? 'item' : 'items'}
                  </span>
                )}
              </div>
              {inputPaths.length > 0 && (
                <button
                  type="button"
                  className="icon-button"
                  onClick={handleClear}
                  disabled={isProcessing}
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="panel-body-grid">
              {/* LEFT COLUMN: Input Mode Selector + DropZone + File List */}
              <div className="panel-body-left">
                <div className="input-mode-toggle" role="group" aria-label="Input Mode">
                  <button
                    type="button"
                    className={`mode-btn ${inputMode === 'files' ? 'active' : ''}`}
                    onClick={() => handleSwitchMode('files')}
                    disabled={isProcessing}
                    aria-pressed={inputMode === 'files'}
                  >
                    🖼 Drop Images
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${inputMode === 'folder' ? 'active' : ''}`}
                    onClick={() => handleSwitchMode('folder')}
                    disabled={isProcessing}
                    aria-pressed={inputMode === 'folder'}
                  >
                    📂 Select Folder
                  </button>
                </div>

                <div className="files-input-area">
                  {inputMode === 'files' ? (
                    <FileDropZone
                      onPathsAdded={handlePathsAdded}
                      onBrowse={handleBrowseInputs}
                      disabled={isProcessing}
                    />
                  ) : (
                    <FolderDropZone
                      onFolderSelected={(path) => handlePathsAdded([path])}
                      onBrowse={handleBrowseFolderInput}
                      disabled={isProcessing}
                    />
                  )}

                  {inputPaths.length > 0 && (
                    <div className="file-list-wrapper">
                      <div className="file-list-header">
                        <span>Selected Items ({inputPaths.length})</span>
                      </div>
                      <ul className="file-list" aria-label="Selected image files list">
                        {inputPaths.map((path, index) => {
                          const baseName = path.split(/[/\\]/).pop()
                          const ext = baseName.includes('.')
                            ? baseName.split('.').pop().toLowerCase()
                            : ''
                          const isFolder = inputMode === 'folder' || !IMAGE_EXTENSIONS.has(ext)
                          return (
                            <li key={index} className="file-list-item">
                              <span className="file-icon" aria-hidden="true">
                                {isFolder ? '📂' : '🖼️'}
                              </span>
                              <div className="file-info-group">
                                <span className="file-name-text">{baseName}</span>
                                <span className="file-path-sub" title={path}>
                                  {path}
                                </span>
                              </div>
                              <div className="item-actions">
                                {!isFolder && (
                                  <button
                                    type="button"
                                    className="item-btn preview"
                                    onClick={() => setPreviewPath(path)}
                                    title="Preview compression quality"
                                    disabled={isProcessing}
                                    aria-label={`Preview quality check for ${baseName}`}
                                  >
                                    👁️ Preview
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="item-btn remove"
                                  onClick={() => handleRemoveItem(index)}
                                  title="Remove item"
                                  disabled={isProcessing}
                                  aria-label={`Remove ${baseName}`}
                                >
                                  ✕
                                </button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Settings Controls */}
              <div className="panel-body-right">
                {/* 1. Output Location */}
                <div className="control-group">
                  <label htmlFor="output-location-field">Output Location</label>
                  <div className="output-location" id="output-location-field">
                    <span className={`output-location-path ${outputDir ? 'has-value' : ''}`}>
                      {outputDir || 'Default — /optimized subfolder next to source'}
                    </span>
                    {outputDir && (
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => setOutputDir('')}
                        disabled={isProcessing}
                        title="Reset to default"
                        aria-label="Reset output directory to default"
                      >
                        ✕
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-button"
                      onClick={handleSelectOutputFolder}
                      disabled={isProcessing}
                    >
                      Browse
                    </button>
                  </div>
                </div>

                {/* 2. Hardware Acceleration Toggle */}
                <div className="control-group">
                  <div className="quality-row">
                    <label>Hardware Acceleration</label>
                    <span className={`accel-badge ${accelMode === 'cpu' ? 'cpu' : 'gpu'}`}>
                      {accelMode === 'cpu'
                        ? '💻 CPU (libvips)'
                        : `⚡ GPU (${gpuInfo?.type || 'WebGL2'})`}
                    </span>
                  </div>
                  <div
                    className="accel-mode-toggle"
                    role="group"
                    aria-label="Hardware Acceleration Mode"
                  >
                    <button
                      type="button"
                      className={`accel-btn ${accelMode === 'auto' ? 'active' : ''}`}
                      onClick={() => setAccelMode('auto')}
                      disabled={isProcessing}
                      title="Auto: Use GPU acceleration when resizing/filtering, CPU for bitstream compression"
                      aria-pressed={accelMode === 'auto'}
                    >
                      ⚡ Auto
                    </button>
                    <button
                      type="button"
                      className={`accel-btn ${accelMode === 'gpu' ? 'active' : ''}`}
                      onClick={() => setAccelMode('gpu')}
                      disabled={isProcessing}
                      title="Force GPU (WebGL2 / WebGPU) hardware pipeline"
                      aria-pressed={accelMode === 'gpu'}
                    >
                      🎮 GPU
                    </button>
                    <button
                      type="button"
                      className={`accel-btn ${accelMode === 'cpu' ? 'active' : ''}`}
                      onClick={() => setAccelMode('cpu')}
                      disabled={isProcessing}
                      title="Pure CPU: Parallel libvips C++ SIMD engine"
                      aria-pressed={accelMode === 'cpu'}
                    >
                      💻 CPU
                    </button>
                  </div>
                  {gpuInfo?.gpuName && (
                    <div className="gpu-device-hint" title={gpuInfo.gpuName}>
                      <span className="gpu-dot" aria-hidden="true" /> {gpuInfo.gpuName}
                    </div>
                  )}
                </div>

                {/* 3. Format & Quality Controls */}
                <div className="control-group">
                  <label htmlFor="format-select">Output Format</label>
                  <select
                    id="format-select"
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    disabled={isProcessing}
                  >
                    <option value="webp">WebP (Modern, High Compression)</option>
                    <option value="avif">AVIF (Next-Gen, Ultra Compact)</option>
                    <option value="jpeg">JPEG (Universal MozJPEG)</option>
                    <option value="png">PNG (Lossless / Transparent)</option>
                    <option value="original">Keep Original Format</option>
                  </select>
                </div>

                {/* Quality Slider (unless PNG lossless) */}
                {!(format === 'png' && lossless) && (
                  <div className="control-group">
                    <div className="quality-row">
                      <label htmlFor="quality-slider">Quality ({quality}%)</label>
                      <span className="quality-hint">
                        {quality >= 85
                          ? 'High Fidelity'
                          : quality >= 65
                            ? 'Balanced Web'
                            : 'Aggressive'}
                      </span>
                    </div>
                    <input
                      id="quality-slider"
                      type="range"
                      min="1"
                      max="100"
                      value={quality}
                      onChange={(e) => setQuality(e.target.value)}
                      disabled={isProcessing || (format === 'webp' && lossless)}
                      aria-valuemin="1"
                      aria-valuemax="100"
                      aria-valuenow={quality}
                    />
                  </div>
                )}

                {/* Format Specific Switches */}
                <div className="toggles-grid">
                  {(format === 'webp' || format === 'png' || format === 'avif') && (
                    <label className="toggle-row">
                      <span className="toggle-label">Lossless Mode</span>
                      <span className="toggle-switch">
                        <input
                          type="checkbox"
                          checked={lossless}
                          onChange={(e) => setLossless(e.target.checked)}
                          disabled={isProcessing}
                        />
                        <span className="toggle-track" />
                      </span>
                    </label>
                  )}

                  <label className="toggle-row">
                    <span className="toggle-label">Preserve EXIF Metadata</span>
                    <span className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={preserveMetadata}
                        onChange={(e) => setPreserveMetadata(e.target.checked)}
                        disabled={isProcessing}
                      />
                      <span className="toggle-track" />
                    </span>
                  </label>
                </div>

                {/* Tab Specific: Compress Tab Optional Resizing */}
                {activeTab === 'compress' && (
                  <label className="toggle-row highlight-toggle">
                    <span className="toggle-label">📐 Also Resize Images</span>
                    <span className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={enableResizeInCompress}
                        onChange={(e) => setEnableResizeInCompress(e.target.checked)}
                        disabled={isProcessing}
                      />
                      <span className="toggle-track" />
                    </span>
                  </label>
                )}

                {/* Resizing Configuration (Shown in Resize tab OR when enabled in Compress tab) */}
                {(activeTab === 'resize' || enableResizeInCompress) && (
                  <div className="resize-controls-card">
                    <div className="preset-badges-group">
                      <span className="preset-label">Scale Presets:</span>
                      <button
                        type="button"
                        className={`preset-btn ${scalePercent === '25' ? 'active' : ''}`}
                        onClick={() => applyPresetScale(25)}
                        disabled={isProcessing}
                      >
                        25%
                      </button>
                      <button
                        type="button"
                        className={`preset-btn ${scalePercent === '50' ? 'active' : ''}`}
                        onClick={() => applyPresetScale(50)}
                        disabled={isProcessing}
                      >
                        50%
                      </button>
                      <button
                        type="button"
                        className={`preset-btn ${scalePercent === '75' ? 'active' : ''}`}
                        onClick={() => applyPresetScale(75)}
                        disabled={isProcessing}
                      >
                        75%
                      </button>
                      <button
                        type="button"
                        className={`preset-btn ${scalePercent === '200' ? 'active' : ''}`}
                        onClick={() => applyPresetScale(200)}
                        disabled={isProcessing}
                      >
                        200% (2x)
                      </button>
                    </div>

                    <div className="preset-badges-group" style={{ marginTop: 'var(--space-xs)' }}>
                      <span className="preset-label">Resolutions:</span>
                      <button
                        type="button"
                        className="preset-btn"
                        onClick={() => applyPresetResolution(1920, 1080)}
                        disabled={isProcessing}
                      >
                        1080p FHD
                      </button>
                      <button
                        type="button"
                        className="preset-btn"
                        onClick={() => applyPresetResolution(3840, 2160)}
                        disabled={isProcessing}
                      >
                        4K UHD
                      </button>
                      <button
                        type="button"
                        className="preset-btn"
                        onClick={() => applyPresetResolution(1080, 1080)}
                        disabled={isProcessing}
                      >
                        1:1 Square
                      </button>
                    </div>

                    <div className="dimensions-row">
                      <div className="control-group" style={{ flex: 1, marginBottom: 0 }}>
                        <label htmlFor="target-width">Width (px)</label>
                        <input
                          id="target-width"
                          type="number"
                          placeholder="e.g. 1920"
                          value={width}
                          onChange={(e) => {
                            setWidth(e.target.value)
                            setScalePercent('')
                          }}
                          disabled={isProcessing}
                          min="1"
                        />
                      </div>
                      <div className="control-group" style={{ flex: 1, marginBottom: 0 }}>
                        <label htmlFor="target-height">Height (px)</label>
                        <input
                          id="target-height"
                          type="number"
                          placeholder="e.g. 1080"
                          value={height}
                          onChange={(e) => {
                            setHeight(e.target.value)
                            setScalePercent('')
                          }}
                          disabled={isProcessing}
                          min="1"
                        />
                      </div>
                    </div>

                    <div
                      className="control-group"
                      style={{ marginTop: 'var(--space-xs)', marginBottom: 0 }}
                    >
                      <label htmlFor="fit-mode-select">Aspect Ratio Fit Mode</label>
                      <select
                        id="fit-mode-select"
                        value={fitMode}
                        onChange={(e) => setFitMode(e.target.value)}
                        disabled={isProcessing}
                      >
                        <option value="inside">Preserve Ratio (Inside bounding box)</option>
                        <option value="cover">Crop to Fill (Cover dimensions)</option>
                        <option value="contain">Contain (Letterbox)</option>
                        <option value="fill">Exact Stretch (Fill without cropping)</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Primary Action Buttons & Cancellation */}
                <div className="action-buttons-wrap">
                  {!isProcessing ? (
                    <button
                      type="button"
                      className="button primary run-button"
                      onClick={handleOptimize}
                      disabled={inputPaths.length === 0}
                    >
                      {activeTab === 'compress'
                        ? `Optimize ${inputPaths.length} Item(s)`
                        : `Resize ${inputPaths.length} Item(s)`}
                    </button>
                  ) : (
                    <div className="processing-actions">
                      <button
                        type="button"
                        className="button primary run-button is-busy"
                        disabled
                        aria-busy="true"
                      >
                        {progress
                          ? `Processing ${progress.current} / ${progress.total}...`
                          : 'Optimizing...'}
                      </button>
                      <button
                        type="button"
                        className="button button-danger"
                        onClick={handleCancel}
                        disabled={isCancelling}
                        aria-label="Cancel current optimization batch"
                      >
                        {isCancelling ? 'Cancelling...' : 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>

          {/* Results Summary Section */}
          <ResultsTable results={results} onClear={handleClearResults} />
        </div>

        {/* Footer info and versions */}
        <footer className="app-footer">
          <Versions />
        </footer>

        {/* Modal for Quality Preview */}
        {previewPath && (
          <PreviewModal
            filePath={previewPath}
            options={currentOptions}
            onClose={() => setPreviewPath(null)}
          />
        )}

        {/* Auto-updater Notification Toast */}
        {updateAvailable && !updateDismissed && (
          <aside className="update-banner" role="alert" aria-live="polite">
            <div className="update-banner-head">
              <span className="update-title">🎉 Update Available!</span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setUpdateDismissed(true)}
                title="Dismiss"
                aria-label="Dismiss update banner"
              >
                ✕
              </button>
            </div>
            <p className="update-desc">PixelSpace v{updateVersion} is ready to download.</p>
            <div className="update-btn-group">
              {!updateReady && !updateDownloading && (
                <button type="button" className="button primary" onClick={startDownload}>
                  Download Update
                </button>
              )}
              {updateDownloading && (
                <button type="button" className="button primary" disabled>
                  Downloading...
                </button>
              )}
              {updateReady && (
                <button type="button" className="button primary" onClick={restartApp}>
                  Restart &amp; Install
                </button>
              )}
              <button type="button" className="link-btn" onClick={openReleases}>
                View Release Notes
              </button>
            </div>
          </aside>
        )}
      </div>
    </ErrorBoundary>
  )
}

export default App
