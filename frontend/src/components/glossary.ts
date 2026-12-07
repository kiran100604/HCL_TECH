import { useQuery } from '@tanstack/react-query'
import { getGlossary } from '../api/endpoints'
import type { GlossaryEntry } from '../api/types'

export function useGlossary() {
  return useQuery({ queryKey: ['glossary'], queryFn: getGlossary, staleTime: Infinity, gcTime: Infinity })
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function findTerm(entries: GlossaryEntry[] | undefined, name: string): GlossaryEntry | undefined {
  if (!entries) return undefined
  const n = norm(name)
  return entries.find((e) => norm(e.term) === n) ?? entries.find((e) => norm(e.term).startsWith(n))
}
