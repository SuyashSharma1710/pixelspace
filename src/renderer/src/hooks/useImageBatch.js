import { useState, useCallback } from 'react'

export function useImageBatch() {
  const [inputPaths, setInputPaths] = useState([])
  const [inputMode, setInputMode] = useState('files') // 'files' | 'folder'
  const [outputDir, setOutputDir] = useState('')

  const handlePathsAdded = useCallback((newPaths) => {
    setInputPaths((prev) => [...new Set([...prev, ...newPaths])])
  }, [])

  const handleRemoveItem = useCallback((indexToRemove) => {
    setInputPaths((prev) => prev.filter((_, idx) => idx !== indexToRemove))
  }, [])

  const handleClear = useCallback(() => {
    setInputPaths([])
  }, [])

  const handleBrowseInputs = useCallback(async () => {
    const selected = await window.electronAPI.selectInputs()
    if (selected && selected.length > 0) {
      handlePathsAdded(selected)
    }
  }, [handlePathsAdded])

  const handleBrowseFolderInput = useCallback(async () => {
    const selected = await window.electronAPI.selectFolderInput()
    if (selected && selected.length > 0) {
      handlePathsAdded(selected)
    }
  }, [handlePathsAdded])

  const handleSelectOutputFolder = useCallback(async () => {
    const selected = await window.electronAPI.selectOutputFolder()
    if (selected) setOutputDir(selected)
  }, [])

  const handleSwitchMode = useCallback(
    (mode) => {
      if (mode === inputMode) return
      setInputMode(mode)
      setInputPaths([])
    },
    [inputMode]
  )

  return {
    inputPaths,
    setInputPaths,
    inputMode,
    setInputMode,
    outputDir,
    setOutputDir,
    handlePathsAdded,
    handleRemoveItem,
    handleClear,
    handleBrowseInputs,
    handleBrowseFolderInput,
    handleSelectOutputFolder,
    handleSwitchMode
  }
}
