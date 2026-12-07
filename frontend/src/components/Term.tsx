import { useId, useState, type ReactNode } from 'react'
import { findTerm, useGlossary } from './glossary'

/**
 * Jargon tooltip: `<Term name="co-payment">Co-pay</Term>`. The definition comes from GET /api/glossary
 * (cached by TanStack Query). Opens on hover, focus or click; Escape, blur or mouse-out closes. Renders plain text if the
 * glossary has no such term.
 */
export function Term({ name, children }: { name: string; children?: ReactNode }) {
  const { data } = useGlossary()
  const tipId = useId()
  const [open, setOpen] = useState(false)
  const entry = findTerm(data, name)
  const label = children ?? name
  if (!entry) return <>{label}</>
  return (
    <span className="term" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="term-trigger"
        aria-describedby={tipId}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
        }}
      >
        {label}
        <span className="term-icon" aria-hidden="true">
          ?
        </span>
      </button>
      <span role="tooltip" id={tipId} className="term-tip" hidden={!open}>
        <strong>{entry.term}:</strong> {entry.definition}
      </span>
    </span>
  )
}
