import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { getAdminMetrics, getAiInteractions, login } from '../api/endpoints'
import { useAuth } from '../auth/authState'
import { ErrorPanel, Loading } from '../components/common'
import { label } from './labels'
import { Gate } from './shared'

const ACCOUNTS = [
  ['neha.kulkarni@example.com', 'Neha · customer with a Care Plus policy', '/policies'],
  ['priya.nair@example.com', 'Priya · customer with an older Family Shield wording', '/ask'],
  ['sunil.pawar@secureshield.example', 'Sunil · claims officer (up to ₹1,00,000)', '/staff/claims'],
  ['rahul.verma@secureshield.example', 'Rahul · senior claims manager', '/staff/claims'],
  ['admin@secureshield.example', 'Admin · evidence dashboard', '/admin/metrics'],
] as const

export function DemoPage() {
  const { signIn, me } = useAuth()
  const navigate = useNavigate()
  const client = useQueryClient()
  const enter = useMutation({
    mutationFn: ({ email }: { email: string; to: string }) => login({ login: email, password: 'Demo@1234' }),
    onSuccess: (response, { to }) => {
      client.clear()
      signIn(response)
      navigate(to)
    },
  })
  return (
    <div className="page-narrow stack">
      <h1>Demo logins</h1>
      <p>Synthetic accounts. {me ? `Signed in as ${me.fullName} (${label(me.role)}).` : 'One click signs you in.'}</p>
      {enter.isError && <ErrorPanel error={enter.error} />}
      {ACCOUNTS.map(([email, who, to]) => (
        <button type="button" className="btn btn-secondary" key={email} disabled={enter.isPending} onClick={() => enter.mutate({ email, to })}>
          {who}
        </button>
      ))}
    </div>
  )
}

export const AdminMetricsPage = () => (
  <Gate roles={['ADMIN']}>
    <Metrics />
  </Gate>
)

function Tile({ value, name }: { value: string | number; name: string }) {
  return (
    <div className="card metric">
      <strong>{value}</strong>
      <span>{name}</span>
    </div>
  )
}

function Metrics() {
  const metrics = useQuery({ queryKey: ['metrics'], queryFn: getAdminMetrics, refetchInterval: 5000 })
  const log = useQuery({ queryKey: ['ai-log'], queryFn: () => getAiInteractions({ size: 15 }), refetchInterval: 5000 })
  if (metrics.isPending) return <Loading />
  if (metrics.isError) return <ErrorPanel error={metrics.error} />
  const { ai, business } = metrics.data
  const pct = (v: number) => `${Math.round(v * 100)}%`
  return (
    <div className="stack">
      <h1>Evidence dashboard</h1>
      <h2>Safety and money</h2>
      <div className="plan-grid">
        <Tile value={business.payments.duplicatesPrevented} name="Duplicate payments prevented" />
        <Tile value={ai.guardrailBlocks} name="Claim decisions blocked above authority" />
        <Tile value={business.claims.autoRoutedToSenior} name="Claims routed to senior manager" />
        <Tile value={business.policies} name="Policies" />
        <Tile value={business.quotes} name="Quotes" />
        <Tile value={`${business.payments.SUCCESS} / ${business.payments.FAILED}`} name="Payments succeeded / failed" />
        <Tile value={business.claims.total} name="Claims" />
      </div>
      <h2>AI behaviour</h2>
      <div className="plan-grid">
        <Tile value={ai.total} name="AI requests logged" />
        <Tile value={pct(ai.fallbackRate)} name="Fallback rate" />
        <Tile value={pct(ai.notFoundRate)} name="Questions declined as not found" />
        <Tile value={`${ai.avgLatencyMs} ms`} name="Average response time" />
        <Tile value={`${ai.p95LatencyMs} ms`} name="95th percentile response time" />
        <Tile value={`${ai.confidence.HIGH} / ${ai.confidence.MEDIUM} / ${ai.confidence.LOW}`} name="Confidence high / medium / low" />
      </div>
      <h2>Recent AI requests (personal data masked)</h2>
      <div className="table-scroll">
        <table className="compare-table">
          <thead>
            <tr><th>Module</th><th>Question</th><th>Outcome</th><th>Confidence</th><th>Time</th></tr>
          </thead>
          <tbody>
            {log.data?.items.map((r) => (
              <tr key={r.id}>
                <td>{label(r.module)}</td>
                <td>{r.questionMasked}</td>
                <td>{r.outcome ? label(r.outcome) : ''}</td>
                <td>{r.confidence ?? ''}</td>
                <td>{r.latencyMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
