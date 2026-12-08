import React from 'react'
import { spacing } from '../../../constants/theme'

/** The archive's card gallery. */
const ArchiveDateGrid = ({ children }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
      gap: spacing.md
    }}>
    {children}
  </div>
)

export default ArchiveDateGrid
