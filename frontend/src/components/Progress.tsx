const STEPS = ['Choose a plan', 'Check the price', 'Health details', 'Pay']

/** Where the visitor is in the buying journey (1 to 4). */
export function Progress({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="progress" aria-label="Buying progress">
      {STEPS.map((name, i) => (
        <li key={name} aria-current={i + 1 === step ? 'step' : undefined} className={i + 1 < step ? 'done' : undefined}>
          {i + 1 < step && <span aria-hidden="true">✓ </span>}
          {name}
        </li>
      ))}
    </ol>
  )
}
