import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { createQuote } from '../api/endpoints'
import { pendingSelection, pendingQuoteRef } from '../lib/session'

/**
 * After sign-in or registration: if the visitor had chosen a plan ("Buy this plan" while anonymous),
 * save it as a quote and continue to the proposal; otherwise go to `fallback`.
 */
export function useContinueJourney() {
  const navigate = useNavigate()
  const save = useMutation({ mutationFn: createQuote })

  async function continueJourney(fallback: string) {
    const sel = pendingSelection.get()
    if (!sel) {
      navigate(fallback, { replace: true })
      return
    }
    const quote = await save.mutateAsync(sel)
    pendingSelection.set(null)
    pendingQuoteRef.set(null)
    navigate(`/buy/${encodeURIComponent(quote.quoteRef)}`, { replace: true })
  }

  return { continueJourney, saving: save.isPending, error: save.error, hasPending: !!pendingSelection.get() }
}
