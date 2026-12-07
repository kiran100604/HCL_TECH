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
