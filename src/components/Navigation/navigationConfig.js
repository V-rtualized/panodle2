import { Sun, Calendar, BarChart3, Trophy } from 'lucide-react'

export const navigationConfig = {
  daily: {
    id: 'daily',
    path: '/game/daily',
    label: 'Daily',
    icon: Sun
  },
  archive: {
    id: 'archive',
    path: '/game/archive',
    label: 'Archive',
    icon: Calendar
  },
  leaderboard: {
    id: 'leaderboard',
    path: '/leaderboard',
    label: 'Leaderboard',
    icon: Trophy
  },
  stats: {
    id: 'stats',
    path: '/stats',
    label: 'Stats',
    icon: BarChart3
  }
}

export const getMainNavItems = () => Object.values(navigationConfig)

export const getActiveSection = (pathname) =>
  getMainNavItems().find((item) => pathname.startsWith(item.path))?.id ?? null
