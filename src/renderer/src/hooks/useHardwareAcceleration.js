import { useState, useEffect } from 'react'
import { detectGpuCapabilities } from '../utils/gpuProcessor'

export function useHardwareAcceleration() {
  const [accelMode, setAccelMode] = useState(() => {
    try {
      const saved = localStorage.getItem('pixelspace_accel_mode')
      if (saved === 'auto' || saved === 'gpu' || saved === 'cpu') return saved
      return 'auto'
    } catch {
      return 'auto'
    }
  })

  const [gpuInfo, setGpuInfo] = useState({
    supported: false,
    type: 'GPU',
    gpuName: 'Detecting GPU...'
  })

  useEffect(() => {
    detectGpuCapabilities()
      .then((info) => {
        setGpuInfo(info)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('pixelspace_accel_mode', accelMode)
    } catch {
      // ignore
    }
  }, [accelMode])

  return {
    accelMode,
    setAccelMode,
    gpuInfo
  }
}
