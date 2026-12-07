# Facts-layer decisions

| Requirement | Decision | Why | How we prove it |
|---|---|---|---|
| SPEC §1.3 requires Java; shared contract selects Python/FastAPI | Follow CONTRACT v1 and implement the content layer for the Python team. This is a team decision, not a claim that Java requirement is met. Risk: submission may fail the hackathon's fixed Java rule. | CONTRACT is the team's current integration source; switching stack is outside Agent C's ownership. | CONTRACT v1 records the decision; repository/runtime can be inspected. Team must disclose the deviation. |
| Age rating ends at 50 while entry age allows 65 | Ages 51–65 return NOT_RATED_IN_DEMO. | No age factors are supplied; inventing a price is unsafe. | Boundary cases against the published factor table. |
| No family factor for 1 adult + children | Return NOT_RATED_IN_DEMO. | No matching factor in SPEC §3.12. | Quote classification check. |
| Covers above 20 lakh | Underwriting referral; rating is not provided. | SPEC §3.12 explicitly says >20L not rated and only triggers referral. | Proposal outcome and pricing status. |
| Embeddings | Use local MiniLM (`all-MiniLM-L6-v2`) per CONTRACT §2. | Local model meets the stack choice and keeps embedding behavior available without a hosted embedding service. | Configuration and seeded retrieval run. |
| Retrieval thresholds | Calibrate against `knowledge/eval.yaml`; do not invent numeric thresholds in this facts sheet. | Similarity scores depend on the embedding/retrieval setup. | Save per-question evaluation results and chosen config in implementation evidence. |
| Plan code mapping | Use CONTRACT §3 codes; mark non-BG-FS codes as contract mappings, since spec does not give them. | Shared API requires stable codes. | Cross-check plan catalogue against CONTRACT and request confirmation from Main. |

## Assumptions added at Phase 1 merge (not in SPEC)

| Assumption | Why | Where it must match |
|---|---|---|
| Effective date of Family Shield 2025.2 is 1 Jul 2025 | The spec gives only its end date; Priya's 22 Oct 2025 policy must fall inside it | `plan_wording`, knowledge front matter |
| Effective date of the general documents is 1 Jan 2026 | Not given; ingestion needs a real date | knowledge front matter |
| Every plan wording has a 30-day initial illness wait (accidents excluded) and treats consumables as non-payable | The spec states these for Family Shield 2026.1 and Care Plus respectively; the eligibility engine needs a value for every wording | `backend/db/02_reference.sql`, knowledge text |
| General (non-plan) documents are retrieved by today's date; plan wordings by the policy start date | A 2025 policy must still see today's claim, renewal and refund procedures | Retrieval filter (Phase 2) |

