import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
}

function PreviewModal({ filePath, options, onClose }) {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [viewMode, setViewMode] = useState('split') // 'split' | 'original' | 'preview'
  const [sliderPos, setSliderPos] = useState(50)

  useEffect(() => {
    let mounted = true

    window.electronAPI
      .getPreview({ sourcePath: filePath, options })
      .then((res) => {
        if (mounted) {
          setData(res)
          setError(null)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err?.message || 'Failed to generate preview')
          setLoading(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [filePath, options])

  const fileName = filePath ? filePath.split(/[/\\]/).pop() : 'Image Preview'

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container preview-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <h3>Image Preview &amp; Quality Check</h3>
            <span className="modal-filename" title={filePath}>
              {fileName}
            </span>
          </div>
          <button className="icon-button" onClick={onClose} title="Close Preview">
            ✕
          </button>
        </div>

        <div className="modal-body">
          {loading && (
            <div className="preview-loading-state">
              <div className="spinner" />
              <p>Simulating compression with current settings...</p>
            </div>
          )}

          {error && (
            <div className="preview-error-state">
              <p>⚠️ {error}</p>
            </div>
          )}

          {!loading && !error && data && (
            <>
              {/* Metrics Header Bar */}
              <div className="preview-stats-bar">
                <div className="stat-card">
                  <span className="stat-label">Original</span>
                  <span className="stat-val">{formatBytes(data.original.size)}</span>
                  <span className="stat-sub">
                    {data.original.width} × {data.original.height} px (
                    {data.original.format.toUpperCase()})
                  </span>
                </div>

                <div className="stat-arrow">➔</div>

                <div className="stat-card highlight">
                  <span className="stat-label">Compressed Output</span>
                  <span className="stat-val">{formatBytes(data.preview.size)}</span>
                  <span className="stat-sub">Format: {data.preview.format.toUpperCase()}</span>
                </div>

                <div className="stat-card savings">
                  <span className="stat-label">Estimated Savings</span>
                  <span
                    className={`stat-val ${
                      data.preview.savingsPercent > 0 ? 'text-success' : 'text-warning'
                    }`}
                  >
                    {data.preview.savingsPercent > 0
                      ? `-${data.preview.savingsPercent}%`
                      : `${data.preview.savingsPercent}%`}
                  </span>
                  <span className="stat-sub">
                    {data.preview.savedBytes > 0
                      ? `Saved ${formatBytes(data.preview.savedBytes)}`
                      : 'Similar size'}
                  </span>
                </div>
              </div>

              {/* View Mode Switcher */}
              <div className="preview-mode-bar">
                <div className="input-mode-toggle" style={{ margin: 0 }}>
                  <button
                    type="button"
                    className={`mode-btn ${viewMode === 'split' ? 'active' : ''}`}
                    onClick={() => setViewMode('split')}
                  >
                    ↔️ Interactive Split
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${viewMode === 'original' ? 'active' : ''}`}
                    onClick={() => setViewMode('original')}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${viewMode === 'preview' ? 'active' : ''}`}
                    onClick={() => setViewMode('preview')}
                  >
                    Compressed
                  </button>
                </div>
              </div>

              {/* Comparison Canvas Area */}
              <div className="preview-stage">
                {viewMode === 'original' && (
                  <div className="preview-single-view">
                    <img src={data.original.dataUrl} alt="Original Preview" />
                    <span className="image-badge">Original</span>
                  </div>
                )}

                {viewMode === 'preview' && (
                  <div className="preview-single-view">
                    <img src={data.preview.dataUrl} alt="Compressed Preview" />
                    <span className="image-badge">Compressed ({data.preview.format})</span>
                  </div>
                )}

                {viewMode === 'split' && (
                  <div className="preview-split-container">
                    {/* Underlying Compressed Image */}
                    <div className="preview-layer">
                      <img src={data.preview.dataUrl} alt="Compressed" />
                      <span className="image-badge right">Compressed</span>
                    </div>

                    {/* Clipped Original Image */}
                    <div
                      className="preview-layer clip-layer"
                      style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                    >
                      <img src={data.original.dataUrl} alt="Original" />
                      <span className="image-badge left">Original</span>
                    </div>

                    {/* Divider Line */}
                    <div className="split-divider" style={{ left: `${sliderPos}%` }}>
                      <div className="split-handle">⇹</div>
                    </div>

                    {/* Interactive Slider Input */}
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={sliderPos}
                      onChange={(e) => setSliderPos(Number(e.target.value))}
                      className="split-slider-control"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="button primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

PreviewModal.propTypes = {
  filePath: PropTypes.string.isRequired,
  options: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired
}

export default PreviewModal
