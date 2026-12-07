import { useEffect } from 'react'
import { useLocation } from 'react-router'

/** On page change, scroll to the top and move focus to <main> so screen readers start at the new content. */
export function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname])
  return null
}
