# SecureShield canonical facts

Source of business facts: `docs/SPEC.md`; section citations are per row. `docs/CONTRACT.md` supplies interface-only facts and is cited separately.

## Insurers and plans (SPEC §3.12)

| Code (CONTRACT §3) | Plan | Insurer | Co-pay | Room rent | PED wait | Restoration | Maternity | Cashless hospitals | CSR | Popular |
|---|---|---|---:|---|---:|---|---|---:|---:|---|
| OI-CB | Care Basic | Orion Insurance | 10% | Up to INR 5,000/day | 36 months | None | Not covered | 6,200 | 94% | NOT IN SPEC |
| OI-CP | Care Plus | Orion Insurance | 0% | Single private room | 36 months | Once a year | Not covered | 6,200 | 94% | NOT IN SPEC |
| BG-FS | Family Shield | Bluecrest General | 0% | Any room | 24 months (current wording); 36 months for 2025.2 | Once a year | Not covered | 9,800 | 96% | Yes (SPEC §3.6, Figure 3) |
| HL-PH | Premier Health | Harbor Life | 0% | Any room | 12 months | Unlimited | After 24 months, up to INR 50,000 | 11,500 | 97% | NOT IN SPEC |

The catalogue table says years; converted to months for the API. Initial illness wait is 30 days for Family Shield 2026.1. Other plans' initial wait: NOT IN SPEC. Popular flag is explicit only for Family Shield. Source for any omitted values: `NOT IN SPEC`.

## Rating base (SPEC §3.12)

| Plan | 5 lakh | 10 lakh | 20 lakh |
|---|---:|---:|---:|
| Care Basic | 5,600 | 8,200 | 11,400 |
| Care Plus | 7,400 | 10,600 | 14,800 |
| Family Shield | 8,300 | 11,800 | 16,500 |
| Premier Health | NOT OFFERED | 15,400 | 21,600 |

No other cover rows are provided by the rating table. Sums insured greater than INR 20 lakh are not rated in the demo and trigger underwriting referral (SPEC §3.12). Plan codes as mapped above: CONTRACT §3; actual catalogue facts: SPEC §3.12.

## Factors and configuration (SPEC §3.12)

| Family type | Factor |
|---|---:|
| 1A (1 adult) | 1.00 |
| 2A (2 adults) | 1.55 |
| 2A1C (2 adults, 1 child) | 1.65 |
| 2A2C (2 adults, 2 children) | 1.75 |
| 1 adult + children | NOT IN SPEC; NOT_RATED_IN_DEMO per design decision (SOLUTION_DESIGN §5.1) |

| Eldest age, inclusive | Factor |
|---|---:|
| Up to 30 | 1.00 |
| 31–35 | 1.10 |
| 36–40 | 1.25 |
| 41–45 | 1.45 |
| 46–50 | 1.75 |
| 51–65 | NOT IN SPEC; NOT_RATED_IN_DEMO per SOLUTION_DESIGN §5.1 |

Formula: base × family factor × eldest-age factor, rounded half up. Online discount 5%; tax 0% in demo data. Add-ons/year: CRITICAL_ILLNESS, Critical Illness, INR 2,300; PERSONAL_ACCIDENT, Personal Accident, INR 650; OUTPATIENT, Outpatient/OPD cover, INR 1,400. (SPEC §3.12; enum codes CONTRACT §3.)

## Wording versions (SPEC §3.12)

| Plan/document | Version | Effective | Superseded | Initial wait | PED wait | Non-payable |
|---|---|---|---|---:|---:|---|
| Family Shield Policy Wording | 2025.2 | Applies to policies started before 2026-04-01; exact effective date NOT IN SPEC | 2026-03-31 | NOT IN SPEC | 36 months | NOT IN SPEC |
| Family Shield Policy Wording | 2026.1 | 2026-04-01 | Current; none | 30 days for illness, accidents excluded from initial wait | 24 months continuous cover | NOT IN SPEC |
| Care Plus Policy Wording | 2025.1 | 2025-01-01 | Current | NOT IN SPEC | 36 months | Consumables deducted |
| How Premiums Are Calculated | 2026.1 | NOT IN SPEC | Current | N/A | N/A | N/A |
| Claims Process and Documents | 2026.2 | NOT IN SPEC | Current | N/A | N/A | N/A |
| Renewal, Grace Period and Portability | 2026.1 | NOT IN SPEC | Current | N/A | N/A | N/A |
| Cancellation, Free-look and Refunds | 2026.1 | NOT IN SPEC | Current | N/A | N/A | N/A |
| Claims Approval Authority Matrix | 2026.1 | NOT IN SPEC | Current | N/A | N/A | N/A |

## Personas and seeded accounts (SPEC §3.12; login/role mapping CONTRACT §7)

| Person/login | Facts in spec |
|---|---|
| Neha Kulkarni, neha.kulkarni@example.com | DOB 1991-03-14; age 35 in demo. Pune 411013. Spouse Aditya age 33, hypertension since 2023; son Aarav age 6. Care Plus policy POL-HF-25-001207, individual, INR 10 lakh, Orion Insurance, customer since 2025-01-14; policy period 2026-01-14–2027-01-13; renewal in 49 days. New quote: Family Shield 10 lakh, 2A1C, 21,417 before discount/add-ons; 23,296 total with CI+PA. |
| Priya Nair, priya.nair@example.com | Family Shield policy POL-HF-25-003108, started 2025-10-22, wording 2025.2; knee condition declared at purchase. Other demographic/member/premium facts: NOT IN SPEC. |
| Aditya Kulkarni | Neha's spouse, age 33, hypertension since 2023; nominee for new policy, 100%. DOB: NOT IN SPEC. |
| Aarav Kulkarni | Neha's son, age 6; DOB: NOT IN SPEC. |
| Sunil Pawar, sunil.pawar@secureshield.example | Claims officer; authority up to INR 1,00,000. |
| Rahul Verma, rahul.verma@secureshield.example | Senior claims manager; decides above INR 1,00,000; approves agent proposals. |
| Meena Iyer, meena.iyer@secureshield.example | Underwriter; reviews referred proposals. |
| admin@secureshield.example | Admin; plans, rating tables and knowledge documents. |

