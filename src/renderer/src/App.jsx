import { useState, useEffect, useMemo } from 'react'
import FileDropZone from './components/FileDropZone'
import FolderDropZone from './components/FolderDropZone'
import ErrorBoundary from './components/ErrorBoundary'
import PreviewModal from './components/PreviewModal'
import ResultsTable from './components/ResultsTable'
import logoImg from './assets/icon.png'
import logomoon from './assets/moon.svg'
import logosun from './assets/sun.svg'

function App() {
  // 1. Theme State with LocalStorage Persistence
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('pixelspace_theme')
      if (saved === 'light' || saved === 'dark') return saved
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
    } catch {
      return 'light'
    }
  })

  // Navigation State
  const [activeTab, setActiveTab] = useState('compress') // 'compress' | 'resize'

  // Image Processing Options
  const [inputPaths, setInputPaths] = useState([])
  const [inputMode, setInputMode] = useState('files') // 'files' | 'folder'
  const [outputDir, setOutputDir] = useState('')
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

  // Execution & Progress State
  const [isProcessing, setIsProcessing] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [results, setResults] = useState(null)
  const [progress, setProgress] = useState(null) // { current, total, cancelled }

  // Preview Modal Target
  const [previewPath, setPreviewPath] = useState(null)

  // Auto-updater State
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [updateVersion, setUpdateVersion] = useState('')
  const [updateDownloading, setUpdateDownloading] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const [updateDismissed, setUpdateDismissed] = useState(false)

  // Wire up progress listener
  useEffect(() => {
    window.electronAPI.onProgress((data) => setProgress(data))
    return () => window.electronAPI.removeProgressListener()
  }, [])

  // Wire up auto-updater listeners
  useEffect(() => {
    window.electronAPI.onUpdateAvailable((info) => {
      setUpdateAvailable(true)
      if (info?.version) setUpdateVersion(info.version)
    })
    window.electronAPI.onUpdateDownloaded(() => {
      setUpdateDownloading(false)
      setUpdateReady(true)
    })
  }, [])

  // Apply theme to document element and persist
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('pixelspace_theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    if (document.startViewTransition) {
      document.startViewTransition(() => {
        setTheme(next)
      })
    } else {
      setTheme(next)
    }
  }

  // Path handlers
  const handlePathsAdded = (newPaths) => {
    setInputPaths((prev) => [...new Set([...prev, ...newPaths])])
  }

  const handleRemoveItem = (indexToRemove) => {
    setInputPaths((prev) => prev.filter((_, idx) => idx !== indexToRemove))
  }

  const handleClear = () => {
    setInputPaths([])
    setResults(null)
    setProgress(null)
  }

  const handleBrowseInputs = async () => {
    const selected = await window.electronAPI.selectInputs()
    if (selected && selected.length > 0) {
      handlePathsAdded(selected)
    }
  }

  const handleBrowseFolderInput = async () => {
    const selected = await window.electronAPI.selectFolderInput()
    if (selected && selected.length > 0) {
      handlePathsAdded(selected)
    }
  }

  const handleSelectOutputFolder = async () => {
    const selected = await window.electronAPI.selectOutputFolder()
    if (selected) setOutputDir(selected)
  }

  const handleSwitchMode = (mode) => {
    if (mode === inputMode) return
    setInputMode(mode)
    setInputPaths([])
    setResults(null)
  }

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
      lossless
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
    lossless
  ])

  // Optimize Execution
  const handleOptimize = async () => {
    if (inputPaths.length === 0) return

    setIsProcessing(true)
    setIsCancelling(false)
    setResults(null)
    setProgress(null)

    const payload = {
      inputPaths,
      options: currentOptions
    }

    try {
      const response = await window.electronAPI.optimizeImages(payload)
      setResults(response)
    } catch (error) {
      console.error('Optimization failed:', error)
    } finally {
      setIsProcessing(false)
      setIsCancelling(false)
      setProgress(null)
    }
  }

  const handleCancel = async () => {
    setIsCancelling(true)
    try {
      await window.electronAPI.cancelOptimization()
    } catch (err) {
      console.error('Failed to cancel:', err)
    }
  }

  return (
    <ErrorBoundary>
      <div className="app-shell">
        {/* --- HEADER TOP BAR --- */}
        <header className="app-header">
          <div className="logo-area">
            <img src={logoImg} alt="PixelSpace Logo" className="app-logo" />
            <span>PixelSpace</span>
          </div>

          <nav className="main-nav">
            <button
              type="button"
              className={`nav-item ${activeTab === 'compress' ? 'active' : ''}`}
              onClick={() => setActiveTab('compress')}
            >
              ⚡ Image Compress
            </button>
            <button
              type="button"
              className={`nav-item ${activeTab === 'resize' ? 'active' : ''}`}
              onClick={() => setActiveTab('resize')}
            >
              📐 Image Size Adjuster
            </button>
          </nav>

          <button type="button" className="theme-toggle" onClick={toggleTheme}>
            {theme === 'light' ? (
              <>
                <img src={logomoon} alt="Dark Mode" className="theme-icon" /> Dark
              </>
            ) : (
              <>
                <img src={logosun} alt="Light Mode" className="theme-icon" /> Light
              </>
            )}
          </button>
        </header>

        {/* --- HERO SECTION --- */}
        {activeTab === 'compress' ? (
          <header className="hero">
            <p className="eyebrow">Local Engine • Parallel C++</p>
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
                <div className="input-mode-toggle">
                  <button
                    type="button"
                    className={`mode-btn ${inputMode === 'files' ? 'active' : ''}`}
                    onClick={() => handleSwitchMode('files')}
                    disabled={isProcessing}
                  >
                    🖼 Drop Images
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${inputMode === 'folder' ? 'active' : ''}`}
                    onClick={() => handleSwitchMode('folder')}
                    disabled={isProcessing}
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
                      <ul className="file-list">
                        {inputPaths.map((path, index) => {
                          const baseName = path.split(/[/\\]/).pop()
                          return (
                            <li key={index} className="file-list-item">
                              <span className="file-icon">
                                {inputMode === 'folder' && index === 0 && !path.includes('.')
                                  ? '📂'
                                  : '🖼️'}
                              </span>
                              <div className="file-info-group">
                                <span className="file-name-text">{baseName}</span>
                                <span className="file-path-sub" title={path}>
                                  {path}
                                </span>
                              </div>
                              <div className="item-actions">
                                <button
                                  type="button"
                                  className="item-btn preview"
                                  onClick={() => setPreviewPath(path)}
                                  title="Preview compression quality"
                                  disabled={isProcessing}
                                >
                                  👁️ Preview
                                </button>
                                <button
                                  type="button"
                                  className="item-btn remove"
                                  onClick={() => handleRemoveItem(index)}
                                  title="Remove item"
                                  disabled={isProcessing}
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
                  <label>Output Location</label>
                  <div className="output-location">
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

                {/* 2. Format & Quality Controls */}
                <div className="control-group">
                  <label>Output Format</label>
                  <select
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
                      <label>Quality ({quality}%)</label>
                      <span className="quality-hint">
                        {quality >= 85
                          ? 'High Fidelity'
                          : quality >= 65
                            ? 'Balanced Web'
                            : 'Aggressive'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={quality}
                      onChange={(e) => setQuality(e.target.value)}
                      disabled={isProcessing || (format === 'webp' && lossless)}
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
                        <label>Width (px)</label>
                        <input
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
                        <label>Height (px)</label>
                        <input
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
                      <label>Aspect Ratio Fit Mode</label>
                      <select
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
                      <button type="button" className="button primary run-button is-busy" disabled>
                        {progress
                          ? `Processing ${progress.current} / ${progress.total}...`
                          : 'Optimizing...'}
                      </button>
                      <button
                        type="button"
                        className="button button-danger"
                        onClick={handleCancel}
                        disabled={isCancelling}
                      >
                        {isCancelling ? 'Cancelling...' : 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Progress Bar Indicator */}
                {isProcessing && progress && (
                  <div className="progress-section">
                    <div className="progress-bar-track">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${Math.round((progress.current / progress.total) * 100)}%`
                        }}
                      />
                    </div>
                    <div className="progress-info-row">
                      <span>{Math.round((progress.current / progress.total) * 100)}% complete</span>
                      <span>
                        {progress.current} of {progress.total} images
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>

          {/* --- RESULTS PANEL --- */}
          {results && <ResultsTable results={results} onClear={handleClear} />}
        </div>

        {/* --- PREVIEW MODAL --- */}
        {previewPath && (
          <PreviewModal
            filePath={previewPath}
            options={currentOptions}
            onClose={() => setPreviewPath(null)}
          />
        )}

        {/* --- AUTO-UPDATE BANNER --- */}
        {updateAvailable && !updateDismissed && (
          <div className="update-banner">
            <div className="update-banner-head">
              <span className="update-title">Update Available 🚀</span>
              {!updateReady && !updateDownloading && (
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setUpdateDismissed(true)}
                  title="Dismiss"
                >
                  ✕
                </button>
              )}
            </div>

            <p className="update-desc">
              {updateVersion
                ? `v${updateVersion} is ready to download. `
                : 'A new version is available. '}
              <button
                type="button"
                className="link-btn"
                onClick={() => window.electronAPI.openReleasesPage()}
              >
                {"What's new?"}
              </button>
            </p>

            {updateReady ? (
              <button
                type="button"
                className="button primary"
                onClick={() => window.electronAPI.restartApp()}
              >
                Restart &amp; Install
              </button>
            ) : updateDownloading ? (
              <p className="update-subtext">Downloading update in the background...</p>
            ) : (
              <div className="update-btn-group">
                <button
                  type="button"
                  className="button primary"
                  onClick={() => {
                    setUpdateDownloading(true)
                    window.electronAPI.downloadUpdate()
                  }}
                >
                  Download Update
                </button>
                <button type="button" className="button" onClick={() => setUpdateDismissed(true)}>
                  Later
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </ErrorBoundary>
  )
}

export default App
