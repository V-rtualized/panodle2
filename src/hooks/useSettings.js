import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'panodle.settings'
const DEFAULT_SETTINGS = {
  // Leaves baby mode results off the leaderboards.
  hideBabies: false
}
const CHANGE_EVENT = 'panodle-settings-change'

const readSettings = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY))
    return { ...DEFAULT_SETTINGS, ...stored }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * The player's settings, kept in this browser. Every component that uses
 * this hook sees a change at once.
 */
export const useSettings = () => {
  const [settings, setSettings] = useState(readSettings)

  useEffect(() => {
    const reload = () => setSettings(readSettings())
    window.addEventListener(CHANGE_EVENT, reload)
    return () => window.removeEventListener(CHANGE_EVENT, reload)
  }, [])

  const changeSetting = useCallback((name, value) => {
    const next = { ...readSettings(), [name]: value }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new window.Event(CHANGE_EVENT))
  }, [])

  return [settings, changeSetting]
}
