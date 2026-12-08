import {
  LAST_GAME_DATE,
  OLDEST_ARCHIVE_DATE,
  REMOVED_ARCHIVE_DAYS
} from '../constants/gameConfig'

export const isInArchive = (date) =>
  date >= OLDEST_ARCHIVE_DATE &&
  date <= LAST_GAME_DATE &&
  !(date >= REMOVED_ARCHIVE_DAYS.first && date <= REMOVED_ARCHIVE_DAYS.last)

export const getTodayMST = () => {
  const now = new Date()
  const mstDate = new Date(
    now.toLocaleString('en-US', {
      timeZone: 'America/Denver'
    })
  )

  const year = mstDate.getFullYear()
  const month = String(mstDate.getMonth() + 1).padStart(2, '0')
  const day = String(mstDate.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

/** True after the season's last day, until next December. */
export const isClosed = () => getTodayMST() > LAST_GAME_DATE

export const getArchiveDates = () => {
  const todayStr = getTodayMST()
  const dates = []

  // Panodle is closed after the last day, so the archive ends there.
  const newest = todayStr < LAST_GAME_DATE ? todayStr : LAST_GAME_DATE
  const current = new Date(newest + 'T00:00:00')

  while (true) {
    const year = current.getFullYear()
    const month = String(current.getMonth() + 1).padStart(2, '0')
    const day = String(current.getDate()).padStart(2, '0')
    const dateStr = `${year}-${month}-${day}`

    if (dateStr < OLDEST_ARCHIVE_DATE) break

    if (isInArchive(dateStr)) dates.push(dateStr)
    current.setDate(current.getDate() - 1)
  }

  return dates
}

/**
 * Dates (YYYY-MM-DD) grouped by year, in the order given:
 * [{ year, items }].
 */
export const groupByYear = (items, dateOf = (item) => item) =>
  items.reduce((groups, item) => {
    const year = dateOf(item).slice(0, 4)
    const last = groups.at(-1)
    if (last?.year === year) last.items.push(item)
    else groups.push({ year, items: [item] })
    return groups
  }, [])

export const formatDate = (dateString) => {
  const date = new Date(dateString + 'T00:00:00')
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}
