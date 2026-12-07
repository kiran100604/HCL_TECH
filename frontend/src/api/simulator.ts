import { apiRequest } from './client'

export interface SimulationCase {
  sumInsured: number
  daysAfterStart: number
  accident: boolean
  preExisting: boolean
  bill: number
  consumables: number
}
export interface SimulationResult {
  planCode: string
  planName: string
  insurer: string
  version: string
  eligible: boolean
  payableAmount: number
  youPay: number
  reasons: { code: string; message: string; section: string; version: string }[]
  routedTo: string
  firstPayableDay: number
  firstPayableDate: string
  roomRentRule: string
  copayPct: number
}

export const simulateClaim = (body: SimulationCase) =>
  apiRequest<{ asOf: string; results: SimulationResult[] }>('/api/claim-simulator', { method: 'POST', body })
