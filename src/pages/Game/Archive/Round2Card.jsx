import React from 'react'
import { colors } from '../../../constants/theme'
import { ROUND2_TYPES } from '../../Mountain/round2Types'
import { GalleryCard, shortDate } from './ArchiveDateCard'

/** Round 2: the game's name, its icon, and the date. Opens at round 2. */
const Round2Card = ({ date, type, isDone }) => {
  const { name, icon: Icon } = ROUND2_TYPES[type] ?? {
    name: type,
    icon: ROUND2_TYPES.trail.icon
  }
  return (
    <GalleryCard
      to={`/game/archive/${date}?round=2`}
      label={`${name}, ${shortDate(date)}`}
      isDone={isDone}>
      <div style={{ fontSize: 14, fontWeight: 800, color: colors.textPrimary }}>
        {name}
      </div>
      <Icon size={44} strokeWidth={1.8} color={colors.primaryLight} />
      <div style={{ fontSize: 12, fontWeight: 700, color: colors.textMuted }}>
        {shortDate(date)}
      </div>
    </GalleryCard>
  )
}

export default Round2Card
