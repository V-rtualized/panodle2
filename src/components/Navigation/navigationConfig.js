import { Mountain, Sun, Calendar, BarChart3, Trophy } from 'lucide-react'

export const navigationConfig = {
  game: {
    id: 'game',
    path: '/game',
    label: 'Game',
    icon: Mountain,
    subNav: [
      {
        id: 'game-daily',
        path: '/game/daily',
        label: 'Daily',
        icon: Sun
      },
      {
        id: 'game-archive',
        path: '/game/archive',
        label: 'Archive',
        icon: Calendar
      }
    ]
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

export const getSubNavItems = (sectionId) =>
  navigationConfig[sectionId]?.subNav || []

export const getActiveSection = (pathname) => {
  if (pathname.startsWith('/game')) return 'game'
  if (pathname.startsWith('/leaderboard')) return 'leaderboard'
  if (pathname.startsWith('/stats')) return 'stats'
  return null
}
