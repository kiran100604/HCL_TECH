import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { askAdvisor, askKnowledge, getPolicies } from '../api/endpoints'
import type { AdvisorResponse, KnowledgeAnswer } from '../api/types'
import { useAuth } from '../auth/authState'
import { Badge, ErrorPanel } from '../components/common'
import { formatDate, formatINR } from '../lib/format'
import { Status } from './shared'

const PLANS = [
  ['BG-FS', 'Family Shield'], ['OI-CP', 'Care Plus'], ['OI-CB', 'Care Basic'], ['HL-PH', 'Premier Health'],
] as const
const ASK_EXAMPLES = [
  'What is the waiting period for existing conditions on my plan?',
  'Does it cover treatment in Singapore?',
  'Who can approve a claim above INR 1,00,000?',
]
const ADVISOR_EXAMPLES = [
  'Cover for me 35, my wife 33 and my son 6 in Pune, 10 lakh, short waiting period matters most, under 25,000, no maternity needed',
  'Will Family Shield definitely pay all our claims?',
  'I need health insurance.',
]

function Examples({ items, onPick }: { items: string[]; onPick: (v: string) => void }) {
  return (
    <div className="row-actions">
      {items.map((q) => (
        <button type="button" className="btn btn-secondary btn-small" key={q} onClick={() => onPick(q)}>
          {q}
        </button>
      ))}
    </div>
  )
}

