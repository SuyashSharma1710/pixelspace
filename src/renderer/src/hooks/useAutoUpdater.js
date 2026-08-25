import { useState, useEffect } from 'react'

export function useAutoUpdater() {
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [updateVersion, setUpdateVersion] = useState('')
  const [updateDownloading, setUpdateDownloading] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const [updateDismissed, setUpdateDismissed] = useState(false)

  useEffect(() => {
    if (!window.electronAPI) return

    window.electronAPI.onUpdateAvailable((info) => {
      setUpdateAvailable(true)
      if (info?.version) setUpdateVersion(info.version)
    })

    window.electronAPI.onUpdateDownloaded(() => {
      setUpdateDownloading(false)
      setUpdateReady(true)
    })
  }, [])

  const startDownload = async () => {
    setUpdateDownloading(true)
    try {
      await window.electronAPI.downloadUpdate()
    } catch {
      setUpdateDownloading(false)
    }
  }

  const restartApp = () => {
    window.electronAPI.restartApp()
  }

  const openReleases = () => {
    window.electronAPI.openReleasesPage()
  }

  return {
    updateAvailable,
    updateVersion,
    updateDownloading,
    updateReady,
    updateDismissed,
    setUpdateDismissed,
    startDownload,
    restartApp,
    openReleases
  }
}
