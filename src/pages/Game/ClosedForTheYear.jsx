import React from 'react'
import { Link } from 'react-router-dom'
import { Snowflake } from 'lucide-react'
import Card from '../../components/Card'
import { colors, spacing, containers } from '../../constants/theme'

/** The Daily tab after the season's last day, until next December. */
const ClosedForTheYear = () => (
  <div style={{ padding: `0 ${spacing.lg}` }}>
    <Card
      style={{
        maxWidth: containers.sm,
        margin: `${spacing['3xl']} auto 0`,
        padding: spacing['3xl'],
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: spacing.md
      }}>
      <Snowflake size={40} color="#60a5fa" />
      <h1 style={{ margin: 0, fontSize: 24, color: colors.textPrimary }}>
        Panodle is closed for the year
      </h1>
      <p style={{ margin: 0, fontSize: 17, color: colors.textMuted }}>
        It will be back next December!
      </p>
      <Link
        to="/game/archive"
        style={{ color: '#60a5fa', fontWeight: 700, textDecoration: 'none' }}>
        Play this season's games in the archive
      </Link>
    </Card>
  </div>
)

export default ClosedForTheYear
