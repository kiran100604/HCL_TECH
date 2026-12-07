# Safety and guardrail notes

## Where each rule is enforced

| Rule | Enforced in |
|---|---|
| Premiums come from code, never the model | `backend/app/rating/engine.py`; `backend/app/ai/advisor.py` takes every premium from it |
| The model only extracts the need; filtering and ranking are code | `backend/app/ai/advisor.py` |
| No promise that a claim will be paid | `GUARANTEE_RE` in `ai/advisor.py`, `CLAIM_OUTCOME_RE` in `ai/knowledge.py` (pattern checks, so unusual phrasings can slip past) |
| Staff-only documents are hidden from customers | SQL audience filter in `ai/knowledge.py` (`retrieve`) |
| Wording version in force at the policy start date | `resolve_scope` and `retrieve` in `ai/knowledge.py` |
| Sources can't be invented | Sources are built from retrieved rows; unknown cited ids are dropped |
| Not found instead of guessing | Similarity thresholds, plus a check for named places and a list of specific topics (a list, so not exhaustive) |
| PII masked before logging or calling a model | `common/masker.py` (PAN, mobile, email, UPI, card), used by `ai/gateway.py` and `ai/log.py` |
| Claim authority limits; a person decides | `claim/router.py` (`decide`); blocked attempts are audited |
| Uploaded claim files are downloadable by claim staff only, and audited | `claim/router.py` (`download`) |
| Underwriting rules | `underwriting/engine.py` |
| One payment and one policy per proposal | `payment/router.py` plus database unique constraints |
| Customers see only their own records | Owner filter in each query; another customer's record returns "not found" |

## When the model fails

- Calls have a timeout (`AI_TIMEOUT_SECONDS`, default 8). Output is validated against a JSON schema and retried once, so the worst case is about two timeouts.
- After that the advisor uses the rule parser and Ask SecureShield quotes the retrieved sections.
- With `AI_ENABLED=false` both show a friendly fallback and the buying journey still works.

## Prompt injection

- Retrieved text is passed to the model as numbered evidence, with the instruction to treat it as data.
- Chunks matching instruction-like patterns are removed before answering (`INJECTION_RE` in `ai/ingest.py`). `knowledge/zz-injection-test.md` is a planted test.
- Access control, premiums and decisions don't depend on the prompt, so injected text cannot change them.
- Limit: the pattern filter only catches known phrasings.

## Known limitations

- The pre-existing-condition check relies on the condition the customer selects on the claim.
- Payment does not require KYC status "Verified".
- Referred proposals have no underwriter queue.
- Payment gateway, OTP and KYC are simulated.
