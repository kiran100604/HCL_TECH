-- SecureShield schema (PostgreSQL 16 + pgvector).
-- Runs automatically on a fresh volume from /docker-entrypoint-initdb.d, before 02_reference.sql and 03_seed.sql.
-- Money: NUMERIC(12,2). Factors: NUMERIC(5,3). Never floating point.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------- identity
CREATE TABLE app_user (
    id              BIGSERIAL PRIMARY KEY,
    full_name       TEXT        NOT NULL,
    email           TEXT        NOT NULL UNIQUE,            -- stored lower-case
    mobile          TEXT        NOT NULL UNIQUE,            -- 10 digits
    password_hash   TEXT        NOT NULL,                   -- bcrypt
    role            TEXT        NOT NULL CHECK (role IN ('CUSTOMER','CLAIMS_OFFICER','SENIOR_CLAIMS_MANAGER','UNDERWRITER','ADMIN')),
    status          TEXT        NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','LOCKED')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE customer_profile (
    user_id         BIGINT      PRIMARY KEY REFERENCES app_user(id),
    dob             DATE        NOT NULL,
    pan_encrypted   TEXT,                                   -- AES-256-GCM, base64(nonce||ciphertext). NULL only for seed users.
    pan_hash        TEXT        NOT NULL UNIQUE,            -- HMAC-SHA256 of the upper-case PAN (duplicate check)
    pan_masked      TEXT        NOT NULL,                   -- ABCDE****F
    pin_code        TEXT        NOT NULL,
    city            TEXT,
    kyc_status      TEXT        NOT NULL DEFAULT 'PENDING' CHECK (kyc_status IN ('PENDING','VERIFIED')),
    mobile_verified BOOLEAN     NOT NULL DEFAULT FALSE,
    consent_at      TIMESTAMPTZ NOT NULL,
    renewal_reminders BOOLEAN   NOT NULL DEFAULT FALSE
);

-- ---------------------------------------------------------------- catalogue and rating
CREATE TABLE insurer (
    id      SERIAL PRIMARY KEY,
    code    TEXT NOT NULL UNIQUE,
    name    TEXT NOT NULL
);

