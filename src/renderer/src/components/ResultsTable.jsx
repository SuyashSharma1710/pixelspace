import { useState, useMemo } from 'react'
import PropTypes from 'prop-types'

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k))
  const formatted = parseFloat((bytes / Math.pow(k, i)).toFixed(2))
  return `${formatted} ${sizes[i]}`
}

function ResultsTable({ results, onClear }) {
  const [filter, setFilter] = useState('all') // 'all' | 'success' | 'error'
  const [searchTerm, setSearchTerm] = useState('')

  const stats = useMemo(() => {
    if (!results || !results.results) {
      return { totalOrig: 0, totalOpt: 0, totalSaved: 0, overallPercent: 0 }
    }

    let totalOrig = 0
    let totalOpt = 0

    for (const item of results.results) {
      if (item.status === 'success') {
        totalOrig += item.originalBytes || 0
        totalOpt += item.optimizedBytes || 0
      }
    }

    const totalSaved = totalOrig - totalOpt
    const overallPercent = totalOrig > 0 ? Number(((totalSaved / totalOrig) * 100).toFixed(2)) : 0

    return { totalOrig, totalOpt, totalSaved, overallPercent }
  }, [results])

  const filteredItems = useMemo(() => {
    if (!results || !results.results) return []
    return results.results.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false
      if (searchTerm.trim().length > 0) {
        const query = searchTerm.toLowerCase()
        const path = (item.inputPath || item.outputPath || '').toLowerCase()
        return path.includes(query)
      }
      return true
    })
  }, [results, filter, searchTerm])

  if (!results) return null

  return (
    <section className="panel results-panel">
      <div className="panel-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
          <h2>Optimization Results</h2>
          {results.results?.some((r) => r.engine === 'gpu') ? (
            <span className="badge success" title="Resizing and pre-processing accelerated via GPU">
              ⚡ GPU Accelerated
            </span>
          ) : (
            <span className="badge neutral" title="Processed via Multi-Core CPU libvips engine">
              💻 Multi-Core CPU
            </span>
          )}
          {results.cancelled && <span className="badge warning">Cancelled Early</span>}
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
          {results.outputDirectory && (
            <button
              type="button"
              className="button primary"
              style={{ padding: '6px 14px', fontSize: 'var(--font-caption)' }}
              onClick={() => window.electronAPI.openPath(results.outputDirectory)}
            >
              📂 Open Output Folder
            </button>
          )}
          <button type="button" className="icon-button" onClick={onClear}>
            Clear
          </button>
        </div>
      </div>

      {/* Aggregate Savings Summary */}
      <div className="results-summary-cards">
        <div className="res-stat-card">
          <span className="res-label">Processed</span>
          <span className="res-val">{results.total} Items</span>
          <span className="res-sub">
            <span className="text-success">{results.successCount} succeeded</span>
            {results.failureCount > 0 && (
              <span className="text-danger"> • {results.failureCount} failed</span>
            )}
          </span>
        </div>

        <div className="res-stat-card">
          <span className="res-label">Total Size Before / After</span>
          <span className="res-val">
            {formatBytes(stats.totalOrig)} ➔ {formatBytes(stats.totalOpt)}
          </span>
          <span className="res-sub">Across all optimized images</span>
        </div>

        <div className="res-stat-card highlight">
          <span className="res-label">Total Disk Space Saved</span>
          <span className="res-val text-success">
            {stats.totalSaved > 0 ? formatBytes(stats.totalSaved) : '0 MB'}
          </span>
          <span className="res-sub">
            {stats.overallPercent > 0 ? `${stats.overallPercent}% overall reduction` : 'Optimized'}
          </span>
        </div>
      </div>

      {/* Filter and search bar */}
      <div className="results-filter-bar">
        <div className="input-mode-toggle" style={{ margin: 0 }}>
          <button
            type="button"
            className={`mode-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({results.total})
          </button>
          <button
            type="button"
            className={`mode-btn ${filter === 'success' ? 'active' : ''}`}
            onClick={() => setFilter('success')}
          >
            Success ({results.successCount})
          </button>
          {results.failureCount > 0 && (
            <button
              type="button"
              className={`mode-btn ${filter === 'error' ? 'active' : ''}`}
              onClick={() => setFilter('error')}
            >
              Failed ({results.failureCount})
            </button>
          )}
        </div>

        <input
          type="text"
          placeholder="Filter file name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="results-search-input"
        />
      </div>

      {/* Detailed Items Table / List */}
      <div className="results-table-container">
        <table className="results-table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Source File</th>
              <th>Original</th>
              <th>Optimized</th>
              <th>Savings</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item, idx) => {
              const fileName = item.inputPath
                ? item.inputPath.split(/[/\\]/).pop()
                : `Item #${idx + 1}`

              if (item.status === 'error') {
                return (
                  <tr key={idx} className="row-error">
                    <td>
                      <span className="status-badge error">Failed</span>
                    </td>
                    <td className="cell-filename" title={item.inputPath}>
                      {fileName}
                      <span className="error-hint">{item.message}</span>
                    </td>
                    <td>-</td>
                    <td>-</td>
                    <td>-</td>
                    <td>-</td>
                  </tr>
                )
              }

              return (
                <tr key={idx} className="row-success">
                  <td>
                    <span className="status-badge success">Success</span>
                  </td>
                  <td className="cell-filename" title={item.inputPath}>
                    <div className="file-cell-wrap">
                      <span className="file-icon">🖼️</span>
                      <div>
                        <div className="filename-text">{fileName}</div>
                        <div className="format-tag">
                          {item.outputFormat.toUpperCase()}
                          {item.engine === 'gpu' && ' • ⚡ GPU'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="cell-mono">{formatBytes(item.originalBytes)}</td>
                  <td className="cell-mono text-bold">{formatBytes(item.optimizedBytes)}</td>
                  <td>
                    <span
                      className={`savings-badge ${item.savingsPercent > 0 ? 'positive' : 'neutral'}`}
                    >
                      {item.savingsPercent > 0
                        ? `-${item.savingsPercent}%`
                        : `${item.savingsPercent}%`}
                    </span>
                  </td>
                  <td>
                    <div className="action-btn-group">
                      <button
                        type="button"
                        className="table-action-btn"
                        title="Open optimized image file"
                        onClick={() => window.electronAPI.openPath(item.outputPath)}
                      >
                        View
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {filteredItems.length === 0 && (
          <div className="empty-filter-state">
            <p>No files match current filter.</p>
          </div>
        )}
      </div>
    </section>
  )
}

ResultsTable.propTypes = {
  results: PropTypes.object.isRequired,
  onClear: PropTypes.func.isRequired
}

export default ResultsTable
