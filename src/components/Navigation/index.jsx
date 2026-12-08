import React from 'react'
import MainNavTabs from './MainNavTabs'
import { getMainNavItems } from './navigationConfig'
import { colors, zIndex, shadows } from '../../constants/theme'

const Navigation = () => (
  <nav
    style={{
      position: 'sticky',
      top: 0,
      background: colors.bgOverlay,
      borderBottom: `1px solid ${colors.borderLight}`,
      zIndex: zIndex.navigation,
      backdropFilter: 'blur(10px)',
      boxShadow: shadows.nav
    }}
    role="navigation"
    aria-label="Main navigation">
    <MainNavTabs items={getMainNavItems()} />
  </nav>
)

export default Navigation
