import React from 'react'
import { Baby } from 'lucide-react'

/** Marks a result played in baby mode. */
const BabyTag = () => (
  <span
    title="Played in baby mode"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '1px 7px',
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 800,
      background: '#f9a8d4',
      color: '#831843'
    }}>
    <Baby size={12} strokeWidth={2.5} />
    baby
  </span>
)

export default BabyTag
