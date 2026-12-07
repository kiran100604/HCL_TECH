// Acceptance checks for the Phase 1 public journey, run against the mock API (VITE_USE_MOCKS=true via .env.test).
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/renderApp'

const KULKARNI = 'members=SELF:35,SPOUSE:33,SON:6&cover=1000000'

describe('AC2: quick quote → plans with the spec premiums', () => {
  it('SELF 35, SPOUSE 33, SON 6, ₹10L, pin 411013 shows all four premiums', async () => {
    const { user } = renderApp('/')

    await user.selectOptions(screen.getByLabelText('Person 1'), 'SELF')
    await user.type(screen.getAllByLabelText('Age')[0], '35')
    await user.click(screen.getByRole('button', { name: '+ Add a person' }))
    await user.selectOptions(screen.getByLabelText('Person 2'), 'SPOUSE')
    await user.type(screen.getAllByLabelText('Age')[1], '33')
    await user.click(screen.getByRole('button', { name: '+ Add a person' }))
    await user.selectOptions(screen.getByLabelText('Person 3'), 'SON')
    await user.type(screen.getAllByLabelText('Age')[2], '6')
    await user.click(screen.getByRole('radio', { name: /₹10 lakh/ }))
    await user.type(screen.getByLabelText('PIN code'), '411013')
    await user.click(screen.getByRole('button', { name: 'See plans and premiums' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Plans' })).toBeInTheDocument()
    expect(await screen.findByTestId('premium-BG-FS')).toHaveTextContent('₹21,417')
    expect(screen.getByTestId('premium-OI-CP')).toHaveTextContent('₹19,239')
    expect(screen.getByTestId('premium-HL-PH')).toHaveTextContent('₹27,951')
    expect(screen.getByTestId('premium-OI-CB')).toHaveTextContent('₹14,883')
    // Popular tag and key facts on the card
    const fs = screen.getByRole('article', { name: 'Family Shield' })
    expect(within(fs).getByText('Popular')).toBeInTheDocument()
    expect(within(fs).getByText('9,800')).toBeInTheDocument()
    expect(within(fs).getByText('2 years')).toBeInTheDocument()
  })

  it('quick quote rejects a bad PIN and a missing age inline', async () => {
    const { user } = renderApp('/')
    await user.type(screen.getByLabelText('PIN code'), '4110')
    await user.click(screen.getByRole('button', { name: 'See plans and premiums' }))
    expect(screen.getByText('Enter a 6-digit PIN code.')).toBeInTheDocument()
    expect(screen.getByText('Enter the age in whole years.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Plans' })).not.toBeInTheDocument()
  })

  it('unpriced combinations show the server message instead of a price', async () => {
    renderApp('/plans?members=SELF:35,SPOUSE:33,SON:6&cover=500000')
    const ph = await screen.findByRole('article', { name: 'Premier Health' })
    expect(await within(ph).findByText(/Premier Health is not offered for ₹5 lakh cover/)).toBeInTheDocument()
    expect(within(ph).queryByTestId('premium-HL-PH')).not.toBeInTheDocument()
    expect(within(ph).getByRole('button', { name: /View breakdown/ })).toBeDisabled()
  })

  it('sort and filters are passed to the API', async () => {
    const { user } = renderApp(`/plans?${KULKARNI}`)
    await screen.findByTestId('premium-BG-FS')
    await user.selectOptions(screen.getByLabelText('Sort by'), 'PREMIUM')
    await waitFor(() =>
      expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby'))).toEqual([
        'plan-OI-CB-name',
        'plan-OI-CP-name',
        'plan-BG-FS-name',
        'plan-HL-PH-name',
      ]),
    )
    await user.click(screen.getByRole('checkbox', { name: 'No co-payment' }))
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Care Basic' })).not.toBeInTheDocument())
    await user.click(screen.getByRole('checkbox', { name: 'Covers maternity' }))
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1))
    expect(screen.getByRole('article', { name: 'Premier Health' })).toBeInTheDocument()
  })
})

