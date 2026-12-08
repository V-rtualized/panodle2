import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import Card from '../../../components/Card'
import { colors, shadows } from '../../../constants/theme'
import { transition, hover } from '../../../constants/animations'

const at = (date) => new Date(date + 'T00:00:00')
const part = (date, options) => at(date).toLocaleDateString('en-US', options)

/** "Dec 7, 2026" */
export const shortDate = (date) =>
  part(date, { month: 'short', day: 'numeric', year: 'numeric' })

/** The mark on a card this browser already played. */
const DoneMark = () => (
  <span
    title="You played this one"
    style={{
      position: 'absolute',
      top: 8,
      right: 8,
      display: 'flex',
      padding: 3,
      borderRadius: '50%',
      background: '#10b981',
      color: '#ffffff'
    }}>
    <Check size={13} strokeWidth={3.5} />
  </span>
)

/**
 * A gallery card that lifts on hover and opens `to`. A done card (played
 * in this browser) is faded with a check mark, and still opens.
 */
export const GalleryCard = ({ to, label, isDone = false, children }) => {
  const [isHovered, setIsHovered] = useState(false)
  return (
    <Link
      to={to}
      aria-label={isDone ? `${label}, done` : label}
      style={{ textDecoration: 'none' }}>
      <Card
        style={{
          position: 'relative',
          opacity: isDone && !isHovered ? 0.55 : 1,
          height: '100%',
          boxSizing: 'border-box',
          padding: '14px 10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          textAlign: 'center',
          cursor: 'pointer',
          transition: transition.all,
          transform: isHovered ? hover.lift.transform : 'translateY(0)',
          boxShadow: isHovered ? shadows.cardHover : shadows.card
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}>
        {isDone && <DoneMark />}
        {children}
      </Card>
    </Link>
  )
}

const smallText = {
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 0.5,
  color: colors.textMuted
}

/** Round 1: a calendar page for the date. */
const ArchiveDateCard = ({ date, isDone }) => (
  <GalleryCard
    to={`/game/archive/${date}`}
    label={shortDate(date)}
    isDone={isDone}>
    <div style={{ ...smallText, textTransform: 'uppercase' }}>
      {part(date, { month: 'short', year: 'numeric' })}
    </div>
    <div
      style={{
        fontFamily: '"Outfit", sans-serif',
        fontSize: 38,
        fontWeight: 800,
        lineHeight: 1,
        color: colors.textPrimary
      }}>
      {at(date).getDate()}
    </div>
    <div style={smallText}>{part(date, { weekday: 'long' })}</div>
  </GalleryCard>
)

export default ArchiveDateCard
