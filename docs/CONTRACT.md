# SecureShield: Shared Contract (v1.1, updated end of Phase 1 backend)

Every agent builds against this file. It is the only source of truth for paths, ports, JSON shapes,
enums, seed logins and file ownership. **Only the Main agent edits it.** If you need a change, write it
in your hand-off report under "Contract change requests" and keep coding against the current version.

**Stack decision: the backend is Python (FastAPI), not Java.** `docs/SOLUTION_DESIGN.html` was written for
Java/Spring. Read every Java term in it as its Python equivalent from §2 below (Spring Boot → FastAPI,
Flyway → SQL files in `backend/db/`, BigDecimal → `decimal.Decimal`, JUnit → pytest, Spring AI → direct SDK calls).
The architecture, rules, endpoints and guardrails stay the same.

If the hackathon spec (`docs/SPEC.md`) disagrees with a business number or rule here, the spec wins:
report the difference, don't silently change shapes.

---

## 1. Repository ownership (prevents merge conflicts)

| Path | Owner | Others may |
|---|---|---|
| `backend/**` (except the two files below) | Main | read only |
| `backend/db/03_seed.sql` | Agent C | read only |
| `backend/app/data/glossary.json` | Agent C | read only |
| `frontend/**` | Agent B | read only |
| `knowledge/**` | Agent C | read only |
| `scripts/**` | Agent C | read, run |
| `docs/**` (except `CONTRACT.md`, `AGENT_PLAN.md`, `SOLUTION_DESIGN.html`) | Agent C | read |
| `docs/CONTRACT.md`, `docs/AGENT_PLAN.md`, `docs/SPEC.md`, `docker-compose.yml`, `.env.example`, root `README.md`, `.gitignore`, root `requirements.txt` | Main | read only |

Git: each agent works in its own worktree and branch.

```
git worktree add ../HCL-frontend -b feat/frontend   # Agent B
git worktree add ../HCL-content  -b feat/content    # Agent C
# Main stays in ./HCL on feat/backend
```

At the end of each phase the user merges into `main` in this order: `feat/content`, `feat/backend`,
`feat/frontend`. Then every agent runs `git merge main` into its branch before the next phase.
Because the paths are disjoint, merges must be conflict-free. If you touch a file you don't own, the phase fails.

---

## 2. Runtime facts

| Item | Value |
|---|---|
| Backend stack | Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2 + psycopg2, pgvector, `fastembed` (local ONNX `all-MiniLM-L6-v2`, 384-dim, no torch), Anthropic/OpenAI SDK behind one gateway, PyJWT, bcrypt, `cryptography` (AES-GCM), `jsonschema`, pytest. Deps in `backend/requirements.txt` |
| Backend run | `cd backend && ../.venv/Scripts/python -m uvicorn app.main:app --port 8080 --reload` (Windows; `../.venv/bin/python` elsewhere). Tests: `cd backend && ../.venv/Scripts/python -m pytest`. Health: `GET /api/health` |
| Schema and seed | Plain SQL run by Postgres from `/docker-entrypoint-initdb.d` on a fresh volume, in this order: `backend/db/01_schema.sql` (Main), `02_reference.sql` (Main: insurers, plans, rating tables, add-ons, wording rules), `03_seed.sql` (Agent C: users, personas, policies, claims). Reset = `docker compose down -v && docker compose up -d db` |
| Backend | `http://localhost:8080`, all routes under `/api`, OpenAPI at `/docs` |
| Frontend dev | `http://localhost:5173`, Vite proxies `/api` → `http://localhost:8080` |
| DB | Postgres 16 + pgvector, **host port `5433`** (5432 is often taken by a local Postgres), db `secureshield`, user `secureshield`, password from `DB_PASSWORD` (default `secureshield`) |
| Business date | `2026-11-25` (env `BUSINESS_DATE`). All "today" logic uses it. |
| Auth | `Authorization: Bearer <jwt>`, 60 min expiry. JWT claims: `sub` (user id), `role`, `name` |
| Money | Whole rupees as JSON **numbers** (e.g. `21417`). The frontend formats with `en-IN` grouping (`₹21,417`, `₹1,12,500`). The frontend never computes premiums. |
| Dates | ISO `YYYY-MM-DD` strings |
| Sum insured values | `500000`, `1000000`, `2000000` (spec: 5, 10 or 20 lakh). A value above 20L prices as `NOT_RATED_IN_DEMO` with an "underwriter" message; other values are `NOT_OFFERED`. |

---

## 3. Enums

