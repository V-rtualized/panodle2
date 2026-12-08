import React, { useEffect, useState } from 'react'
import { Trophy } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Card from '../../components/Card'
import Leaderboard from '../../components/Leaderboard/Leaderboard'
import { api } from '../../services/api'
import { formatDate, getTodayMST } from '../../utils/dateUtils'
import { containers, spacing } from '../../constants/theme'

const ROUND1_SUBTITLE = 'Guess the run from the clues'

const RoundCard = ({ round, subtitle, children }) => (
  <Card style={{ padding: spacing.xl, flex: '1 1 340px', minWidth: 0 }}>
    <div
      style={{
        fontSize: 12,
        fontWeight: 800,
        letterSpacing: 1,
        textTransform: 'uppercase',
        color: '#60a5fa'
      }}>
      Round {round}
    </div>
    <div
      style={{
        fontSize: 15,
        fontWeight: 700,
        color: '#e2e8f0',
        marginBottom: 12
      }}>
      {subtitle}
    </div>
    {children}
  </Card>
)

/** Today's boards for both rounds, side by side (stacked on phones). */
const LeaderboardPage = () => {
  const date = getTodayMST()
  // undefined: loading; null: no round 2 today.
  const [round2, setRound2] = useState(undefined)

  useEffect(() => {
    let cancelled = false
    api
      .getRound2(date)
      .then((response) => !cancelled && setRound2(response.game ?? null))
      .catch(() => !cancelled && setRound2(null))
    return () => {
      cancelled = true
    }
  }, [date])

  return (
    <div
      style={{
        maxWidth: containers.lg,
        margin: `${spacing['4xl']} auto`,
        padding: `0 ${spacing.xl} 40px`
      }}>
      <PageHeader
        icon={Trophy}
        title="Leaderboard"
        subtitle={`Today, ${formatDate(date)}`}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.lg }}>
        <RoundCard round={1} subtitle={ROUND1_SUBTITLE}>
          <Leaderboard date={date} round={1} />
        </RoundCard>
        <RoundCard round={2} subtitle={round2?.subtitle ?? ''}>
          {round2 === null ? (
            <div style={{ fontSize: 13, color: '#94a3b8' }}>
              There is no round 2 today.
            </div>
          ) : (
            round2 !== undefined && <Leaderboard date={date} round={2} />
          )}
        </RoundCard>
      </div>
    </div>
  )
}

export default LeaderboardPage
