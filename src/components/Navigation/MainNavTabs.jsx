import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { colors, borderRadius, typography } from '../../constants/theme'
import { transition } from '../../constants/animations'
import { getActiveSection } from './navigationConfig'

const MainNavTabs = ({ items }) => {
  const location = useLocation()
  const activeSection = getActiveSection(location.pathname)

  return (
    <div style={{ padding: '4px 6px' }}>
      <div
        style={{
          maxWidth: '600px',
          margin: '0 auto',
          display: 'flex',
          gap: 4,
          alignItems: 'center'
        }}>
        {items.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.id

          return (
            <Link
              key={item.id}
              to={item.path}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '6px 4px',
                borderRadius: borderRadius.md,
                textDecoration: 'none',
                color: isActive ? colors.primaryLight : colors.textMuted,
                background: isActive
                  ? 'rgba(59, 130, 246, 0.1)'
                  : 'transparent',
                transition: transition.all
              }}
              aria-current={isActive ? 'page' : undefined}>
              <Icon size={15} style={{ strokeWidth: isActive ? 2.5 : 2 }} />
              <span
                style={{
                  fontSize: typography.fontSize.sm,
                  fontWeight: isActive
                    ? typography.fontWeight.bold
                    : typography.fontWeight.semibold
                }}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export default MainNavTabs
