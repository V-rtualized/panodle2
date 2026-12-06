import { useEffect, useState } from 'react'

const PHONE_QUERY = '(max-width: 767px)'

/** True on a phone-size screen. Changes when the screen size changes. */
export const useIsPhone = () => {
  const [isPhone, setIsPhone] = useState(
    () => window.matchMedia(PHONE_QUERY).matches
  )
  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY)
    const change = () => setIsPhone(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  return isPhone
}