CREATE TABLE plan (
    id                  SERIAL PRIMARY KEY,
    code                TEXT          NOT NULL UNIQUE,     -- OI-CB, OI-CP, BG-FS, HL-PH
    short_code          TEXT          NOT NULL,            -- CB, CP, FS, PH (used in quote refs)
    name                TEXT          NOT NULL,
    insurer_id          INT           NOT NULL REFERENCES insurer(id),
    product_line        TEXT          NOT NULL DEFAULT 'HEALTH',
    room_rent_rule      TEXT          NOT NULL,
    copay_pct           NUMERIC(5,2)  NOT NULL,
    ped_waiting_months  INT           NOT NULL,
    restoration         TEXT          NOT NULL,            -- display text, e.g. 'Once a year'
    has_restoration     BOOLEAN       NOT NULL,
    maternity           TEXT          NOT NULL,            -- display text, e.g. 'Not covered'
    has_maternity       BOOLEAN       NOT NULL,
    cashless_hospitals  INT           NOT NULL,
    csr_pct             NUMERIC(5,2)  NOT NULL,            -- claim settlement ratio (past figure)
    popular             BOOLEAN       NOT NULL DEFAULT FALSE,
    status              TEXT          NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE rating_base (
    plan_id       INT           NOT NULL REFERENCES plan(id),
    sum_insured   BIGINT        NOT NULL,
    base_premium  NUMERIC(12,2) NOT NULL,
    PRIMARY KEY (plan_id, sum_insured)                     -- no row = not offered
);

CREATE TABLE rating_factor (
    id           SERIAL PRIMARY KEY,
    factor_type  TEXT         NOT NULL CHECK (factor_type IN ('FAMILY','AGE_BAND')),
    key          TEXT,                                     -- FAMILY: 1A | 2A | 2A1C | 2A2C
    min_age      INT,                                      -- AGE_BAND only (inclusive)
    max_age      INT,                                      -- AGE_BAND only (inclusive)
    value        NUMERIC(5,3) NOT NULL,
    version      INT          NOT NULL DEFAULT 1
);

CREATE TABLE rating_config (
    version              INT          PRIMARY KEY,
    online_discount_pct  NUMERIC(5,2) NOT NULL,
    tax_pct              NUMERIC(5,2) NOT NULL,
    active               BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE addon (
    code         TEXT          PRIMARY KEY,                -- CRITICAL_ILLNESS | PERSONAL_ACCIDENT | OUTPATIENT
    name         TEXT          NOT NULL,
    price        NUMERIC(12,2) NOT NULL,
    description  TEXT          NOT NULL
);

-- Structured rules behind each wording version. The eligibility engine reads these;
-- AI-B reads the text version of the same wording (knowledge/*.md). Both come from the same facts.
CREATE TABLE plan_wording (
    id                     SERIAL PRIMARY KEY,
    plan_id                INT    NOT NULL REFERENCES plan(id),
    version                TEXT   NOT NULL,
    effective_from         DATE   NOT NULL,
    superseded_on          DATE,                           -- last day in force; NULL = current
    initial_wait_days      INT    NOT NULL,
    ped_wait_months        INT    NOT NULL,
    non_payable_categories TEXT[] NOT NULL DEFAULT '{}',
    UNIQUE (plan_id, version)
);

-- ---------------------------------------------------------------- quote, proposal, payment
CREATE TABLE quote (
    id              BIGSERIAL PRIMARY KEY,
    quote_ref       TEXT          NOT NULL UNIQUE,          -- e.g. FS-10L-2026-1125
    customer_id     BIGINT        REFERENCES app_user(id), -- NULL = anonymous quick quote (attached on registration)
    plan_id         INT           NOT NULL REFERENCES plan(id),
    sum_insured     BIGINT        NOT NULL,
    members         JSONB         NOT NULL,                -- [{relationship, age}]
    pin_code        TEXT,
    family_type     TEXT          NOT NULL,
    eldest_age      INT           NOT NULL,
    base_premium    NUMERIC(12,2) NOT NULL,
    family_factor   NUMERIC(5,3)  NOT NULL,
    age_factor      NUMERIC(5,3)  NOT NULL,
    plan_premium    NUMERIC(12,2) NOT NULL,
    discount_pct    NUMERIC(5,2)  NOT NULL,
    discount        NUMERIC(12,2) NOT NULL,
    addons          JSONB         NOT NULL DEFAULT '[]',   -- [{code, name, price}]
    tax_pct         NUMERIC(5,2)  NOT NULL,
    taxes           NUMERIC(12,2) NOT NULL,
    total           NUMERIC(12,2) NOT NULL,
    monthly         NUMERIC(12,2) NOT NULL,
    created_on      DATE          NOT NULL,                -- business date
    valid_till      DATE          NOT NULL,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE proposal (
    id                    BIGSERIAL PRIMARY KEY,
    quote_id              BIGINT      NOT NULL UNIQUE REFERENCES quote(id),
    customer_id           BIGINT      NOT NULL REFERENCES app_user(id),
    status                TEXT        NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','ACCEPTED','REFERRED','DECLINED')),
    uw_reasons            JSONB       NOT NULL DEFAULT '[]', -- [{code, message}]
    next_step             TEXT,
    nominee_name          TEXT,
    nominee_relationship  TEXT,
    nominee_dob           DATE,
    nominee_share_pct     INT         NOT NULL DEFAULT 100,
    address_line1         TEXT,
    address_city          TEXT,
    address_pin           TEXT,
    declarations_at       TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Health data: sensitive. Never logged, never sent to the LLM.
CREATE TABLE proposal_member (
    id               BIGSERIAL PRIMARY KEY,
    proposal_id      BIGINT  NOT NULL REFERENCES proposal(id) ON DELETE CASCADE,
    name             TEXT    NOT NULL,
    dob              DATE    NOT NULL,
    relationship     TEXT    NOT NULL,
    has_condition    BOOLEAN NOT NULL DEFAULT FALSE,
    condition        TEXT,                                 -- Condition enum
    condition_other  TEXT,
    since_year       INT
);

CREATE TABLE payment (
    id               BIGSERIAL PRIMARY KEY,
    proposal_id      BIGINT        NOT NULL REFERENCES proposal(id),
    idempotency_key  TEXT          NOT NULL UNIQUE,
    method           TEXT          NOT NULL CHECK (method IN ('UPI','CARD','NETBANKING')),
    payer_ref_masked TEXT,                                 -- masked UPI id / card last 4
    amount           NUMERIC(12,2) NOT NULL,
    status           TEXT          NOT NULL CHECK (status IN ('PENDING','SUCCESS','FAILED')),
    gateway_ref      TEXT,
    failure_reason   TEXT,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now()
);
-- At most one successful payment per proposal, enforced by the database.
CREATE UNIQUE INDEX payment_one_success_per_proposal ON payment (proposal_id) WHERE status = 'SUCCESS';

-- ---------------------------------------------------------------- policy
CREATE SEQUENCE policy_no_seq START 4581;                  -- first new policy: POL-HF-26-004581 (spec scenario 11)

CREATE TABLE policy (
    id                BIGSERIAL PRIMARY KEY,
    policy_no         TEXT          NOT NULL UNIQUE,
    proposal_id       BIGINT        UNIQUE REFERENCES proposal(id), -- one policy per proposal; NULL only for migrated seed policies
    plan_id           INT           NOT NULL REFERENCES plan(id),
    customer_id       BIGINT        NOT NULL REFERENCES app_user(id),
    sum_insured       BIGINT        NOT NULL,
    policy_type       TEXT          NOT NULL DEFAULT 'FAMILY_FLOATER' CHECK (policy_type IN ('INDIVIDUAL','FAMILY_FLOATER')),
    start_date        DATE          NOT NULL,
    end_date          DATE          NOT NULL,
    continuous_since  DATE          NOT NULL,              -- first day of continuous cover (drives waiting periods)
    premium_paid      NUMERIC(12,2) NOT NULL,
    addons            JSONB         NOT NULL DEFAULT '[]',
    status            TEXT          NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CANCELLED','EXPIRED')),
    free_look_end     DATE          NOT NULL,
    wording_version   TEXT          NOT NULL,              -- wording in force on start_date; immutable (trigger below)
    nominee_name      TEXT,
    nominee_relationship TEXT,
    nominee_share_pct INT,
    cancelled_on      DATE,
    refund_amount     NUMERIC(12,2),
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE policy_member (
    id             BIGSERIAL PRIMARY KEY,
    policy_id      BIGINT  NOT NULL REFERENCES policy(id),
    name           TEXT    NOT NULL,
    dob            DATE    NOT NULL,
    relationship   TEXT    NOT NULL,
    has_condition  BOOLEAN NOT NULL DEFAULT FALSE,
    condition      TEXT,
    since_year     INT
);

-- An issued policy changes only in status (and cancellation fields); its terms and wording never change.
CREATE FUNCTION policy_terms_immutable() RETURNS trigger AS $$
BEGIN
    IF NEW.wording_version IS DISTINCT FROM OLD.wording_version
       OR NEW.policy_no    IS DISTINCT FROM OLD.policy_no
       OR NEW.plan_id      IS DISTINCT FROM OLD.plan_id
       OR NEW.start_date   IS DISTINCT FROM OLD.start_date
       OR NEW.end_date     IS DISTINCT FROM OLD.end_date
       OR NEW.premium_paid IS DISTINCT FROM OLD.premium_paid
       OR NEW.sum_insured  IS DISTINCT FROM OLD.sum_insured THEN
        RAISE EXCEPTION 'Issued policy terms are immutable (policy %)', OLD.policy_no;
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER policy_terms_immutable BEFORE UPDATE ON policy
    FOR EACH ROW EXECUTE FUNCTION policy_terms_immutable();

-- ---------------------------------------------------------------- claims
CREATE SEQUENCE claim_no_seq START 388;                    -- first live claim: CL-26-0388 (spec scenario 12); numbers in use are skipped

CREATE TABLE claim (
    id                  BIGSERIAL PRIMARY KEY,
    claim_no            TEXT          NOT NULL UNIQUE,
    policy_id           BIGINT        NOT NULL REFERENCES policy(id),
    member_id           BIGINT        NOT NULL REFERENCES policy_member(id),
    hospital            TEXT          NOT NULL,
    hospital_city       TEXT,
    admission_date      DATE          NOT NULL,
    mode                TEXT          NOT NULL CHECK (mode IN ('CASHLESS','REIMBURSEMENT')),
    estimate            NUMERIC(12,2) NOT NULL,
    non_payable_items   JSONB         NOT NULL DEFAULT '[]', -- [{category, amount}] e.g. CONSUMABLES 12500
    condition           TEXT,                                -- Condition enum, if the claim relates to one
    is_pre_existing     BOOLEAN       NOT NULL DEFAULT FALSE,-- set by code: condition was declared at purchase
    accident            BOOLEAN       NOT NULL DEFAULT FALSE,
    regional_median     NUMERIC(12,2),                       -- stretch: unusual-claim check
    status              TEXT          NOT NULL DEFAULT 'SUBMITTED'
                        CHECK (status IN ('SUBMITTED','DOCUMENTS_PENDING','UNDER_REVIEW','APPROVED','REJECTED','SETTLED')),
    eligibility         JSONB,                               -- {eligible, payableAmount, reasons[]}
    payable_amount      NUMERIC(12,2),
    routed_to           TEXT CHECK (routed_to IN ('CLAIMS_OFFICER','SENIOR_CLAIMS_MANAGER')),
    decision            TEXT CHECK (decision IN ('APPROVE','REJECT')),
    decision_note       TEXT,
    decided_by          BIGINT        REFERENCES app_user(id),
    decided_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE claim_document (
    id           BIGSERIAL PRIMARY KEY,
    claim_id     BIGINT      NOT NULL REFERENCES claim(id),
    type         TEXT        NOT NULL,                     -- ID_CARD | DOCTOR_ADVICE | COST_ESTIMATE | DISCHARGE_SUMMARY | BILLS
    status       TEXT        NOT NULL CHECK (status IN ('DUE','RECEIVED','DUE_AFTER_DISCHARGE')),
    file_path    TEXT,
    uploaded_at  TIMESTAMPTZ,
    UNIQUE (claim_id, type)
);

CREATE TABLE claim_event (
    id        BIGSERIAL PRIMARY KEY,
    claim_id  BIGINT      NOT NULL REFERENCES claim(id),
    at        TIMESTAMPTZ NOT NULL,
    status    TEXT        NOT NULL,                        -- INTIMATED | DOCUMENTS_COMPLETE | ELIGIBILITY_CHECK | DECISION
    label     TEXT        NOT NULL
);

-- ---------------------------------------------------------------- knowledge (AI-B)
CREATE TABLE knowledge_document (
    id              BIGSERIAL PRIMARY KEY,
    title           TEXT        NOT NULL,
    doc_type        TEXT        NOT NULL,
    product_line    TEXT        NOT NULL DEFAULT 'HEALTH',
    plan_code       TEXT,                                  -- NULL = applies to all plans
    version         TEXT        NOT NULL,
    effective_date  DATE        NOT NULL,
    superseded_on   DATE,
    audience        TEXT        NOT NULL CHECK (audience IN ('CUSTOMER','STAFF')),
    status          TEXT        NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INDEXING','FAILED','RETIRED')),
    source_file     TEXT        NOT NULL UNIQUE,
    checksum        TEXT        NOT NULL,
    indexed_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE document_chunk (
    id           BIGSERIAL PRIMARY KEY,
    document_id  BIGINT      NOT NULL REFERENCES knowledge_document(id) ON DELETE CASCADE,
    chunk_index  INT         NOT NULL,
    section      TEXT        NOT NULL,
    chunk_text   TEXT        NOT NULL,
    embedding    vector(384) NOT NULL,
    token_count  INT         NOT NULL
);
CREATE INDEX document_chunk_embedding_hnsw ON document_chunk USING hnsw (embedding vector_cosine_ops);

-- ---------------------------------------------------------------- AI log, audit, agents
CREATE TABLE ai_interaction (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT      REFERENCES app_user(id),
    module           TEXT        NOT NULL,                 -- ADVISOR | KNOWLEDGE | AGENT
    question_masked  TEXT        NOT NULL,
    response_json    JSONB,
    sources          JSONB       NOT NULL DEFAULT '[]',
    confidence       TEXT,
    top_score        NUMERIC(6,4),
    latency_ms       INT         NOT NULL,
    fallback         BOOLEAN     NOT NULL DEFAULT FALSE,
    outcome          TEXT,                                 -- ANSWERED | NOT_FOUND | CLARIFY | NO_GUARANTEE | FALLBACK | ...
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
    id         BIGSERIAL PRIMARY KEY,
    actor_id   BIGINT      REFERENCES app_user(id),
    action     TEXT        NOT NULL,
    entity     TEXT        NOT NULL,
    entity_id  TEXT,
    details    JSONB       NOT NULL DEFAULT '{}',
    at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE agent_action (
    id           BIGSERIAL PRIMARY KEY,
    run_id       TEXT        NOT NULL,
    action_ref   TEXT        NOT NULL,                     -- stable id of the logical action; status changes are new rows
    agent        TEXT        NOT NULL,
    tool         TEXT        NOT NULL,
    claim_id     BIGINT      REFERENCES claim(id),
    input        JSONB       NOT NULL DEFAULT '{}',
    output       JSONB       NOT NULL DEFAULT '{}',
    reason       TEXT,
    sources      JSONB       NOT NULL DEFAULT '[]',
    confidence   NUMERIC(4,2),
    status       TEXT        NOT NULL CHECK (status IN ('PROPOSED','APPROVED','REJECTED','EXECUTED','BLOCKED')),
    guardrail    TEXT,
    route_to     TEXT,
    approver_id  BIGINT      REFERENCES app_user(id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE app_setting (
    key    TEXT PRIMARY KEY,
    value  TEXT NOT NULL
);

-- Append-only: the audit trail cannot be edited (spec G6).
CREATE FUNCTION reject_modification() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log
    FOR EACH ROW EXECUTE FUNCTION reject_modification();
CREATE TRIGGER agent_action_append_only BEFORE UPDATE OR DELETE ON agent_action
    FOR EACH ROW EXECUTE FUNCTION reject_modification();

CREATE INDEX quote_customer_idx    ON quote (customer_id);
CREATE INDEX proposal_customer_idx ON proposal (customer_id);
CREATE INDEX policy_customer_idx   ON policy (customer_id);
CREATE INDEX claim_policy_idx      ON claim (policy_id);
CREATE INDEX ai_interaction_created_idx ON ai_interaction (created_at);