```
Role            CUSTOMER | CLAIMS_OFFICER | SENIOR_CLAIMS_MANAGER | UNDERWRITER | ADMIN
Relationship    SELF | SPOUSE | SON | DAUGHTER | FATHER | MOTHER        (SON/DAUGHTER = child)
FamilyType      1A | 2A | 2A1C | 2A2C | UNSUPPORTED
PricingStatus   OK | NOT_OFFERED | NOT_RATED_IN_DEMO
AddonCode       CRITICAL_ILLNESS | PERSONAL_ACCIDENT | OUTPATIENT   (₹2,300 / ₹650 / ₹1,400; prices always from server)
Condition       HYPERTENSION | DIABETES | ASTHMA | THYROID | CANCER | HEART_DISEASE | KIDNEY_DISEASE | HIV | OTHER
ProposalStatus  DRAFT | ACCEPTED | REFERRED | DECLINED
PaymentMethod   UPI | CARD
PaymentStatus   PENDING | SUCCESS | FAILED
PolicyStatus    ACTIVE | CANCELLED | EXPIRED
ClaimMode       CASHLESS | REIMBURSEMENT
ClaimStatus     SUBMITTED | DOCUMENTS_PENDING | UNDER_REVIEW | APPROVED | REJECTED | SETTLED
DocStatus       DUE | RECEIVED | DUE_AFTER_DISCHARGE
Confidence      HIGH | MEDIUM | LOW
AdvisorIntent   RECOMMEND | COVERAGE_GUARANTEE | OTHER
```

Plan codes (spec §3.12 gives only `BG-FS`; the rest follow the same insurer-prefix pattern):
`OI-CB` Care Basic (Orion Insurance), `OI-CP` Care Plus (Orion Insurance), `BG-FS` Family Shield (Bluecrest General),
`HL-PH` Premier Health (Harbor Life).

---

## 4. Errors

Every non-2xx response:

```json
{ "code": "VALIDATION_FAILED", "message": "Please fix the highlighted fields.",
  "fieldErrors": [ { "field": "pan", "message": "PAN must be 5 letters, 4 digits, 1 letter. You entered 9 characters." } ] }
```

Codes used: `VALIDATION_FAILED` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `AUTHORITY_EXCEEDED` (403),
`NOT_FOUND` (404, also for other people's data), `CONFLICT` (409), `NOT_QUOTABLE` (409, saving a quote whose pricing status isn't OK), `PROPOSAL_NOT_ACCEPTED` (409),
`ALREADY_PAID` (409), `DUPLICATE_PAN` (409), `DUPLICATE_USER` (409), `RATE_LIMITED` (429), `AI_UNAVAILABLE` (503).

Lists that page: `?page=0&size=20` → `{ "items": [...], "page": 0, "size": 20, "total": 57 }`.

---

## 5. Shared objects

