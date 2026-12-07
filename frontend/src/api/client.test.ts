import { describe, expect, it } from 'vitest'
import { authStore } from './authStore'
import { ApiError, apiRequest, toErrorBody } from './client'
import { getMe, getPlans, login, register } from './endpoints'

describe('apiRequest error mapping', () => {
  it('parses {code, message, fieldErrors} into a typed ApiError', async () => {
    const err = await register({
      fullName: 'Test User',
      email: 'test@example.com',
      mobile: '9876543210',
      password: 'secret123',
      dob: '1990-01-01',
      pan: 'ABCDE123F',
      pinCode: '411013',
      city: 'Pune',
      consent: true,
    }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    const e = err as ApiError
    expect(e.status).toBe(400)
    expect(e.code).toBe('VALIDATION_FAILED')
    expect(e.message).toBe('Please fix the highlighted fields.')
    expect(e.fieldErrors).toEqual([
      { field: 'pan', message: 'PAN must be 5 letters, 4 digits, 1 letter. You entered 9 characters.' },
    ])
    expect(e.fieldMap()).toEqual({ pan: 'PAN must be 5 letters, 4 digits, 1 letter. You entered 9 characters.' })
  })

  it('returns the generic login failure from the server', async () => {
    const err = (await login({ login: 'neha.kulkarni@example.com', password: 'wrong' }).catch((e: unknown) => e)) as ApiError
    expect(err.status).toBe(401)
    expect(err.message).toBe('Invalid email/mobile or password')
  })

  it('adds the bearer token and logs out on 401', async () => {
    const res = await login({ login: 'neha.kulkarni@example.com', password: 'Demo@1234' })
    authStore.setToken(res.token)
    expect((await getMe()).fullName).toBe('Neha Kulkarni')

    authStore.setToken('mock-token.999999') // a token the server no longer accepts
    const err = (await getMe().catch((e: unknown) => e)) as ApiError
    expect(err.code).toBe('UNAUTHENTICATED')
    expect(authStore.getToken()).toBeNull()
    expect(sessionStorage.getItem('ss.token')).toBeNull()
  })

  it('maps a non-contract error body (e.g. a proxy 502 HTML page) to a friendly error', () => {
    expect(toErrorBody(502, null)).toEqual({
      code: 'HTTP_502',
      message: 'The service is not responding right now. Please try again.',
      fieldErrors: [],
    })
    expect(toErrorBody(401, null).code).toBe('UNAUTHENTICATED')
    expect(toErrorBody(409, { code: 'DUPLICATE_PAN', message: 'Taken' })).toEqual({
      code: 'DUPLICATE_PAN',
      message: 'Taken',
      fieldErrors: [],
    })
  })

  it('answers unknown endpoints with a contract-shaped 404', async () => {
    await expect(apiRequest('/api/does-not-exist')).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  it('stores the token only in sessionStorage', async () => {
    const res = await login({ login: 'priya.nair@example.com', password: 'Demo@1234' })
    authStore.setToken(res.token)
    expect(sessionStorage.getItem('ss.token')).toBe(res.token)
    expect(localStorage.length).toBe(0)
    authStore.clear()
  })
})

describe('getPlans', () => {
  it('returns contract-shaped PlanCards with pricing for the Kulkarni family', async () => {
    const cards = await getPlans({
      members: [
        { relationship: 'SELF', age: 35 },
        { relationship: 'SPOUSE', age: 33 },
        { relationship: 'SON', age: 6 },
      ],
      cover: 1000000,
      sort: 'PREMIUM',
    })
    expect(cards.map((c) => [c.code, c.pricing?.planPremium])).toEqual([
      ['OI-CB', 14883],
      ['OI-CP', 19239],
      ['BG-FS', 21417],
      ['HL-PH', 27951],
    ])
    expect(cards.find((c) => c.code === 'BG-FS')?.popular).toBe(true)
  })

  it('applies filters on the server side', async () => {
    const cards = await getPlans({ filter: ['NO_COPAY', 'MATERNITY'] })
    expect(cards.map((c) => c.code)).toEqual(['HL-PH'])
    expect(cards[0].pricing).toBeNull()
  })
})
