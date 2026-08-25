import { useState, useEffect, useCallback } from 'react'
import { resizeImageOnGpu } from '../utils/gpuProcessor'

export function useOptimizer({
  inputPaths,
  currentOptions,
  activeTab,
  enableResizeInCompress,
  width,
  height,
  scalePercent,
  accelMode,
  gpuInfo
}) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [results, setResults] = useState(null)
  const [progress, setProgress] = useState(null) // { current, total, cancelled }

  useEffect(() => {
    if (!window.electronAPI?.onProgress) return
    window.electronAPI.onProgress((data) => setProgress(data))
    return () => window.electronAPI.removeProgressListener()
  }, [])

  const handleClearResults = useCallback(() => {
    setResults(null)
    setProgress(null)
  }, [])

  const handleOptimize = useCallback(async () => {
    if (inputPaths.length === 0) return

    setIsProcessing(true)
    setIsCancelling(false)
    setResults(null)
    setProgress(null)

    const isCompressTab = activeTab === 'compress'
    const isResizeActive =
      (!isCompressTab || enableResizeInCompress) && (width || height || scalePercent)
    const shouldUseGpu =
      (accelMode === 'gpu' || (accelMode === 'auto' && gpuInfo?.supported)) && isResizeActive

    if (shouldUseGpu) {
      const resultsList = []
      let successCount = 0
      let failureCount = 0
      let isCancelled = false

      if (window.electronAPI?.setProgressBar) {
        window.electronAPI.setProgressBar(0)
      }

      for (let i = 0; i < inputPaths.length; i++) {
        if (isCancelling) {
          isCancelled = true
          break
        }

        const currentPath = inputPaths[i]
        const ext = currentPath.toLowerCase().split('.').pop()
        const isHeic = ['heic', 'heif', 'hif', 'heics', 'heifs'].includes(ext)

        try {
          if (isHeic) {
            const singleRes = await window.electronAPI.optimizeImages({
              inputPaths: [currentPath],
              options: currentOptions
            })
            if (singleRes.results && singleRes.results[0]) {
              resultsList.push(singleRes.results[0])
              if (singleRes.results[0].status === 'success') successCount++
              else failureCount++
            }
          } else {
            const buffer = await window.electronAPI.readFileBuffer(currentPath)
            const gpuRes = await resizeImageOnGpu(buffer, currentOptions)
            const optRes = await window.electronAPI.optimizeRawImage({
              sourcePath: currentPath,
              rawBuffer: gpuRes.rawBuffer,
              width: gpuRes.width,
              height: gpuRes.height,
              channels: gpuRes.channels,
              options: currentOptions
            })
            resultsList.push(optRes)
            if (optRes.status === 'success') successCount++
            else failureCount++
          }
        } catch (err) {
          console.warn('GPU processing fallback to CPU for:', currentPath, err)
          try {
            const fallbackRes = await window.electronAPI.optimizeImages({
              inputPaths: [currentPath],
              options: currentOptions
            })
            if (fallbackRes.results && fallbackRes.results[0]) {
              resultsList.push(fallbackRes.results[0])
              if (fallbackRes.results[0].status === 'success') successCount++
              else failureCount++
            }
          } catch (fallbackErr) {
            resultsList.push({
              status: 'error',
              inputPath: currentPath,
              message: fallbackErr instanceof Error ? fallbackErr.message : 'Processing error'
            })
            failureCount++
          }
        }

        const currentProg = i + 1
        const ratio = currentProg / inputPaths.length
        if (window.electronAPI?.setProgressBar) {
          window.electronAPI.setProgressBar(ratio)
        }
        setProgress({
          current: currentProg,
          total: inputPaths.length,
          cancelled: isCancelled
        })
      }

      if (window.electronAPI?.setProgressBar) {
        window.electronAPI.setProgressBar(-1)
      }

      const firstSuccess = resultsList.find((r) => r.status === 'success')
      const outputDirectory = firstSuccess
        ? firstSuccess.outputPath.replace(/[^/\\]+$/, '')
        : currentOptions.outputDir || ''

      const response = {
        total: resultsList.length,
        successCount,
        failureCount,
        results: resultsList,
        outputDirectory,
        cancelled: isCancelled,
        engine: 'gpu'
      }

      setResults(response)
      setIsProcessing(false)
      setIsCancelling(false)
      setProgress(null)

      if (window.electronAPI?.showNotification) {
        window.electronAPI.showNotification({
          title: isCancelled ? 'Optimization Cancelled' : 'Optimization Complete 🎉',
          body: `Processed ${successCount} of ${resultsList.length} images successfully.`
        })
      }
      return
    }

    // Default Multi-Core CPU batch execution
    const payload = {
      inputPaths,
      options: currentOptions
    }

    try {
      const response = await window.electronAPI.optimizeImages(payload)
      setResults(response)

      if (window.electronAPI?.showNotification) {
        window.electronAPI.showNotification({
          title: response.cancelled ? 'Optimization Cancelled' : 'Optimization Complete 🎉',
          body: `Processed ${response.successCount} of ${response.total} images successfully.`
        })
      }
    } catch (error) {
      console.error('Optimization failed:', error)
    } finally {
      setIsProcessing(false)
      setIsCancelling(false)
      setProgress(null)
      if (window.electronAPI?.setProgressBar) {
        window.electronAPI.setProgressBar(-1)
      }
    }
  }, [
    inputPaths,
    currentOptions,
    activeTab,
    enableResizeInCompress,
    width,
    height,
    scalePercent,
    accelMode,
    gpuInfo,
    isCancelling
  ])

  const handleCancel = useCallback(async () => {
    setIsCancelling(true)
    try {
      await window.electronAPI.cancelOptimization()
    } catch (err) {
      console.error('Failed to cancel:', err)
    }
  }, [])

  return {
    isProcessing,
    isCancelling,
    results,
    progress,
    handleOptimize,
    handleCancel,
    handleClearResults
  }
}
