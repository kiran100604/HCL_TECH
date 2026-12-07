# SecureShield demo script (about 5 minutes)

All data is synthetic. Business date: 25 Nov 2026. Scenario numbers refer to spec §3.11.

## Before you start

```powershell
docker compose down -v; docker compose up -d db      # fresh data: gives POL-HF-26-004581 and CL-26-0388
cd backend; ..\.venv\Scripts\python -m uvicorn app.main:app --port 8080
cd frontend; npm install; npm run dev                # second terminal; http://localhost:5173
```

Start the backend once while online: it downloads the local search model on first run.

## 1. Buy a policy (2 minutes) — scenarios 1, 4, 7, 8, 10, 11

1. Home → **Try the demo family** → See plans: ₹14,883, ₹19,239, ₹21,417, ₹27,951.
2. Family Shield breakdown → add Critical illness and Personal accident → total ₹23,296. Every factor is visible.
3. Register (OTP `123456`). PAN is shown masked.
4. Buy → **Fill with synthetic demo data** → tick a condition for the spouse (hypertension) → Accepted.
5. Pay with `fail@okbank`: no policy. Pay with `success@okbank` and **double-click**: one payment, one policy.
6. View policy: 26 Nov 2026 to 25 Nov 2027, free-look to 25 Dec 2026. Open Cancel to show the refund, then keep it.

## 2. AI that cannot make things up (1.5 minutes) — scenarios 13, 14, 16–19

Advisor (use the example buttons):
1. The family request: Family Shield first, Care Plus second, Premier above budget, Care Basic left out with a reason.
2. "Will Family Shield definitely pay all our claims?" → no promise.

Ask SecureShield:
3. Demo logins → **Neha** → Ask → choose "Plan: Family Shield" → waiting period: 24 months, version 2026.1.
4. Demo logins → **Priya** → same question: 36 months, version 2025.2 (the wording on Priya's policy).
5. "Does it cover treatment in Singapore?" → says it is not in the documents.
6. "Who can approve a claim above INR 1,00,000?" → staff-only document is never shown to a customer.

## 3. Claims with human authority (1 minute) — scenario 12

1. **Neha** → Raise a claim: estimate 125000, consumables 12500 → CL-26-0388, payable ₹1,12,500, with wording clauses.
2. **Use sample file** three times → Under review.
3. **Sunil** (officer) → All claims → CL-26-0388 → Approve → blocked, above authority.
4. **Rahul** (senior manager) → Approve.

## 4. Evidence (30 seconds)

**Admin** → dashboard: duplicate payments prevented, decisions blocked, AI requests with masked input, latency.

## Say this honestly if asked

- Backend is Python (FastAPI), not Java as the spec states.
- Payment gateway, OTP and KYC are simulated.
- Without an `AI_API_KEY` the screens are labelled "no AI model": the advisor reads the request with rules and Ask
  SecureShield quotes the matching document sections found by local embedding search. Adding a key to `.env` and
  restarting the backend switches to the model; premiums, ranking, access control and version choice stay in code.
- Retrieval settings were tuned on the 16-question set in `knowledge/eval.yaml`, so passing it is not evidence of
  accuracy on new questions. One case there was changed (cashless admission now asked with no plan selected).
- Not built: claims agents (stretch goal), underwriter work queue, renewal payment.
