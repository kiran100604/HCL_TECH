-- Demo personas (docs/SPEC.md §3.12). All synthetic. Password for every account: Demo@1234
INSERT INTO app_user (full_name, email, mobile, password_hash, role) VALUES
 ('Neha Kulkarni', 'neha.kulkarni@example.com',        '9000000001', crypt('Demo@1234', gen_salt('bf', 10)), 'CUSTOMER'),
 ('Priya Nair',    'priya.nair@example.com',           '9000000002', crypt('Demo@1234', gen_salt('bf', 10)), 'CUSTOMER'),
 ('Sunil Pawar',   'sunil.pawar@secureshield.example', '9000000003', crypt('Demo@1234', gen_salt('bf', 10)), 'CLAIMS_OFFICER'),
 ('Rahul Verma',   'rahul.verma@secureshield.example', '9000000004', crypt('Demo@1234', gen_salt('bf', 10)), 'SENIOR_CLAIMS_MANAGER'),
 ('Meena Iyer',    'meena.iyer@secureshield.example',  '9000000005', crypt('Demo@1234', gen_salt('bf', 10)), 'UNDERWRITER'),
 ('Asha Admin',    'admin@secureshield.example',       '9000000006', crypt('Demo@1234', gen_salt('bf', 10)), 'ADMIN');

-- Seed profiles have no encrypted PAN (nothing real to store); registration always encrypts.
INSERT INTO customer_profile (user_id, dob, pan_hash, pan_masked, pin_code, city, kyc_status, mobile_verified, consent_at) VALUES
 ((SELECT id FROM app_user WHERE email = 'neha.kulkarni@example.com'), '1991-03-14', 'seed-neha-kulkarni', 'ABCDE****F', '411013', 'Pune', 'VERIFIED', TRUE, now()),
 ((SELECT id FROM app_user WHERE email = 'priya.nair@example.com'),    '1990-06-02', 'seed-priya-nair',    'PQRSX****K', '411045', 'Pune', 'VERIFIED', TRUE, now());

-- Neha: Care Plus, customer since 14 Jan 2025, current term to 13 Jan 2027 (renewal in 49 days on 25 Nov 2026).
INSERT INTO policy (policy_no, plan_id, customer_id, sum_insured, policy_type, start_date, end_date, continuous_since,
                    premium_paid, free_look_end, wording_version, nominee_name, nominee_relationship, nominee_share_pct)
VALUES ('POL-HF-25-001207', (SELECT id FROM plan WHERE code = 'OI-CP'),
        (SELECT id FROM app_user WHERE email = 'neha.kulkarni@example.com'), 1000000, 'INDIVIDUAL',
        '2026-01-14', '2027-01-13', '2025-01-14', 11077, '2026-02-12', '2025.1', 'Aditya Kulkarni', 'Spouse', 100);
INSERT INTO policy_member (policy_id, name, dob, relationship)
VALUES ((SELECT id FROM policy WHERE policy_no = 'POL-HF-25-001207'), 'Neha Kulkarni', '1991-03-14', 'SELF');

-- Priya: Family Shield from 22 Oct 2025, so wording 2025.2 (36 months).
-- ASSUMPTION: a 3-year term, so it is still in force on 25 Nov 2026 (day 399 of 1,095).
INSERT INTO policy (policy_no, plan_id, customer_id, sum_insured, policy_type, start_date, end_date, continuous_since,
                    premium_paid, free_look_end, wording_version)
VALUES ('POL-HF-25-003108', (SELECT id FROM plan WHERE code = 'BG-FS'),
        (SELECT id FROM app_user WHERE email = 'priya.nair@example.com'), 1000000, 'INDIVIDUAL',
        '2025-10-22', '2028-10-21', '2025-10-22', 11210, '2025-11-20', '2025.2');
INSERT INTO policy_member (policy_id, name, dob, relationship, has_condition, condition, since_year)
VALUES ((SELECT id FROM policy WHERE policy_no = 'POL-HF-25-003108'), 'Priya Nair', '1990-06-02', 'SELF', TRUE, 'OTHER', 2023);

-- CL-26-0389: Priya's knee, inside the waiting period. (CL-26-0388 is raised live in the demo.)
INSERT INTO claim (claim_no, policy_id, member_id, hospital, hospital_city, admission_date, mode, estimate, condition,
                   is_pre_existing, status, routed_to, payable_amount, eligibility)
VALUES ('CL-26-0389', (SELECT id FROM policy WHERE policy_no = 'POL-HF-25-003108'),
        (SELECT m.id FROM policy_member m JOIN policy p ON p.id = m.policy_id WHERE p.policy_no = 'POL-HF-25-003108'),
        'Lotus Orthopaedic Hospital', 'Pune', '2026-11-25', 'CASHLESS', 180000, 'OTHER', TRUE, 'UNDER_REVIEW',
        'SENIOR_CLAIMS_MANAGER', 0,
        '{"eligible": false, "payableAmount": 0, "reasons": [{"code": "PED_WAIT", "message": "This condition was declared at purchase and has a 36-month waiting period: admission was on day 399 of 1,095.", "section": "Waiting periods", "version": "2025.2"}]}');
INSERT INTO claim_document (claim_id, type, status)
SELECT c.id, v.t, v.s FROM claim c, (VALUES ('ID_CARD','RECEIVED'), ('DOCTOR_ADVICE','RECEIVED'),
       ('COST_ESTIMATE','RECEIVED'), ('DISCHARGE_SUMMARY','DUE_AFTER_DISCHARGE')) v(t, s) WHERE c.claim_no = 'CL-26-0389';
INSERT INTO claim_event (claim_id, at, status, label)
SELECT c.id, v.at::timestamptz, v.s, v.l FROM claim c, (VALUES
  ('2026-11-25 09:10', 'INTIMATED', 'Claim intimated'),
  ('2026-11-25 10:05', 'DOCUMENTS_COMPLETE', 'Documents complete'),
  ('2026-11-25 10:06', 'ELIGIBILITY_CHECK', 'Eligibility checked; waiting for a senior claims manager to decide')
) v(at, s, l) WHERE c.claim_no = 'CL-26-0389';