export function AskPage() {
  const { me } = useAuth()
  const [params] = useSearchParams()
  const [scope, setScope] = useState(params.get('policy') ? `policy:${params.get('policy')}` : '')
  const [question, setQuestion] = useState('')
  const [conversationId] = useState(() => crypto.randomUUID())
  const [turns, setTurns] = useState<{ question: string; reply: KnowledgeAnswer }[]>([])
  const policies = useQuery({ queryKey: ['policies', me?.id], queryFn: getPolicies, enabled: me?.role === 'CUSTOMER' })

  const ask = useMutation({
    mutationFn: (q: string) => {
      const [kind, value] = scope.split(':')
      return askKnowledge({
        question: q,
        conversationId,
        policyId: kind === 'policy' ? Number(value) : undefined,
        planCode: kind === 'plan' ? value : undefined,
      })
    },
    onSuccess: (reply, q) => {
      setTurns((t) => [{ question: q, reply }, ...t])
      setQuestion('')
    },
  })
  const send = (q: string) => {
    if (q.trim().length >= 3) ask.mutate(q.trim())
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    send(question)
  }

  return (
    <div className="page-narrow stack">
      <h1>Ask SecureShield</h1>
      <p>Answers come only from approved, versioned documents, with the source shown.</p>
      <form className="card stack" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="scope">About</label>
          <select id="scope" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="">{me ? 'Choose automatically' : 'General questions'}</option>
            {policies.data?.map((p) => (
              <option key={p.id} value={`policy:${p.id}`}>My policy: {p.planName} ({p.wordingVersion})</option>
            ))}
            {PLANS.map(([code, name]) => (
              <option key={code} value={`plan:${code}`}>Plan: {name}</option>
            ))}
          </select>
        </div>
        <textarea aria-label="Your question" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about waiting periods, claims, renewal, refunds…" />
        <button className="btn btn-primary" disabled={ask.isPending || question.trim().length < 3}>
          {ask.isPending ? 'Looking…' : 'Ask'}
        </button>
        <Examples items={ASK_EXAMPLES} onPick={send} />
      </form>
      {ask.isError && <ErrorPanel error={ask.error} />}
      <div className="stack" aria-live="polite">
        {turns.map((t, i) => (
          <article className="card" key={turns.length - i}>
            <p><strong>{t.question}</strong></p>
            {t.reply.fallback ? (
              <p className="alert alert-warn">{t.reply.message} <Link to={t.reply.link}>Browse plans</Link></p>
            ) : (
              <>
                <p className="row-actions">
                  <Status value={t.reply.confidence} />
                  <Badge tone="neutral">
                    {t.reply.mode === 'GENERATIVE' ? 'AI-written from the sources' : 'Quoted from documents (no AI model)'}
                  </Badge>
                  {t.reply.resolvedScope.planName && (
                    <Badge tone="info">
                      {t.reply.resolvedScope.planName} wording {t.reply.resolvedScope.wordingVersion}
                    </Badge>
                  )}
                </p>
                <p className="answer">{t.reply.answer}</p>
                {t.reply.sources.map((s) => (
                  <p className="source" key={s.id}>
                    {s.documentTitle} · {s.section} · version {s.version} · effective {formatDate(s.effectiveDate)}
                  </p>
                ))}
                {t.reply.followUpRequired && <p className="field-hint">Please confirm with customer care.</p>}
              </>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}

export function AdvisorPage() {
  const [message, setMessage] = useState('')
  const [conversationId, setConversationId] = useState(() => crypto.randomUUID())
  const advise = useMutation({ mutationFn: (m: string) => askAdvisor({ message: m, conversationId }) })
  const send = (m: string) => {
    if (m.trim().length >= 2) advise.mutate(m.trim())
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    send(message)
  }
  return (
    <div className="page-narrow stack">
      <h1>Plan advisor</h1>
      <p>Describe your family and priorities. Premiums come from our pricing engine, never from the AI.</p>
      <form className="card stack" onSubmit={onSubmit}>
        <textarea aria-label="What you need" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Who needs cover, ages, city, cover amount, budget, what matters most" />
        <div className="row-actions">
          <button className="btn btn-primary" disabled={advise.isPending || message.trim().length < 2}>
            {advise.isPending ? 'Thinking…' : 'Get advice'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setConversationId(crypto.randomUUID())
              setMessage('')
              advise.reset()
            }}
          >
            Start again
          </button>
        </div>
        <Examples
          items={ADVISOR_EXAMPLES}
          onPick={(m) => {
            setMessage(m)
            send(m)
          }}
        />
      </form>
      {advise.isError && <ErrorPanel error={advise.error} />}
      <div className="stack" aria-live="polite">{advise.data && <Advice reply={advise.data} />}</div>
    </div>
  )
}

function Advice({ reply }: { reply: AdvisorResponse }) {
  if (reply.fallback)
    return <p className="alert alert-warn">{reply.message} <Link to={reply.link}>Compare plans</Link></p>
  return (
    <>
      <p>
        <Badge tone="neutral">{reply.mode === 'GENERATIVE' ? 'Understood by AI' : 'Understood by rules (no AI model)'}</Badge>
      </p>
      {reply.interpretedRequirement && <p><strong>Understood:</strong> {reply.interpretedRequirement}</p>}
      {reply.clarifyingQuestion && <p className="alert alert-warn">{reply.clarifyingQuestion} Reply in the box above.</p>}
      {reply.notes?.map((n) => <p key={n}>{n}</p>)}
      {reply.recommendations.map((r) => (
        <article className="card" key={r.planId}>
          <div className="row-between">
            <h2>{r.rank}. {r.planName}</h2>
            {r.withinBudget ? <Badge tone="good">Within budget</Badge> : <Badge tone="warn">Above budget</Badge>}
          </div>
          <p>
            <strong>{formatINR(r.annualPremium)}</strong> a year ({formatINR(r.monthlyPremium)} a month) · {r.insurer}
          </p>
          <p>{r.reason}</p>
          <Link to={`/plans/${r.planId}?members=${membersParam(reply.members)}&cover=${reply.coverAmount ?? ''}`}>
            See price breakdown
          </Link>
        </article>
      ))}
      {reply.recommendations.length > 1 && (
        <Link
          className="btn btn-primary"
          to={`/compare?codes=${reply.recommendations.map((r) => r.planId).join(',')}&members=${membersParam(reply.members)}&cover=${reply.coverAmount ?? ''}`}
        >
          Compare these {reply.recommendations.length} plans
        </Link>
      )}
      {reply.excludedPlans.length > 0 && (
        <div className="card">
          <h2>Left out</h2>
          <ul>
            {reply.excludedPlans.map((p) => (
              <li key={p.planId}>{p.planName}: {p.why}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="field-hint">{reply.disclaimer}</p>
    </>
  )
}

/** Ages only come back from the advisor; the eldest two adults are self and spouse, under-18s are children. */
function membersParam(ages: number[]): string {
  const adults = ages.filter((a) => a >= 18).map((a, i) => `${i === 0 ? 'SELF' : 'SPOUSE'}:${a}`)
  const children = ages.filter((a) => a < 18).map((a) => `SON:${a}`)
  return [...adults, ...children].join(',')
}
