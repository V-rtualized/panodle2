import React, { useEffect } from 'react'

const DURATION_MS = 2800

const KEYFRAMES = `
@keyframes round-intro-backdrop {
  0% { opacity: 0 } 15% { opacity: 1 } 80% { opacity: 1 } 100% { opacity: 0 }
}
@keyframes round-intro-title {
  0% { opacity: 0; transform: scale(0.8) translateY(12px) }
  20% { opacity: 1; transform: scale(1) translateY(0) }
  80% { opacity: 1; transform: scale(1) translateY(0) }
  100% { opacity: 0; transform: scale(1.06) translateY(-8px) }
}
@keyframes round-intro-subtitle {
  0%, 22% { opacity: 0; transform: translateY(10px) }
  38% { opacity: 1; transform: translateY(0) }
  80% { opacity: 1 }
  100% { opacity: 0 }
}
`

/**
 * The full-screen card that starts a round: the round's title, then what
 * to do. It fades out by itself; a click or a key ends it early.
 */
const RoundIntro = ({ title, subtitle, onDone }) => {
  useEffect(() => {
    const timer = setTimeout(onDone, DURATION_MS)
    window.addEventListener('keydown', onDone)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onDone)
    }
  }, [onDone])

  const animation = (name) => `${name} ${DURATION_MS}ms ease-in-out forwards`
  return (
    <div
      onClick={onDone}
      role="presentation"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 20,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: 24,
        textAlign: 'center',
        cursor: 'pointer',
        background:
          'radial-gradient(circle, rgba(15, 23, 42, 0.7) 0%, rgba(15, 23, 42, 0.92) 70%)',
        animation: animation('round-intro-backdrop')
      }}>
      <style>{KEYFRAMES}</style>
      <div
        style={{
          fontFamily: '"Outfit", sans-serif',
          fontSize: 'clamp(48px, 12vw, 96px)',
          fontWeight: 800,
          color: '#ffffff',
          textShadow: '0 4px 24px rgba(37, 99, 235, 0.6)',
          animation: animation('round-intro-title')
        }}>
        {title}
      </div>
      <div
        style={{
          maxWidth: 560,
          fontSize: 'clamp(17px, 3.5vw, 24px)',
          fontWeight: 700,
          color: '#cbd5e1',
          animation: animation('round-intro-subtitle')
        }}>
        {subtitle}
      </div>
    </div>
  )
}

export default RoundIntro
