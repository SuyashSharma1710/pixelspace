import { useState, useEffect, useCallback } from 'react'

export function useTheme() {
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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('pixelspace_theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    const next = theme === 'light' ? 'dark' : 'light'
    if (document.startViewTransition) {
      document.startViewTransition(() => {
        setTheme(next)
      })
    } else {
      setTheme(next)
    }
  }, [theme])

  return { theme, toggleTheme }
}