describe('AC3: premium breakdown and "what changed" cues', () => {
  it('shows every line, add-on totals and the cover-change cue', async () => {
    const { user } = renderApp(`/plans/BG-FS?${KULKARNI}`)

    expect(await screen.findByTestId('formula')).toHaveTextContent('₹11,800 × 1.65 × 1.10 = ₹21,417')
    expect(screen.getByTestId('plan-premium')).toHaveTextContent('₹21,417')
    expect(screen.getByText('Online discount (5% of the plan premium)').nextSibling).toHaveTextContent('−₹1,071')
    expect(screen.getByTestId('total')).toHaveTextContent('₹20,346')

    await user.click(await screen.findByRole('checkbox', { name: /Critical Illness/ }))
    expect(await screen.findByTestId('change-cue')).toHaveTextContent('+₹2,300 because you added Critical Illness')
    await user.click(screen.getByRole('checkbox', { name: /Personal Accident/ }))
    await waitFor(() => expect(screen.getByTestId('total')).toHaveTextContent('₹23,296'))
    expect(screen.getByTestId('monthly')).toHaveTextContent('about ₹1,941 a month')
    expect(screen.getByTestId('change-cue')).toHaveTextContent('+₹650 because you added Personal Accident')

    await user.selectOptions(screen.getByLabelText('Cover amount'), '2000000')
    await waitFor(() => expect(screen.getByTestId('plan-premium')).toHaveTextContent('₹29,948'))
    expect(screen.getByTestId('change-cue')).toHaveTextContent('+₹8,531 because cover went from ₹10L to ₹20L')
  })

  it('"Buy this plan" sends an anonymous visitor to registration and keeps the choice', async () => {
    const { user } = renderApp(`/plans/BG-FS?${KULKARNI}&addons=CRITICAL_ILLNESS`)
    await screen.findByTestId('formula')
    await user.click(screen.getByRole('button', { name: 'Buy this plan' }))
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(JSON.parse(sessionStorage.getItem('ss.pendingSelection')!)).toMatchObject({
      planCode: 'BG-FS',
      sumInsured: 1000000,
      addons: ['CRITICAL_ILLNESS'],
    })
  })
})

describe('AC4: compare up to three plans', () => {
  it('blocks a 4th selection with a message, then renders the 3-plan comparison', async () => {
    const { user } = renderApp(`/plans?${KULKARNI}`)
    await screen.findByTestId('premium-BG-FS')
    const compareBox = (name: string) => within(screen.getByRole('article', { name })).getByRole('checkbox', { name: 'Compare' })

    await user.click(compareBox('Care Basic'))
    await user.click(compareBox('Care Plus'))
    await user.click(compareBox('Family Shield'))
    await user.click(compareBox('Premier Health'))

    expect(screen.getByRole('alert')).toHaveTextContent('You can compare up to 3 plans. Untick one to add another.')
    expect(compareBox('Premier Health')).not.toBeChecked()
    expect(screen.getByText('3 of 3 plans selected to compare')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Compare selected (3)' }))
    const table = await screen.findByRole('table')
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3)
    const premiumRow = table.querySelector('tr[data-row="premium"]')!
    expect(premiumRow).toHaveTextContent('₹14,883')
    expect(premiumRow).toHaveTextContent('₹19,239')
    expect(premiumRow).toHaveTextContent('₹21,417')
    // Cheapest premium highlighted with text, not just colour
    expect(within(premiumRow as HTMLElement).getByText('Cheapest').closest('td')).toHaveTextContent('₹14,883')
    const pedRow = table.querySelector('tr[data-row="ped"]') as HTMLElement
    expect(within(pedRow).getByText('Shortest').closest('td')).toHaveTextContent('2 years')
  })

  it('the compare page also refuses a 4th plan', async () => {
    const { user } = renderApp(`/compare?codes=OI-CB,OI-CP,BG-FS&${KULKARNI}`)
    await screen.findByRole('table')
    await user.selectOptions(screen.getByLabelText('Add a plan'), 'HL-PH')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('You can compare up to 3 plans. Remove one to add another.')
    expect(within(screen.getByRole('table')).getAllByRole('columnheader')).toHaveLength(3)
  })
})

async function fillRegister(user: ReturnType<typeof renderApp>['user'], pan: string) {
  await user.type(screen.getByLabelText('Full name (as on PAN)'), 'Test Customer')
  await user.type(screen.getByLabelText('Date of birth'), '1991-03-14')
  await user.type(screen.getByLabelText('Mobile number'), '9123456780')
  await user.type(screen.getByLabelText('Email'), `test.${pan.toLowerCase()}@example.com`)
  await user.type(screen.getByLabelText('PAN'), pan)
  await user.type(screen.getByLabelText('PIN code'), '411013')
  await user.type(screen.getByLabelText('City'), 'Pune')
  await user.type(screen.getByLabelText('Password'), 'secret123')
  await user.type(screen.getByLabelText('Confirm password'), 'secret123')
  await user.click(screen.getByRole('checkbox', { name: /I agree to the terms/ }))
}