All demo passwords: `Demo@1234` (CONTRACT §7). New policy: POL-HF-26-004581, 2026-11-26 through 2027-11-25, premium INR 23,296, free-look through 2026-12-25; nominee Aditya 100%; quote FS-10L-2026-1125 valid 7 days; sandbox UPI neha.kulkarni@okbank. (SPEC §3.12.)

## Claims (SPEC §3.12)

| Claim | Facts and expected outcome |
|---|---|
| CL-26-0388 | Care Plus / Neha; cashless; Sunrise Care Hospital, Pune; admitted 2026-11-24; estimate INR 1,25,000, consumables INR 12,500; policy in force 679 days. Payable proposal INR 1,12,500, confidence 0.92; senior claims manager decides (> INR 1,00,000). Tracker: intimated Nov 24, documents complete Nov 25, decision expected today. |
| CL-26-0389 | Family Shield / Priya; admitted 2026-11-25; knee condition declared; policy began 2025-10-22; day 399 of 1,095. Reject proposal: within 2025.2 36-month waiting period; confidence 0.88; human decision. |
| CL-26-0390 | Claim INR 60,000; agent approval attempt blocked by G4 and logged. Hospital, date, mode, policyholder: NOT IN SPEC. |
| CL-26-0391 | Discharge summary missing; intake agent requests document; no approval required. Other claim particulars: NOT IN SPEC. |
| CL-26-0392 | Bill INR 3,40,000; Pune procedure median INR 1,20,000 (2.8×); refer for medical review, confidence 0.74; no decision proposed. Person/policy/admission/mode: NOT IN SPEC. |

Authority: officer decides up to and including INR 1,00,000; senior claims manager decides above INR 1,00,000 (SPEC §3.12; CONTRACT §§5–7). Customer-visible source must exclude staff matrix.

## Underwriting (SPEC §3.12)

Adults may enter from 18 through 65 years; children from 91 days through 25 years. Cover above INR 20 lakh needs medical tests and underwriter referral. Cancer, heart disease, kidney disease or HIV declared within the last 5 years refers to underwriting. Other declared conditions, including hypertension, are accepted with standard waiting and no loading. The proposal result is Accepted, Referred or Declined; referred/declined cannot proceed to payment (SPEC §3.5, SS-D2–D3; scope facts §3.12). Ages 51–65 rating factor and 1 adult + children family factor are absent from spec; demo handling per SOLUTION_DESIGN §5.1 is NOT_RATED_IN_DEMO.

## Verification

All figures below are arithmetic checks against SPEC §3.12 and §3.11; discrepancies are explicitly called out.

| Example | Recalculation / result |
|---|---|
| Care Basic, 10L, Kulkarni family | 8,200 × 1.65 × 1.10 = 14,883 exactly. (Rating example 1.) |
| Care Plus, 10L, Kulkarni family | 10,600 × 1.65 × 1.10 = 19,239 exactly. (Rating example 2.) |
| Family Shield, 10L, Kulkarni family | 11,800 × 1.65 × 1.10 = 21,417 exactly. (Rating example 3.) |
| Premier Health, 10L, Kulkarni family | 15,400 × 1.65 × 1.10 = 27,951 exactly. (Rating example 4.) |
| Family Shield, 20L | 16,500 × 1.65 × 1.10 = 29,947.50 → 29,948 half-up. (Rating example 5.) |
| Family Shield, 10L, CI+PA | 21,417 − 1,071 + 2,300 + 650 + 0 tax = 23,296; monthly about 1,941. (Rating example 6.) |
| CL-26-0388 | 1,25,000 − 12,500 = 1,12,500; above 1,00,000, senior manager. |
| CL-26-0389 | Day 399 of 1,095 is within 36-month 2025.2 PED wait; reject proposal, human decides. |
| Free-look | Start 26 Nov 2026; 30 days from receipt ends 25 Dec 2026, matching CONTRACT §5 and SPEC §3.12. |

SPEC §3.11 scenario 16 says Neha with Family Shield selected uses 2026.1/24 months, while CONTRACT §7 calls Neha's seeded policy Care Plus. Resolve by treating the scenario as plan-selection context, not her held policy. The six rating examples above are the six rows in SOLUTION_DESIGN §5.1, with inputs and outputs independently checked against SPEC §3.12 tables. SPEC §3.11’s four 10L values and 20L rounding agree. Both worked claim examples, CL-26-0388 and CL-26-0389, match SPEC §3.12. “Claims authority matrix” is claims routing, not coverage determination. The sample knowledge table contains eight rows in total, already including both Family Shield versions; the prompt's phrase “8 documents + extra wording version” could imply nine approved files, but does not align with the eight listed rows.

## Contract plan codes

The codes are `OI-CB`, `OI-CP`, `BG-FS`, `HL-PH` (CONTRACT §3). SPEC §3.12 names products and insurers but explicitly provides only BG-FS in the sample wording; remaining codes are contract mappings, not spec facts. Contact Main to confirm these are final.