### Member (quote input)
```json
{ "relationship": "SELF", "age": 35 }
```
In query strings members are written `SELF:35,SPOUSE:33,SON:6` (the spec's Kulkarni family: Neha 35, Aditya 33, Aarav 6).

### PremiumBreakdown
```json
{
  "status": "OK",
  "message": null,
  "planCode": "BG-FS", "planName": "Family Shield", "sumInsured": 1000000,
  "familyType": "2A1C", "eldestAge": 35,
  "basePremium": 11800, "familyFactor": 1.65, "ageFactor": 1.10,
  "planPremium": 21417,
  "discountPct": 5, "discount": 1071,
  "addons": [ { "code": "CRITICAL_ILLNESS", "name": "Critical Illness", "price": 2300 },
              { "code": "PERSONAL_ACCIDENT", "name": "Personal Accident", "price": 650 } ],
  "taxPct": 0, "taxes": 0,
  "total": 23296, "monthly": 1941
}
```
(`addons` lists only the add-ons the customer selected; with none selected, `total` here would be 20346.)
When `status` is `NOT_OFFERED` or `NOT_RATED_IN_DEMO`, every number is `null` and `message` explains why.

### PlanCard
```json
{
  "code": "BG-FS", "name": "Family Shield", "insurer": "Bluecrest General",
  "copayPct": 0, "roomRentRule": "Any room", "pedWaitingMonths": 24,
  "restoration": "Once a year", "hasRestoration": true, "maternity": "Not covered", "hasMaternity": false,
  "cashlessHospitals": 9800, "csrPct": 96, "popular": true,
  "pricing": { "...PremiumBreakdown..." }
}
```

---

## 6. Endpoints

`P` = public, `C` = CUSTOMER, `S` = CLAIMS_OFFICER or SENIOR_CLAIMS_MANAGER, `A` = ADMIN.

### Identity
| | Path | Who | Request → Response |
|---|---|---|---|
| POST | `/api/auth/register` | P | `{fullName, email, mobile, password, dob, pan, pinCode, city, consent:true, quoteRef?}` → `201 {token, user: Me}` |
| POST | `/api/auth/login` | P | `{login, password}` (login = email or mobile) → `{token, user: Me}`. Failure: 401 "Invalid email/mobile or password" |
| POST | `/api/auth/otp/verify` | C | `{otp}` (`123456` in sandbox) → `{mobileVerified: true}` |
| GET | `/api/me` | any | → `Me` |

`Me = {id, fullName, email, mobileMasked, role, kycStatus: "VERIFIED"|"PENDING", mobileVerified, panMasked, authorityLimit}`
(`kycStatus`, `mobileVerified`, `panMasked` only for customers. KYC is `PENDING` after registration and becomes `VERIFIED` when the OTP is verified.)
(`authorityLimit`: 100000 for CLAIMS_OFFICER, `null` = unlimited for SENIOR_CLAIMS_MANAGER, absent for others.)

### Catalogue and quotes
| | Path | Who | Request → Response |
|---|---|---|---|
| GET | `/api/plans?members=SELF:35,SPOUSE:33,SON:6&cover=1000000&pin=411013&sort=PREMIUM\|CASHLESS\|CSR\|WAIT&filter=NO_COPAY,MATERNITY,RESTORATION` | P | → `PlanCard[]` (pricing present when members+cover given) |
| GET | `/api/plans/compare?codes=BG-FS,OI-CP&members=...&cover=...` | P | → `{ plans: PlanCard[] }` (max 3) |
| POST | `/api/quotes/preview` | P | `{planCode, sumInsured, members: Member[], addons: AddonCode[], pinCode?}` → `PremiumBreakdown` |
| GET | `/api/addons` | P | → `[{code, name, price, description}]` |
| POST | `/api/quotes` | P (token optional) | same body as preview → `201 {quoteRef, validTill, expired, breakdown: PremiumBreakdown}`. Anonymous quotes have no owner; pass `quoteRef` to register to attach it. Ref format `FS-10L-2026-1125` (plan, cover, business date), `-2`, `-3`… if taken. 409 `NOT_QUOTABLE` if not priceable |
| GET | `/api/quotes/{ref}` | P / C | → same. An owned quote is visible only to its owner (404 otherwise) |
| GET | `/api/glossary` | P | → `[{term, definition}]` |

"What changed" cue: the frontend calls `/quotes/preview` before and after a change and shows `after.total - before.total`
with the field that changed. That subtraction of two server numbers is the only arithmetic the UI does.

### Proposal and underwriting
| | Path | Who | Request → Response |
|---|---|---|---|
| POST | `/api/proposals` | C | `{quoteRef}` → `Proposal` (DRAFT) |
| PUT | `/api/proposals/{id}` | C | `{members: ProposalMember[], nominee: {name, relationship, dob}, address: {line1, city, pinCode}}` → `Proposal` |
| POST | `/api/proposals/{id}/submit` | C | `{declarationsAccepted: true}` → `Proposal` with result |
| GET | `/api/proposals/{id}` | C | → `Proposal` |

```json
ProposalMember = { "name": "Aditya Kulkarni", "dob": "1993-05-20", "relationship": "SPOUSE",
                   "hasCondition": true, "condition": "HYPERTENSION", "conditionOther": null, "sinceYear": 2023 }
Proposal = { "id": 12, "quoteRef": "FS-10L-2026-1125", "status": "ACCEPTED",
             "reasons": [ { "code": "PED_STANDARD_WAIT", "message": "Hypertension accepted with the standard 24-month waiting period." } ],
             "nextStep": null, "amountDue": 23296, "members": [...], "nominee": {...}, "address": {...} }
```
REFERRED/DECLINED carry a plain-language `nextStep` (e.g. "An underwriter will contact you within 2 working days.").

### Payment and policy
| | Path | Who | Request → Response |
|---|---|---|---|
| POST | `/api/payments` header `Idempotency-Key: <uuid>` | C | `{proposalId, method, upiId?, cardNumber?}` → `Payment` |
| GET | `/api/policies` | C | → `PolicySummary[]` |
| GET | `/api/policies/{id}` | C | → `PolicySummary` + `breakdown`, `nominee` |
| GET | `/api/policies/{id}/cancel-preview` | C | → `{eligible, refund, daysInForce, premiumPaid, reason}` |
| POST | `/api/policies/{id}/cancel` | C | `{confirm: true}` → `{status: "CANCELLED", refund}` |

```json
Payment = { "paymentId": 7, "status": "SUCCESS", "amount": 23296, "gatewayRef": "SBX-8F21",
            "failureReason": null, "policy": { "policyId": 3, "policyNo": "POL-HF-26-004581" } }
PolicySummary = { "id": 3, "policyNo": "POL-HF-26-004581", "planCode": "BG-FS", "planName": "Family Shield",
                  "status": "ACTIVE", "startDate": "2026-11-26", "endDate": "2027-11-25", "sumInsured": 1000000,
                  "premiumPaid": 23296, "wordingVersion": "2026.1", "freeLookEnd": "2026-12-25",
                  "renewalInDays": 365, "members": [ { "memberId": 9, "name": "Neha Kulkarni", "relationship": "SELF" } ] }
```
Sandbox rules: UPI `fail@okbank` → FAILED; any other `*@okbank` → SUCCESS; card `4000000000000002` → FAILED; other 16-digit cards → SUCCESS.
Same `Idempotency-Key` returns the stored `Payment` (HTTP 200) with no second charge.

### Claims
| | Path | Who | Request → Response |
|---|---|---|---|
| POST | `/api/claims` | C | `{policyId, memberId, hospital, hospitalCity?, admissionDate, mode, estimate, nonPayableItems?: [{category: "CONSUMABLES", amount}], condition?, accident}` → `Claim`. The first live claim is numbered CL-26-0388 (spec scenario 12) |
| GET | `/api/claims` | C | → `Claim[]` (mine) |
| GET | `/api/claims/{id}` | C, S | → `Claim` |
| POST | `/api/claims/{id}/documents` multipart `type`, `file` | C | → `Claim` |
| GET | `/api/staff/claims?queue=mine\|all` | S | → `Claim[]` (mine = routed to my role) |
| POST | `/api/claims/{id}/decision` | S | `{decision: "APPROVE"\|"REJECT", note}` → `Claim`, or 403 `AUTHORITY_EXCEEDED` |

```json
Claim = { "id": 1, "claimNo": "CL-26-0388", "policyId": 2, "policyNo": "...", "memberName": "...",
  "hospital": "...", "admissionDate": "2026-11-20", "mode": "CASHLESS", "estimate": 125000, "status": "UNDER_REVIEW",
  "eligibility": { "eligible": true, "payableAmount": 112500,
                   "reasons": [ { "code": "NON_PAYABLE_DEDUCTED", "message": "₹12,500 of consumables are not payable.", "section": "Non-payable items", "version": "2026.1" } ] },
  "routedTo": "SENIOR_CLAIMS_MANAGER", "decision": null, "decidedBy": null, "decidedAt": null,
  "documents": [ { "id": 4, "type": "DISCHARGE_SUMMARY", "status": "DUE_AFTER_DISCHARGE" } ],
  "events": [ { "at": "2026-11-20T10:02:00", "status": "SUBMITTED", "label": "Claim submitted" } ] }
```

### AI
| | Path | Who | Request → Response |
|---|---|---|---|
| POST | `/api/ai/knowledge/ask` | C | `{question, policyId?, planCode?, conversationId?}` → `KnowledgeAnswer` |
| POST | `/api/ai/advisor` | P (profile used if logged in) | `{message, conversationId?}` → `AdvisorResponse` |

```json
KnowledgeAnswer = {
  "fallback": false, "conversationId": "c-91f",
  "answer": "Pre-existing conditions are covered after 36 months of continuous cover [1].",
  "confidence": "HIGH", "followUpRequired": false, "nextStep": null,
  "sources": [ { "id": 1, "documentTitle": "Family Shield Policy Wording", "version": "2025.2", "section": "Waiting periods", "effectiveDate": "2025-04-01" } ],
  "resolvedScope": { "planCode": "BG-FS", "planName": "Family Shield", "asOf": "2025-10-22", "wordingVersion": "2025.2", "audience": "CUSTOMER" }
}
Not found = same shape, "answer": "I couldn't find this in SecureShield's approved documents.",
            "confidence": "LOW", "followUpRequired": true, "nextStep": "ASK_CUSTOMER_CARE", "sources": []

AdvisorResponse = {          // spec §3.9 field names, plus fallback/conversationId/intent/rank/monthlyPremium/keyFacts
  "fallback": false, "conversationId": "a-12", "intent": "RECOMMEND",
  "interpretedRequirement": "Family of 3 (35, 33, 6), Pune, INR 10 lakh, short wait first",
  "members": [35, 33, 6], "coverAmount": 1000000, "budget": 25000,
  "clarifyingQuestion": null,
  "recommendations": [ { "rank": 1, "planId": "BG-FS", "insurer": "Bluecrest General", "planName": "Family Shield",
      "annualPremium": 21417, "monthlyPremium": 1785, "withinBudget": true, "flags": [],
      "reason": "Shortest waiting period (2 years) within budget; 9,800 hospitals",
      "keyFacts": { "pedWaitingMonths": 24, "copayPct": 0, "maternity": "Not covered", "cashlessHospitals": 9800 } },
    { "rank": 3, "planId": "HL-PH", "insurer": "Harbor Life", "planName": "Premier Health", "annualPremium": 27951,
      "monthlyPremium": 2329, "withinBudget": false, "flags": ["ABOVE_BUDGET", "+₹2,951"], "reason": "...", "keyFacts": {} } ],
  "excludedPlans": [ { "planId": "OI-CB", "planName": "Care Basic", "why": "10% co-payment, 3-year waiting period" } ],
  "disclaimer": "Guidance only. No plan can promise that a claim will be paid."
}
AI fallback (any AI endpoint, model off or timed out) = { "fallback": true, "message": "...", "link": "/compare?members=...&cover=..." }
```
`monthlyPremium` = round_half_up(annualPremium / 12), computed by the server.

### Admin and evidence
| | Path | Who | Response |
|---|---|---|---|
| GET | `/api/admin/metrics` | A | `Metrics` (below) |
| GET | `/api/admin/ai-interactions?module=&page=` | A | page of `{id, module, questionMasked, confidence, sources, latencyMs, fallback, createdAt}` |
| GET/POST | `/api/knowledge/documents`, `/api/knowledge/documents/{id}/reindex` | A | list / reindex |

```json
Metrics = {
  "ai": { "total": 42, "byModule": { "ADVISOR": 12, "KNOWLEDGE": 30 }, "fallbackRate": 0.02,
          "notFoundRate": 0.17, "avgLatencyMs": 1840, "p95LatencyMs": 3900,
          "confidence": { "HIGH": 20, "MEDIUM": 5, "LOW": 5 }, "guardrailBlocks": 1 },
  "business": { "quotes": 31, "proposals": { "ACCEPTED": 6, "REFERRED": 2, "DECLINED": 1 },
                "payments": { "SUCCESS": 5, "FAILED": 2, "duplicatesPrevented": 3 },
                "policies": 7, "claims": { "total": 4, "autoRoutedToSenior": 1 } }
}
```

---

## 7. Seed logins (all password `Demo@1234`)

| Login | Role | Story |
|---|---|---|
| `neha.kulkarni@example.com` | CUSTOMER | Main demo user, 35, Pune 411013; spouse Aditya 33 (hypertension since 2023), son Aarav 6. Holds Care Plus POL-HF-25-001207 (renewal in 49 days); claim CL-26-0388 |
| `priya.nair@example.com` | CUSTOMER | Family Shield POL-HF-25-003108 from 22 Oct 2025, wording 2025.2; claim CL-26-0389 |
| `sunil.pawar@secureshield.example` | CLAIMS_OFFICER | Authority up to ₹1,00,000 |
| `rahul.verma@secureshield.example` | SENIOR_CLAIMS_MANAGER | Decides above ₹1,00,000; approves agent proposals |
| `meena.iyer@secureshield.example` | UNDERWRITER | Reviews referred proposals |
| `admin@secureshield.example` | ADMIN | Plans, rating tables, knowledge documents, metrics |

Source: spec §3.12 "Demo accounts". Seed claims are CL-26-0389 to CL-26-0392; **CL-26-0388 is not seeded**: it is created live in the demo (scenario 12) and gets that number from the claim sequence. Exact persona facts (names, DOBs, members, conditions, hospitals, amounts) are whatever the spec says;
Agent C records them in `docs/SEED_DATA.md`.

---

## 8. Knowledge file format (`knowledge/*.md`)

```markdown
---
title: Family Shield Policy Wording
docType: POLICY_WORDING        # POLICY_WORDING | FAQ | CLAIMS_GUIDE | PROCESS | AUTHORITY_MATRIX | GLOSSARY | OTHER
productLine: HEALTH
plan: BG-FS                    # omit for docs that apply to all plans
version: "2025.2"
effectiveDate: 2025-04-01
supersededOn: 2026-03-31       # omit if current
audience: CUSTOMER             # CUSTOMER | STAFF
---
# Family Shield Policy Wording

## Waiting periods
...
```
Rules: one file per document **version**; each `##` heading is one retrievable section with a meaningful name;
facts must match `plan_wording` seed rows exactly.
