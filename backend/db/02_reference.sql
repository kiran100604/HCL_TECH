-- SecureShield reference data: catalogue, rating tables, add-ons, wording rules.
-- Source: docs/SPEC.md §3.12 (all invented data). Personas, policies and claims live in 03_seed.sql (Agent C).
-- Values marked ASSUMPTION are not in the spec; see docs/DECISIONS.md.

INSERT INTO insurer (code, name) VALUES
    ('OI', 'Orion Insurance'),
    ('BG', 'Bluecrest General'),
    ('HL', 'Harbor Life');

INSERT INTO plan (code, short_code, name, insurer_id, room_rent_rule, copay_pct, ped_waiting_months,
                  restoration, has_restoration, maternity, has_maternity, cashless_hospitals, csr_pct, popular) VALUES
    ('OI-CB', 'CB', 'Care Basic',     (SELECT id FROM insurer WHERE code='OI'), 'Up to INR 5,000 a day', 10, 36, 'None',        FALSE, 'Not covered',                     FALSE,  6200, 94, FALSE),
    ('OI-CP', 'CP', 'Care Plus',      (SELECT id FROM insurer WHERE code='OI'), 'Single private room',    0, 36, 'Once a year', TRUE,  'Not covered',                     FALSE,  6200, 94, FALSE),
    ('BG-FS', 'FS', 'Family Shield',  (SELECT id FROM insurer WHERE code='BG'), 'Any room',               0, 24, 'Once a year', TRUE,  'Not covered',                     FALSE,  9800, 96, TRUE),
    ('HL-PH', 'PH', 'Premier Health', (SELECT id FROM insurer WHERE code='HL'), 'Any room',               0, 12, 'Unlimited',   TRUE,  'After 2 years, up to INR 50,000', TRUE,  11500, 97, FALSE);

-- Base premiums. Premier Health at 5 lakh has no row = not offered.
INSERT INTO rating_base (plan_id, sum_insured, base_premium)
SELECT p.id, v.si, v.base FROM plan p JOIN (VALUES
    ('OI-CB',  500000,  5600), ('OI-CB', 1000000,  8200), ('OI-CB', 2000000, 11400),
    ('OI-CP',  500000,  7400), ('OI-CP', 1000000, 10600), ('OI-CP', 2000000, 14800),
    ('BG-FS',  500000,  8300), ('BG-FS', 1000000, 11800), ('BG-FS', 2000000, 16500),
                               ('HL-PH', 1000000, 15400), ('HL-PH', 2000000, 21600)
) AS v(code, si, base) ON v.code = p.code;

INSERT INTO rating_factor (factor_type, key, min_age, max_age, value, version) VALUES
    ('FAMILY',   '1A',   NULL, NULL, 1.00, 1),
    ('FAMILY',   '2A',   NULL, NULL, 1.55, 1),
    ('FAMILY',   '2A1C', NULL, NULL, 1.65, 1),
    ('FAMILY',   '2A2C', NULL, NULL, 1.75, 1),
    ('AGE_BAND', NULL,      0,   30, 1.00, 1),
    ('AGE_BAND', NULL,     31,   35, 1.10, 1),
    ('AGE_BAND', NULL,     36,   40, 1.25, 1),
    ('AGE_BAND', NULL,     41,   45, 1.45, 1),
    ('AGE_BAND', NULL,     46,   50, 1.75, 1);

INSERT INTO rating_config (version, online_discount_pct, tax_pct, active) VALUES (1, 5, 0, TRUE);

INSERT INTO addon (code, name, price, description) VALUES
    ('CRITICAL_ILLNESS',  'Critical illness cover',  2300, 'Pays a lump sum if a listed critical illness is diagnosed.'),
    ('PERSONAL_ACCIDENT', 'Personal accident cover',  650, 'Pays a lump sum for accidental death or disability.'),
    ('OUTPATIENT',        'Outpatient (OPD) cover',  1400, 'Covers doctor visits and tests that do not need a hospital stay.');

-- Wording rules (structured). Text versions: knowledge/*.md.
INSERT INTO plan_wording (plan_id, version, effective_from, superseded_on, initial_wait_days, ped_wait_months, non_payable_categories)
SELECT p.id, v.version, v.eff::date, v.sup::date, v.init_days, v.ped, v.np::text[] FROM plan p JOIN (VALUES
    -- Family Shield 2025.2: policies started before 1 Apr 2026. effective_from 2025-07-01 is an ASSUMPTION.
    ('BG-FS', '2025.2', '2025-07-01', '2026-03-31', 30, 36, '{CONSUMABLES}'),
    ('BG-FS', '2026.1', '2026-04-01', NULL,         30, 24, '{CONSUMABLES}'),
    ('OI-CP', '2025.1', '2025-01-01', NULL,         30, 36, '{CONSUMABLES}'),
    -- Care Basic and Premier Health wordings are not described in the spec: ASSUMPTION, derived from the plan table.
    ('OI-CB', '2025.1', '2025-01-01', NULL,         30, 36, '{CONSUMABLES}'),
    ('HL-PH', '2025.1', '2025-01-01', NULL,         30, 12, '{CONSUMABLES}')
) AS v(code, version, eff, sup, init_days, ped, np) ON v.code = p.code;

INSERT INTO app_setting (key, value) VALUES ('agents.paused', 'false');