describe('AC5: registration shows server fieldErrors inline', () => {
  it('shows the mock server VALIDATION_FAILED message under PAN', async () => {
    const { user } = renderApp('/register')
    await fillRegister(user, 'ZZZZZ9999Z') // passes the client regex; the mock server rejects it
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    const pan = screen.getByLabelText('PAN')
    const msg = 'This PAN could not be verified with the issuing authority. Check it against your PAN card.'
    expect(await screen.findByText(msg)).toBeInTheDocument()
    expect(pan).toHaveAttribute('aria-invalid', 'true')
    expect(pan).toHaveAccessibleDescription(expect.stringContaining(msg))
    expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields.')
  })

  it('client checks block a 9-character PAN and a weak password before submitting', async () => {
    const { user } = renderApp('/register')
    await fillRegister(user, 'ABCDE123F')
    await user.clear(screen.getByLabelText('Password'))
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('PAN must be 5 letters, 4 digits, 1 letter. You entered 9 characters.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters with at least one letter and one digit.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Verify your mobile' })).not.toBeInTheDocument()
  })

  it('registers, verifies OTP 123456 and shows the KYC badge from /api/me', async () => {
    const { user } = renderApp('/register')
    await fillRegister(user, 'ABCPT1234Q')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Verify your mobile' })).toBeInTheDocument()
    expect(screen.getByText('ABCPT****Q')).toBeInTheDocument()
    expect(screen.getAllByText('KYC pending').length).toBeGreaterThan(0)

    await user.type(screen.getByLabelText(/6-digit code/), '111111')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByText('That code is not right. Check the SMS and try again.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/6-digit code/))
    await user.type(screen.getByLabelText(/6-digit code/), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByRole('heading', { name: 'You’re all set' })).toBeInTheDocument()
    expect(screen.getAllByText('KYC verified').length).toBeGreaterThan(0)
  })

  it('a duplicate PAN (409) is shown under PAN', async () => {
    const { user } = renderApp('/register')
    await fillRegister(user, 'ABCDE1234F')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('This PAN is already registered to another account.', { selector: '.field-error' })).toBeInTheDocument()
  })
})

describe('Login', () => {
  it('shows the server generic error, then signs in', async () => {
    const { user } = renderApp('/login')
    await user.type(screen.getByLabelText('Email or mobile number'), 'neha.kulkarni@example.com')
    await user.type(screen.getByLabelText('Password'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email/mobile or password')

    await user.clear(screen.getByLabelText('Password'))
    await user.type(screen.getByLabelText('Password'), 'Demo@1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('link', { name: 'Neha Kulkarni' })).toBeInTheDocument()
  })

  it('after login, a pending plan choice becomes a saved quote and continues to the proposal', async () => {
    sessionStorage.setItem(
      'ss.pendingSelection',
      JSON.stringify({
        planCode: 'BG-FS',
        sumInsured: 1000000,
        members: [
          { relationship: 'SELF', age: 35 },
          { relationship: 'SPOUSE', age: 33 },
          { relationship: 'SON', age: 6 },
        ],
        addons: ['CRITICAL_ILLNESS', 'PERSONAL_ACCIDENT'],
      }),
    )
    const { user } = renderApp('/login')
    await user.type(screen.getByLabelText('Email or mobile number'), 'neha.kulkarni@example.com')
    await user.type(screen.getByLabelText('Password'), 'Demo@1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('FS-10L-2026-1125')).toBeInTheDocument()
    expect(sessionStorage.getItem('ss.pendingSelection')).toBeNull()
  })
})

describe('Glossary tooltips', () => {
  it('shows the definition from /api/glossary on focus', async () => {
    const { user } = renderApp(`/plans?${KULKARNI}`)
    await screen.findByTestId('premium-BG-FS')
    const fs = screen.getByRole('article', { name: 'Family Shield' })
    const trigger = await within(fs).findByRole('button', { name: /Co-payment/ })
    expect(trigger).toHaveAccessibleDescription(/The share of every approved claim that you pay yourself/)
    await user.click(trigger)
    const tip = document.getElementById(trigger.getAttribute('aria-describedby')!)!
    expect(tip).toBeVisible()
    expect(tip).toHaveTextContent('co-payment: The share of every approved claim that you pay yourself, for example 10%.')
    await user.keyboard('{Escape}')
    expect(tip).not.toBeVisible()
  })
})
