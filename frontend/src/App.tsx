import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { makeQueryClient } from './lib/queryClient'
import { Layout } from './components/Layout'
import { BreakdownPage } from './pages/BreakdownPage'
import { ComparePage } from './pages/ComparePage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { AdminMetricsPage, DemoPage } from './pages/admin'
import { AdvisorPage, AskPage } from './pages/assistants'
import { BuyPage, PayPage, ProposalResultPage } from './pages/buy'
import { ClaimDetailPage, ClaimsPage, NewClaimPage, StaffClaimDetailPage, StaffClaimsPage } from './pages/claims'
import { AccountPage } from './pages/MyInsurance'
import { ClaimCheckPage } from './pages/ClaimCheck'
import { ClaimHelpPage } from './pages/ClaimHelp'
import { NoAccessPage, NotFoundPage, StaffAgentsPage } from './pages/Placeholders'
import { PoliciesPage, PolicyDetailPage } from './pages/policies'
import { PlansPage } from './pages/PlansPage'
import { RegisterPage, VerifyOtpPage } from './pages/RegisterPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Phase 1: public journey */}
        <Route index element={<HomePage />} />
        <Route path="plans" element={<PlansPage />} />
        <Route path="plans/:code" element={<BreakdownPage />} />
        <Route path="compare" element={<ComparePage />} />
        <Route path="claim" element={<ClaimHelpPage />} />
        <Route path="claim-check" element={<ClaimCheckPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="register/verify" element={<VerifyOtpPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="account" element={<AccountPage />} />
        {/* Phase 2: buy, policy, claims, ask */}
        <Route path="buy/:quoteRef" element={<BuyPage />} />
        <Route path="proposals/:id/result" element={<ProposalResultPage />} />
        <Route path="pay/:proposalId" element={<PayPage />} />
        <Route path="policies" element={<PoliciesPage />} />
        <Route path="policies/:id" element={<PolicyDetailPage />} />
        <Route path="claims" element={<ClaimsPage />} />
        <Route path="claims/new" element={<NewClaimPage />} />
        <Route path="claims/:id" element={<ClaimDetailPage />} />
        <Route path="ask" element={<AskPage />} />
        {/* Phase 3: advisor, staff, admin, demo helper */}
        <Route path="advisor" element={<AdvisorPage />} />
        <Route path="staff/claims" element={<StaffClaimsPage />} />
        <Route path="staff/claims/:id" element={<StaffClaimDetailPage />} />
        <Route path="admin/metrics" element={<AdminMetricsPage />} />
        <Route path="demo" element={<DemoPage />} />
        {/* Phase 4 */}
        <Route path="staff/agents" element={<StaffAgentsPage />} />
        <Route path="no-access" element={<NoAccessPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [qc] = useState(() => client ?? makeQueryClient())
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}
