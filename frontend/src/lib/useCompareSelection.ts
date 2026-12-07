import { useState } from 'react'
import { compareSelection } from './session'

export const MAX_COMPARE = 3

/** Compare selection with the max-3 rule; persisted for the session (SS-B5). */
export function useCompareSelection() {
  const [selected, setSelected] = useState<string[]>(() => compareSelection.get())
  const [limitMessage, setLimitMessage] = useState<string | null>(null)
  function toggle(code: string) {
    if (selected.includes(code)) {
      const next = selected.filter((c) => c !== code)
      setSelected(next)
      compareSelection.set(next)
      setLimitMessage(null)
      return
    }
    if (selected.length >= MAX_COMPARE) {
      setLimitMessage(`You can compare up to ${MAX_COMPARE} plans. Untick one to add another.`)
      return
    }
    const next = [...selected, code]
    setSelected(next)
    compareSelection.set(next)
    setLimitMessage(null)
  }
  return { selected, toggle, limitMessage }
}
