import React, { useState } from 'react'
import Card from '../../components/Card'
import {
  NameForm,
  buttonStyle
} from '../../components/Leaderboard/LeaderboardSignup'
import {
  tokenFor,
  useLeaderboardChoice
} from '../../services/leaderboardChoice'
import { colors, spacing, typography } from '../../constants/theme'

/**
 * The leaderboard setting at the bottom of Stats: join, change the name,
 * or leave. Leaving keeps the name reserved for this browser.
 */
const LeaderboardSetting = () => {
  const [choice, setChoice] = useLeaderboardChoice()
  const [isEditing, setIsEditing] = useState(false)
  const joined = Boolean(choice?.joined)

  return (
    <Card style={{ padding: spacing['3xl'], marginTop: spacing['2xl'] }}>
      <h3
        style={{
          fontSize: typography.fontSize.xl,
          fontWeight: typography.fontWeight.bold,
          color: colors.textPrimary,
          marginBottom: spacing.md,
          textAlign: 'center'
        }}>
        Leaderboard
      </h3>
      <div
        style={{
          maxWidth: 420,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}>
        <p style={{ margin: 0, color: colors.textMuted, textAlign: 'center' }}>
          {joined
            ? `Your results go on the daily leaderboards as ${choice.name}.`
            : 'Your results do not go on the leaderboards.'}
        </p>
        {isEditing ? (
          <NameForm
            submitLabel={joined ? 'Save' : 'Join'}
            onDone={() => setIsEditing(false)}
          />
        ) : (
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            <button
              type="button"
              style={buttonStyle(true)}
              onClick={() => setIsEditing(true)}>
              {joined ? 'Change name' : 'Join the leaderboard'}
            </button>
            {joined && (
              <button
                type="button"
                style={buttonStyle(false)}
                onClick={() =>
                  setChoice({
                    ...choice,
                    joined: false,
                    token: tokenFor(choice)
                  })
                }>
                Leave
              </button>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

export default LeaderboardSetting
