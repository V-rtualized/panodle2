import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const SUGGESTIONS_URL = '/terrain/run-map-suggestions.json'
const MAP_URL = '/api/run-map'
const STORAGE_KEY = 'panodle.runMap'
const SAVE_DELAY_MS = 700
const EMPTY_MAP = { continuations: {}, reviewed: [] }

export const SAVE_STATUS = {
  saved: 'saved',
  saving: 'saving',
  failed: 'failed',
  browserOnly: 'browserOnly'
}

const loadSavedMap = async (editKey) => {
  if (!editKey) {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : EMPTY_MAP
  }
  const response = await fetch(MAP_URL)
  if (response.status === 404) return EMPTY_MAP
  if (!response.ok)
    throw new Error(`Could not load the run map (${response.status})`)
  return (await response.json()).data
}

const saveMap = async (map, editKey) => {
  if (!editKey) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
    return SAVE_STATUS.browserOnly
  }
  const response = await fetch(MAP_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Run-Map-Key': editKey },
    body: JSON.stringify(map)
  })
  return response.ok ? SAVE_STATUS.saved : SAVE_STATUS.failed
}

/**
 * Steps through every lift, then every run, and keeps the list of what
 * each one leads to. A list starts as the suggestion and changes with
 * toggle(). Moving on with next() marks the item as checked.
 * With an edit key the map is saved on the server, else in this browser.
 */
export const useRunMapEditor = (editKey) => {
  const [suggestions, setSuggestions] = useState(null)
  const [map, setMap] = useState(null)
  const [index, setIndex] = useState(0)
  const [error, setError] = useState(null)
  const [saveStatus, setSaveStatus] = useState(
    editKey ? SAVE_STATUS.saved : SAVE_STATUS.browserOnly
  )
  const hasChanges = useRef(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetch(SUGGESTIONS_URL).then((response) => response.json()),
      loadSavedMap(editKey)
    ])
      .then(([loadedSuggestions, savedMap]) => {
        if (cancelled) return
        const reviewed = new Set(savedMap.reviewed)
        const firstOpen = loadedSuggestions.order.findIndex(
          (key) => !reviewed.has(key)
        )
        setSuggestions(loadedSuggestions)
        setMap(savedMap)
        setIndex(Math.max(0, firstOpen))
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [editKey])

  useEffect(() => {
    if (!map || !hasChanges.current) return undefined
    setSaveStatus(SAVE_STATUS.saving)
    const timer = setTimeout(() => {
      saveMap(map, editKey)
        .then(setSaveStatus)
        .catch(() => setSaveStatus(SAVE_STATUS.failed))
    }, SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [map, editKey])

  const order = useMemo(() => suggestions?.order ?? [], [suggestions])
  const currentKey = order[index] ?? null

  const continuationsOf = useCallback(
    (key) => map?.continuations[key] ?? suggestions?.suggestions[key] ?? [],
    [map, suggestions]
  )
  const continuationKeys = useMemo(
    () => continuationsOf(currentKey),
    [continuationsOf, currentKey]
  )

  const nameOf = useMemo(() => {
    const names = new Map(
      [...(suggestions?.lifts ?? []), ...(suggestions?.runs ?? [])].map(
        (item) => [item.key, item]
      )
    )
    return (key) => names.get(key)
  }, [suggestions])

  const changeMap = (change) => {
    hasChanges.current = true
    setMap(change)
  }

  const toggle = (key) => {
    if (!currentKey || key === currentKey) return
    const list = continuationsOf(currentKey)
    const next = list.includes(key)
      ? list.filter((other) => other !== key)
      : [...list, key]
    changeMap((previous) => ({
      ...previous,
      continuations: { ...previous.continuations, [currentKey]: next }
    }))
  }

  const resetCurrent = () =>
    changeMap((previous) => {
      const continuations = { ...previous.continuations }
      delete continuations[currentKey]
      return { ...previous, continuations }
    })

  const markChecked = () =>
    changeMap((previous) =>
      previous.reviewed.includes(currentKey)
        ? previous
        : { ...previous, reviewed: [...previous.reviewed, currentKey] }
    )

  const goTo = (newIndex) =>
    setIndex(Math.min(order.length - 1, Math.max(0, newIndex)))

  return {
    ready: Boolean(suggestions && map),
    error,
    gameRuns: suggestions?.runs ?? null,
    order,
    index,
    currentKey,
    nameOf,
    suggestedKeys: suggestions?.suggestions[currentKey] ?? [],
    continuationKeys,
    reviewed: new Set(map?.reviewed ?? []),
    saveStatus,
    toggle,
    resetCurrent,
    next: () => {
      markChecked()
      goTo(index + 1)
    },
    previous: () => goTo(index - 1),
    goTo
  }
}
