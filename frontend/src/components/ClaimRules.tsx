import { useQuery } from '@tanstack/react-query'
import { getClaimRules } from '../api/flow'
import { formatINR } from '../lib/format'
import { monthsLabel } from '../lib/planLabels'

/** When you can claim on this plan, and how. Every plan-specific value comes from the server. */
export function ClaimRules({ code }: { code: string }) {
  const rules = useQuery({ queryKey: ['claim-rules', code], queryFn: () => getClaimRules(code), retry: false })
  if (rules.isPending) return null
  if (rules.isError) return <p className="muted">The claim rules could not be loaded. Please try again later.</p>
  const r = rules.data
  return (
    <section className="claim-rules" aria-labelledby="claim-rules-title">
      <h2 id="claim-rules-title">Can you claim? The rules</h2>
      <p className="muted">
        {r.planName} policy wording {r.version}. A claims officer decides every claim; nothing here promises payment.
      </p>
      <ul className="rule-grid">
        <li>
          <strong>From day 1</strong>
          <span>Accidents. The initial waiting period does not apply to them.</span>
        </li>
        <li>
          <strong>After {r.initialWaitDays} days</strong>
          <span>Illness. Illness claims in the first {r.initialWaitDays} days are not paid.</span>
        </li>
        <li>
          <strong>After {monthsLabel(r.pedWaitMonths)}</strong>
          <span>Conditions you declared when buying.</span>
        </li>
      </ul>
      <details className="more">
        <summary>What reduces the amount paid</summary>
      <ul>
        {r.nonPayable.length > 0 && <li>Not paid at all: {r.nonPayable.join(', ').toLowerCase()}.</li>}
        <li>{r.copayPct > 0 ? `You pay ${r.copayPct}% of every claim yourself.` : 'No co-payment on this plan.'}</li>
        <li>Room rent: {r.roomRentRule}.</li>
        <li>Total claims cannot exceed your cover amount.</li>
        <li>The policy must be active on the admission date.</li>
      </ul>
      </details>
      <details className="more" open>
        <summary>How to claim, step by step</summary>
      <ol className="claim-steps">
        <li>
          <strong>Tell us.</strong> Sign in, open My insurance and choose Raise a claim on your policy. Give the patient, hospital, admission
          date, cashless or reimbursement, and the estimated cost.
        </li>
        <li>
          <strong>Upload documents.</strong> For a cashless claim: health card or ID, the doctor’s advice and a cost
          estimate. Add the discharge summary after discharge.
        </li>
        <li>
          <strong>Rules check.</strong> The claim is checked against the rules above and you see each reason.
        </li>
        <li>
          <strong>Decision.</strong> A claims officer decides amounts up to {formatINR(r.officerLimit)}, a senior claims
          manager above that, within three working days of a complete file.
        </li>
      </ol>
      </details>
    </section>
  )
}
