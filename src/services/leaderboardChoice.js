import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'panodle.leaderboard'
const CHANGE_EVENT = 'panodle-leaderboard-change'

/**
 * The player's leaderboard choice, kept in this browser:
 *   null                          never asked
 *   { joined: false, token, name? }  said no (or left)
 *   { joined: true, token, name } results go on the boards as `name`
 * token is a random secret that identifies this browser to the server.
 */
const readChoice = () => {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

const newToken = () => {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  const bytes = window.crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    ''
  )
}

export const tokenFor = (choice) => choice?.token ?? newToken()

export const useLeaderboardChoice = () => {
  const [choice, setChoiceState] = useState(readChoice)

  useEffect(() => {
    const reload = () => setChoiceState(readChoice())
    window.addEventListener(CHANGE_EVENT, reload)
    return () => window.removeEventListener(CHANGE_EVENT, reload)
  }, [])

  const setChoice = useCallback((next) => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new window.Event(CHANGE_EVENT))
  }, [])

  return [choice, setChoice]
}
