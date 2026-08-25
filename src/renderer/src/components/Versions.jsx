import { useState, useEffect } from 'react'
import { detectGpuCapabilities } from '../utils/gpuProcessor'

function Versions() {
  const [versions, setVersions] = useState(null)
  const [gpu, setGpu] = useState(null)

  useEffect(() => {
    if (window.electronAPI?.getVersions) {
      window.electronAPI
        .getVersions()
        .then((v) => setVersions(v))
        .catch(() => {})
    }
    detectGpuCapabilities()
      .then((g) => setGpu(g))
      .catch(() => {})
  }, [])

  if (!versions) return null

  return (
    <ul className="versions">
      <li className="electron-version">Electron v{versions.electron}</li>
      <li className="chrome-version">Chromium v{versions.chrome}</li>
      <li className="node-version">Node v{versions.node}</li>
      {versions.sharp && <li className="sharp-version">libvips v{versions.sharp}</li>}
      {gpu?.gpuName && (
        <li className="gpu-version" title={`Hardware Acceleration: ${gpu.type} (${gpu.gpuName})`}>
          ⚡ {gpu.type}: {gpu.gpuName}
        </li>
      )}
    </ul>
  )
}

export default Versions
