<!-- Converted from AI_Commerce_Hackathon_Use_Cases_Edition2.docx. The .docx is the original. -->


| HCLTECH AI Commerce Hackathon Problem statements for participants and evaluators Choose one of two use cases. Build it end to end in one day. Use AI to build it, and in it. |
|---|


| USE CASE 1 ProcureHub B2B Procurement Portal Company registration, contract pricing, requisitions with budget checks and approvals, purchase orders, goods receipt and invoice matching, with an AI buying assistant and a policy knowledge assistant. Roles: Buyer, Approver, Finance  \|  10 mock screens |  | USE CASE 2 SecureShield Insurance Marketplace Registration with KYC, plan comparison, a transparent premium, proposal and underwriting, payment, policy issue and claim tracking, with an AI plan advisor and a policy knowledge assistant. Roles: Customer, Claims staff  \|  10 mock screens |
|---|---|---|


# Document guide

This document gives participants everything they need to start: the rules, the two problem statements, detailed requirements, mock screens and a checklist for the demo. Read section 1 first, then the use case your team chooses.


| Teams pick any one use case You do not need to build both. Each team chooses either Use Case 1 or Use Case 2. |
|---|


| Section | What you will find |
|---|---|
| 1. About the hackathon | Purpose, how to choose a use case, format and recommended stack, the AI modules (AI-A, AI-B, AI-C), priority legend, ground rules and what to submit for evaluation |
| 2. Use Case 1: ProcureHub B2B Procurement Portal | Problem statement, roles, journey, requirements (module A to J), 10 mock screens, data model, API surface, AI modules with response contracts, non-functional requirements, acceptance scenarios, test data and sample knowledge base |
| 3. Use Case 2: SecureShield Insurance Marketplace | Problem statement, roles, journey, requirements (module A to J), 10 mock screens, data model, API surface, AI modules with response contracts, non-functional requirements, acceptance scenarios, test data and sample knowledge base |
| Appendix A | Submission checklist (tick-box version of section 1.7) |
| Appendix B | About the mock screenshots |
| Appendix C | Glossary |


## Quick comparison of effort

Both use cases are sized for one day when teams focus on the MUST items first. The MUST items include the two core AI modules (AI-A and AI-B); the AI-C agent module is made of COULD items. Rough counts of requirements per priority:


|  | MUST | SHOULD | COULD | Mock screens |
|---|---|---|---|---|
| Use Case 1: ProcureHub | 28 | 19 | 19 | 10 |
| Use Case 2: SecureShield | 29 | 16 | 17 | 10 |


# 1. About the hackathon


## 1.1 Purpose

The AI Commerce Hackathon is a one-day build challenge. Each team turns a business problem statement into a working, demo-ready web application using sound engineering practices and AI. The event shows how well early-career engineers can translate requirements into a design, build complete user journeys, use AI tools responsibly to speed up delivery, build AI features that are grounded, explainable and safe, and explain what they built.

Both problem statements are commerce flows: identity, catalogue, cart or quote, checkout and orders. These are the building blocks of most digital-commerce engagements. One sits in business-to-business trade (a procurement portal) and the other in a regulated financial service (an insurance marketplace). In both, AI is part of the product: a smart assistant, a knowledge assistant that answers only from approved documents, and, as a stretch goal, operations agents that act under human control.


## 1.2 Choose one use case


| Each team picks exactly one use case Teams choose either Use Case 1 (ProcureHub B2B Procurement Portal) or Use Case 2 (SecureShield Insurance Marketplace). Both are sized for a one-day build, so neither is favored. Choose based on what your team enjoys building, not on perceived difficulty. |
|---|


|  | Use Case 1: ProcureHub B2B Procurement Portal | Use Case 2: SecureShield Insurance Marketplace |
|---|---|---|
| Domain | Business-to-business procurement of office, IT and facilities supplies | Health insurance marketplace (motor insurance as a stretch extension) |
| Primary users | Buyer, Approver and Finance (Procurement manager and Admin as stretch) | Customer and Policyholder (Claims officer and Underwriter as stretch) |
| Core journey | Register the company, sign in, browse contract catalogue, raise a requisition, approve, purchase order, goods receipt, invoice match | Register and complete KYC, compare plans, get a premium, declare health, pay, receive a policy, track a claim |
| What makes it distinctive | Company accounts, contract and volume pricing, budget checks, approval rules, three-way match | Rating engine, age and family rules, underwriting checks, versioned policy wording, claim workflow |
| AI-A: smart assistant | Buying assistant: a plain-language buying need to contract-catalogue recommendations with prices and a budget check | Plan advisor: a family's needs and budget to a ranked list of plans, with premiums taken from the rating engine |
| AI-B: knowledge assistant (RAG) | Procurement policy and approval matrix, trade terms, delivery, returns and warranty, invoicing and payment terms | Policy wordings (versioned), how premiums are calculated, claims process, renewal, cancellation and free-look rules |
| AI-C: operations agents (stretch) | Approval, reorder, invoice and delivery agents for the procurement team | Claims intake, eligibility, renewal and service agents for the claims and policy team |
| Suits teams who enjoy | Workflows, rules and approvals, multi-tenant data modeling, reconciliation logic | Forms and validation, calculation engines, rules and versioning, regulated-domain safety |


## 1.3 Format at a glance


| Item | Detail |
|---|---|
| Technology | The backend must be written in Java. A recommended stack is given below; other Java stacks and other frontend or database choices are welcome. AI orchestration (prompting, retrieval and agent logic) is part of the Java backend. |
| AI expectation | Use AI tools to help build the solution and deliver two core AI modules in the application: AI-A (smart assistant) and AI-B (knowledge assistant using RAG). AI-C (operations agents) is a stretch goal with bonus points. See section 1.4. |
| Data | Synthetic data only. No real customer, supplier, policyholder, employee or payment data anywhere in the project. Payments are always sandbox or mocked. |
| Deliverables | The submission package in section 1.7, plus a 5-minute live demo. |


### Recommended technology stack

Teams are encouraged to follow this stack. It is the quickest way to start: Spring AI provides ready-made vector store and retrieval building blocks, and PostgreSQL with pgvector keeps relational data and embeddings in one database. Other Java stacks are equally acceptable; the one fixed rule is that the backend is Java.


| Layer | Recommended |
|---|---|
| Frontend | React 19 + Vite |
| Backend (Java required) | Java + Spring Boot 3 + Spring AI |
| Database and vector store | PostgreSQL + pgvector |
| AI models | Any approved model, hosted or local |


## 1.4 Using AI: in the build and in the product


### AI to build faster

- Use AI coding assistants for scaffolding, boilerplate, test generation, refactoring and documentation.
- Keep a short AI usage log: which tool, what you asked it for, and what you accepted, changed or rejected.
- Every team member must be able to explain any code the team submits, whether AI wrote it or not.

### AI inside the application: three modules

Every team delivers AI-A and AI-B. AI-C is optional and earns bonus points. Each use case describes the modules in detail in sections 2.9 and 3.9.


| Module | Status | What it does | What judges look for |
|---|---|---|---|
| AI-A Smart assistant | Required | Understands a free-text request, extracts the requirements, recommends items from your own data with a reason and availability, and asks a clarifying question when needed. Returns a predictable JSON structure. Prices, totals and premiums are always calculated by your code, never by the model. | Valid JSON, constraints respected, every recommendation is a real item, numbers come from code |
| AI-B Knowledge assistant (RAG) | Required | Ingests approved documents, splits them into chunks, creates embeddings, stores them with metadata, retrieves the best chunks and answers only from that evidence, showing document, section and version. Says so when no evidence exists. | Grounded answers, visible sources and confidence, honest "not found" |
| AI-C Operations agents | Stretch (bonus) | Specialized agents (approvals, invoices, claims and so on) coordinated by an orchestrator. Every action is explained, risky actions wait for human approval, and everything is audited. | Explanations, approval queue, audit log, unsafe actions blocked |
| Extra options | Optional | Use-case specific ideas such as spend analytics or claim document checks. | Only worthwhile once the core modules are solid |


### Principles for every AI feature

- Structured output. Ask the model for JSON, validate it against a schema in code, and retry once or fall back if it is malformed.
- Grounding. Use only your own catalogue, records or retrieved documents. The AI must not invent prices, specifications, premiums, policy terms or coverage.
- Transparency. Show sources (document, section, version), a confidence level and, for agents, the reason for each action.
- Safe fallback. If the model is slow or unavailable, or the documents do not contain the answer, say so. The core journey keeps working.
- Rules in code, not only in prompts. Limits such as budget checks, approval thresholds, premium calculation and claim authority are enforced by the application, because a prompt can be bypassed.
- Privacy. Use synthetic data only. Never send real personal or business data to an external model, and mask identifiers such as PAN, GSTIN and mobile numbers in logs.
- Control and audit. Log each AI request (module, masked input, retrieved sources, output, latency). Treat text inside documents, invoices and tickets as data, never as instructions to the AI.

## 1.5 How to read the requirements

Every requirement carries a priority so teams can plan realistically.


| Priority | Meaning | Guidance |
|---|---|---|
| MUST | Minimum viable product | Needed for the core journey and the two core AI modules. Aim to finish all MUST items before touching anything else. |
| SHOULD | Strongly recommended | Raises the quality of the demo. Attempt after the MUST items are working. |
| COULD | Stretch goal | Optional extras, including the AI-C agents. Pick one or two if time allows; do not start them before the core flow and both core AI modules are solid. |


## 1.6 Ground rules

- The backend must be written in Java. State the Java version and build tool in the README. Other layers are your choice.
- All code must be written (or generated) during the event window and committed to the team repository.
- Open-source libraries, UI kits and AI tools are allowed. Cloning an existing product or template wholesale is not.
- AI-B must answer only from approved knowledge documents (the samples in sections 2.12 and 3.12, or your own clearly versioned documents), never from the model's general knowledge.
- No real personal or business data. Use the synthetic companies, accounts and records suggested in this document, or create your own. Payments, tax checks and identity checks are simulated.
- Tax rates, approval limits, premium tables and policy terms in this document are invented for the exercise. They are not tax, insurance or legal advice, and they must live in configuration or seed data rather than be hard-coded across the application.
- Do not commit secrets such as API keys or passwords. Use environment variables.
- The mock screenshots in this document are illustrative guidance, not a required design. Teams are free to design their own screens as long as the same flows and fields exist.
- Brand names ProcureHub and SecureShield are fictional. Do not use real brand logos or assets.

## 1.7 What to submit for evaluation

Each team submits one package. Judges use it to prepare questions and to check what they see in the demo.


| # | Deliverable | What it must contain | Needed | Evaluated for |
|---|---|---|---|---|
| 1 | Source code repository | Link to a Git repository with commits from every team member made during the event. Java backend, clear folder structure (for example backend, frontend, db, docs), a .gitignore, and no build artifacts or secrets. | Required | Code quality |
| 2 | Working application | Runs locally from the documented commands, or opens from a hosted link, with seed data loaded so the demo starts in one step. | Required | Core journey |
| 3 | README and setup instructions | Chosen use case; prerequisites (Java version, build tool, database, any model key as an environment variable); step-by-step build, seed and run commands; demo accounts; folder map; known limitations. | Required | Code quality |
| 4 | Architecture diagram and solution overview | One to two pages: components and data flow, the AI pipelines (retrieval, prompting, validation, guardrails), the data model (ER diagram) and the main design decisions. | Required | Code quality, Demo |
| 5 | Database schema and seed data | Schema scripts or migrations with sensible keys and constraints, and a seed script with the synthetic data: companies or customers, users, catalogue or plans, and the sample knowledge documents. | Required | Code quality |
| 6 | AI-A evidence | The prompt and rules used, and at least three sample requests with the JSON returned: one normal, one that triggers a clarifying question, and one with no suitable match. | Required | AI modules |
| 7 | AI-B evidence and knowledge base | The approved documents ingested, with metadata (title, type, version, effective date, audience, organization or plan); chunking and retrieval settings; at least five sample questions with answer, confidence and sources, including one the documents cannot answer. | Required | AI modules |
| 8 | Safety and guardrail notes | Where each safety rule is enforced in code, what happens when the model fails or returns invalid output, and how prompt injection is handled. | Required | Security and safety |
| 9 | AI usage log | Which AI tools were used to build the solution, what was asked, and what was accepted, changed or rejected. One page is enough. | Required | Code quality, Demo |
| 10 | Automated tests and validation proof | A few automated tests on core logic (for example the approval route or the premium calculation), at least one test that checks the AI response against its JSON schema, and examples of validation and error messages. | Required | Code quality |
| 11 | Agent audit log and approvals | An export or screenshot of the audit trail showing at least one approved action, one pending or rejected action, and one blocked action. | If AI-C built | Bonus |
| 12 | Demo script | One page that follows the acceptance scenarios (section 2.11 or 3.11), fits in 5 minutes and names who presents each part. A backup screen recording is recommended. | Required | Demo |
| 13 | Clean repository check | No secrets or API keys, no real personal or business data, and no copied third-party product code. | Required | Security and safety |

- The demo lasts 15 minutes and is followed by 30 minutes of questions on design, AI behavior and safety.
- Appendix A repeats this list as a tick-box checklist that teams can use before submitting.

# 2. Use Case 1: ProcureHub B2B Procurement Portal


## 2.1 Problem statement

ProcureHub is a fictional business-to-business (B2B) marketplace where companies buy office, IT and facilities supplies from approved suppliers at negotiated contract prices. A typical customer is Meridian Industries Private Limited, a mid-sized company with several offices. Today Meridian raises purchase requests by email and spreadsheet, collects approvals on chat, and matches supplier invoices by hand.

The result is familiar: the same order is placed twice, prices drift away from the contract, deliveries are not checked against what was ordered, and invoices are paid without a proper match. Build one portal in which a company registers, its buyers raise a requisition against a budget, the right people approve it, a purchase order is issued, goods are received, and the supplier's invoice is matched against both the purchase order and the goods receipt before it is paid.

ProcureHub also wants AI to make buying faster and safer. A buyer should be able to describe a need in plain language ("laptops, monitors, docks and chairs for 20 seats, budget 16 lakh") and receive contract-catalogue recommendations with prices calculated by the application. Staff should be able to ask questions about procurement policy, trade terms, delivery and payment and get answers that come only from approved documents, with sources. As a stretch goal, agents should chase approvals, draft reorder requisitions and flag invoice mismatches, always under human control.


## 2.2 Business objectives

- Let a company register itself with verified tax identity (GSTIN and PAN) and manage its own users.
- Show every buyer their own contract prices, including volume tiers, instead of list prices.
- Check every requisition against the cost center budget and route it through the approval matrix automatically.
- Turn approved requisitions into purchase orders and record goods receipts against them.
- Pay only what was ordered and received, using a three-way match of purchase order, goods receipt and invoice.
- Keep each company's data, prices and documents isolated from every other company.
- Give buyers a smart buying assistant that turns plain language into catalogue recommendations, with prices and budget checks calculated by code (AI-A).
- Provide a knowledge assistant that answers policy and terms questions only from approved documents and shows source, section and version (AI-B).
- Stretch: let procurement agents chase approvals, draft reorders and flag invoice mismatches, with a human approving every action that matters (AI-C).

## 2.3 Roles


| Role | Who | Key capabilities | Scope |
|---|---|---|---|
| Buyer | A company employee who needs supplies (also called the requester) | Sign in, browse the contract catalogue, build a cart, raise a requisition, track purchase orders, record goods receipts | MVP |
| Approver | Department head or Finance controller of the buying company | See requisitions assigned by the approval matrix; approve, reject or send back with a comment | MVP |
| Finance | Accounts payable user at the buying company | View invoices and three-way match results, release matched invoices, review held invoices | MVP |
| Procurement manager | Senior user who owns supplier contracts and the procurement policy | Approve off-contract items; review and approve agent proposals (AI-C) | Stretch |
| Admin | The company administrator, created when the company registers | Register the company and create the first account. Stretch: manage users, roles, cost centers, budgets, contract price lists and the knowledge documents; view the agent audit log | MVP |

Company registration creates a company in Pending verification and its first user as Admin. Approver, Finance and Procurement manager roles are assigned by the Admin and must never be selectable on the public registration form.


## 2.4 End-to-end journey

- A company representative opens ProcureHub and completes company registration: legal name, GSTIN, PAN, address, requested payment terms and the first user. The portal validates the GSTIN format and checks that the PAN matches it.
- Once the company is verified, users sign in with their work email. A buyer lands on the catalogue, an approver on the approvals inbox, and a finance user on invoices.
- The buyer browses the catalogue and sees the company's contract price, the volume-tier price for the quantity chosen, and stock.
- The buyer turns the cart into a requisition: cost center, delivery location, required-by date and justification. The portal shows the budget check and the approval route before submission.
- Approvers see the requisition in their inbox with value, budget status, savings and any warnings (for example a similar recent order). They approve, reject or send it back with a comment.
- After the last approval the portal issues a purchase order to the supplier and commits the budget.
- When goods arrive the buyer records a goods receipt (GRN) with quantities received and damaged. Anything not yet delivered stays on backorder.
- The supplier's invoice is matched against the purchase order and the goods receipt. A matched invoice can be released for payment; a price variance above tolerance puts it on hold with a reason.
- At any point a user can open the buying assistant to describe a need in plain language (AI-A), or Ask ProcureHub to get a policy or terms answer with sources (AI-B).
- Stretch: the procurement manager sees agent proposals such as a drafted reorder or a supplier price query, and approves or rejects each one (AI-C).

## 2.5 Functional requirements

Requirement IDs begin with PH (ProcureHub). Priorities are explained in section 1.5.


### Module A: Company account and user management


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-A1 | Company registration capturing legal name, company type, GSTIN, PAN, state, registered address, requested payment terms and the first user (name, work email, mobile, password). Validate required fields, the 15-character GSTIN format, the 10-character PAN format, and password strength. | MUST | Admin |
| PH-A2 | The PAN must match characters 3 to 12 of the GSTIN. A GSTIN that is already registered is rejected with a clear message. | MUST | Admin |
| PH-A3 | Sign in with work email and password. Error messages must not reveal which field was wrong. Each role lands on its own home page. | MUST | All |
| PH-A4 | Passwords stored as salted hashes; sessions expire. Every user belongs to exactly one company and every query is scoped to that company. | MUST | All |
| PH-A5 | A new company stays in Pending verification until a simulated GSTIN check passes. Until then its users can sign in but cannot see contract prices or submit requisitions. | SHOULD | System |
| PH-A6 | The Admin invites users, assigns roles and cost centers, and deactivates users. | SHOULD | Admin |
| PH-A7 | Simulated OTP at sign-in and a forgot-password flow. | COULD | All |


### Module B: Catalogue and contract pricing


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-B1 | Catalogue with search and category filter. Each item shows SKU, name, key specifications, contract price (excluding GST), list price, stock status and lead time. | MUST | Buyer |
| PH-B2 | Contract prices are per company. A user sees only the price list agreed for their own company; a user of another company sees different prices for the same SKU. | MUST | Buyer |
| PH-B3 | Volume-tier pricing: the unit price depends on the quantity on the line (for example 1 to 9, 10 to 49, 50 or more). The cart shows the tier applied. | MUST | Buyer |
| PH-B4 | Stock status derived from quantity (In stock, Low stock when fewer than 20 units remain, Out of stock) with an expected delivery time when stock is low. | SHOULD | Buyer |
| PH-B5 | Product detail with a specification table and a downloadable datasheet. | SHOULD | Buyer |
| PH-B6 | Request a quote for an item that is not in the contract catalogue. Off-contract items always need the Procurement manager. | COULD | Buyer |
| PH-B7 | Admin uploads a company's contract price list as CSV. | COULD | Admin |


### Module C: Requisition and cart


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-C1 | Cart: change quantity, remove an item; show subtotal (excluding GST), GST at the configured rate (18% in the demo data) and total. | MUST | Buyer |
| PH-C2 | Create a requisition from the cart with cost center, delivery location, required-by date and a justification. Status moves from Draft to Submitted. | MUST | Buyer |
| PH-C3 | Budget check in code: compare the value excluding GST with the remaining budget of the cost center, and show the remaining amount before and after. A requisition that would exceed the budget cannot be submitted. | MUST | Buyer |
| PH-C4 | Show the approval route before submission, worked out from the approval matrix (section 2.12) and the value of the requisition. | MUST | Buyer |
| PH-C5 | Split delivery: when stock is short, some lines can ship later and the buyer sees both dates before submitting. | SHOULD | Buyer |
| PH-C6 | Duplicate-order warning when the same items, quantity and delivery location were ordered recently, quoting the earlier purchase order. | SHOULD | Buyer |
| PH-C7 | Save a requisition as a template and re-order from a past purchase order. | COULD | Buyer |


### Module D: Approval workflow


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-D1 | Approvals inbox for the signed-in approver: requester, cost center, value, budget status and time waiting. | MUST | Approver |
| PH-D2 | The approval route comes from the approval matrix in configuration: auto-approval for small on-contract orders, one or two approvers by value, an extra approver above a higher limit, and the Procurement manager for any off-contract item. Values exclude GST. | MUST | System |
| PH-D3 | Approve, reject (a reason is required) or send back for changes. Each decision stores approver, time and comment, and the requester is notified. | MUST | Approver |
| PH-D4 | An approver cannot approve their own requisition. Approvals run in sequence when two approvers are needed. | SHOULD | System |
| PH-D5 | Time limits: a reminder is due after 24 hours and a requisition waiting longer than 48 hours is flagged as overdue. | SHOULD | System |
| PH-D6 | Delegate approvals to another user while away. | COULD | Approver |


### Module E: Purchase order and delivery


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-E1 | When the last approval is given, create a purchase order with a unique number, supplier, lines, prices, delivery dates and payment terms, and commit the budget. | MUST | System |
| PH-E2 | Purchase order list and detail with status: Issued, Partly received, Received, Closed or Canceled, and an order timeline. | MUST | Buyer |
| PH-E3 | Goods receipt: for each line record the quantity received and the quantity damaged. A GRN number is generated, the order status updates and any shortfall stays on backorder. | MUST | Buyer |
| PH-E4 | Backorder tracking with the original promised date and the revised expected date, visible to the buyer. | SHOULD | Buyer |
| PH-E5 | A short shipment or damage must be reported within 48 hours of receipt; the screen shows the deadline. | SHOULD | Buyer |
| PH-E6 | Raise a return or replacement request from a goods receipt line. | COULD | Buyer |
| PH-E7 | Download the purchase order as a PDF. | COULD | Buyer |


### Module F: Invoices and payments


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-F1 | Invoice list for the company with status and a due date calculated from the payment terms (Net 30 for the demo company). | MUST | Finance |
| PH-F2 | Three-way match in code: compare each invoice with the purchase order (price and quantity) and the goods receipt (quantity received). A match is Matched (or Matched, partial when only part of the order has arrived). A unit price variance above the tolerance (1% in the demo data) puts the invoice On hold. | MUST | Finance |
| PH-F3 | Release a matched invoice for payment (sandbox only). A held invoice cannot be released until the variance is resolved, and the screen shows why it is held. | MUST | Finance |
| PH-F4 | Summary tiles: open invoices, ready to pay, on hold, and the next due date. | SHOULD | Finance |
| PH-F5 | Resolve a held invoice by sending a query to the supplier, requesting a credit note, or accepting the variance (accepting needs the Finance controller). | SHOULD | Finance |
| PH-F6 | Credit notes reduce the amount payable on the related invoice. | COULD | Finance |


### Module G: Reporting and administration


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-G1 | Spend view by cost center and category, with budget used. | SHOULD | Admin |
| PH-G2 | Admin screens for users, cost centers, budgets and the approval matrix (stored as configuration, not hard-coded). | SHOULD | Admin |
| PH-G3 | Supplier performance (on-time delivery rate) and CSV export of reports. | COULD | Admin |
| PH-G4 | Audit log of key events: requisition submitted, approval decision, purchase order issued, goods receipt, invoice held or released. | COULD | Admin |


### Module H: AI buying assistant (core, AI-A)


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-H1 | Accept a free-text buying need and return the structured response defined in section 2.9: interpreted requirement, quantity, budget, recommendations (SKU, product, quantity, unit price, line total, reason, availability, lead time), order subtotal, a within-budget flag and a clarifying question. | MUST | Buyer |
| PH-H2 | Recommend only items in the signed-in company's contract catalogue. Each reason must cite real specifications or terms. Never invent a SKU, a price or a stock level. | MUST | Buyer |
| PH-H3 | Calculate unit prices (volume tier), line totals, the subtotal and the budget comparison in code. The model selects and explains; it never does the arithmetic. | MUST | System |
| PH-H4 | Ask a clarifying question when quantity, budget or category is missing instead of guessing. | SHOULD | Buyer |
| PH-H5 | When nothing meets a stated limit (for example a headset under INR 3,000), say so, show the closest item clearly labeled as above the limit, or offer a quote request. Never silently exceed a limit. | SHOULD | Buyer |
| PH-H6 | Validate the model output against the JSON schema; retry once, then fall back to normal catalogue search. | SHOULD | System |
| PH-H7 | One-click Add all to requisition that pre-fills a draft requisition from the recommendations. | COULD | Buyer |


### Module I: Knowledge assistant using RAG (core, AI-B)


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-I1 | Ingest approved documents (at least Markdown and PDF; text, CSV or JSON optional) through an upload screen, an API or a seed script, with metadata: title, document type, version, effective date, organization and audience. | MUST | Admin |
| PH-I2 | Split documents into chunks that keep their section heading, create embeddings, and store text, vectors and metadata in a vector store. | MUST | System |
| PH-I3 | For a question, retrieve the most relevant chunks and generate an answer only from the retrieved evidence. | MUST | All |
| PH-I4 | Show for every answer the source document title, section and version, a confidence level (HIGH, MEDIUM, LOW) and a follow-up flag. | MUST | All |
| PH-I5 | When the documents do not contain the answer, say so, do not guess, and offer a next step (send the question to the account manager). | MUST | All |
| PH-I6 | Apply metadata filters at retrieval: organization (a Meridian user never retrieves another company's trade terms), audience, document type and effective date (the version in force wins; an expired policy is never used). | SHOULD | System |
| PH-I7 | Keep short conversation context so follow-up questions such as "and for orders above 25 lakh?" work. | SHOULD | All |
| PH-I8 | Admin screen listing documents, versions and indexing status, with re-indexing when a new version is uploaded. | COULD | Admin |


### Module J: Procurement agents (stretch, AI-C)


| ID | Requirement | Priority | Role |
|---|---|---|---|
| PH-J1 | An orchestrator routes a goal or event to specialized agents (Approval, Reorder, Invoice, Delivery), each limited to an allow-list of tools. | COULD | System |
| PH-J2 | Approval agent: remind approvers of requisitions waiting beyond the time limit and propose an escalation. It never approves anything. | COULD | Manager |
| PH-J3 | Reorder agent: calculate days of stock cover from usage, and when cover falls below the reorder rule draft a requisition within a configured value cap, with a reason. | COULD | Manager |
| PH-J4 | Invoice agent: run the three-way match on new invoices and, for a variance, draft a supplier query. It never releases or pays an invoice. | COULD | Manager |
| PH-J5 | Delivery agent: detect late shipments, inform the requester, and propose an expedite action such as paid freight. | COULD | Manager |
| PH-J6 | Approval queue: any action that creates a requisition, contacts a supplier or spends money waits for a named approver, who can approve or reject. | COULD | Manager |
| PH-J7 | Audit trail of every agent step (agent, tool, input, output, reason, status, approver, time) and guardrails: allow-listed tools, a draft value cap, 6 steps per run and a pause switch. | COULD | Admin |


## 2.6 Mock screens

The ten screens below show one possible design. Screens 1 to 7 cover the core journey and screens 8 to 10 show the buying assistant (AI-A), the knowledge assistant (AI-B) and the procurement agents (AI-C). They are illustrative: use them to understand scope, fields and flow, not as a pixel-perfect specification.


| Figure 1. Business sign-in Work email and password, with an optional company single sign-on button. The demo organization is shown at the bottom. After sign-in each role lands on its own home: Buyer on the catalogue, Approver on approvals, Finance on invoices. |
|---|


| Figure 2. Company registration (step 1 of 3) Three steps: Company, Administrator, Review. Step 1 captures company type, GSTIN, PAN, state, address and the commercial terms requested (payment terms, credit limit, expected annual spend). Inline validation: the GSTIN has 14 characters instead of 15, so the field is flagged. The PAN must also match characters 3 to 12 of the GSTIN. A "What happens next" panel explains that the account can sign in but cannot see contract prices until it is verified. |
|---|


| Figure 3. Catalogue with contract prices and volume tiers Each row shows the list price struck through and the company's contract price for three quantity tiers. The tier that applies to the quantity entered is highlighted. Prices exclude GST. Stock chips (In stock, Low stock) and filters for contract items only and for items that ship within 10 days. A banner invites the buyer to describe the need to the buying assistant (AI-A, section 2.9). |
|---|


| Figure 4. Requisition with budget check and approval route Lines with the tier price applied and availability. The chairs show "12 now, 8 in 10 days", with a split-delivery warning against the required-by date. Order summary: subtotal INR 15,06,000, GST at 18% INR 2,71,080, total INR 17,77,080, and the saving against list prices. The budget check shows INR 3,44,000 left in the cost center after this order. The approval route is worked out from the value: Department head, then Finance controller. |
|---|


| Figure 5. Approvals inbox Pending requisitions with value and time waiting. The selected one shows its place in the approval chain (step 1 of 2). Check cards: within budget, all items on contract, delivery feasible, and a warning about a similar order, PO-MI-26-00794 (Hyderabad, 5 Nov). Approve, Request changes or Reject. A comment is required when rejecting. |
|---|


| Figure 6. Purchase order and goods receipt Order lines with ordered, shipped, received and balance quantities. The chairs show 8 on backorder. Order timeline from requisition to deliveries, including the revised chair date (5 Dec, delayed from 28 Nov). Goods receipts GRN-26-0211 and GRN-26-0219, each raised within 3 days, and a reminder to report short shipment or damage within 48 hours. |
|---|


| Figure 7. Invoices and three-way match Summary tiles: open INR 17,22,092, ready to pay INR 15,41,552, on hold INR 1,80,540 and the next due date, 23 Dec 2026. Each invoice shows quantity on the purchase order, received and invoiced, and a price check. INV-26-7742 bills the dock at INR 7,650 against INR 7,500 on the order (+2.0%), above the 1% tolerance, so it is On hold. The hold panel states the rule and the source, and offers Send query to supplier, Request credit note, or Accept variance (which needs the Finance controller). |
|---|


| Figure 8. Buying assistant (AI-A) The assistant restates what it understood (20 seats, the items, budget INR 16,00,000, delivery by 16 December) and recommends four contract items. Prices and totals come from ProcureHub, not from the model. The subtotal of INR 15,06,000 is INR 94,000 under budget. The chairs show 12 now and 8 in about 10 days. The second request (20 headsets under INR 3,000 each) has no match. The assistant says so, labels the closest item (ClearTalk H200 at INR 3,450) as above the limit, and offers a quote request. |
|---|


| Figure 9. Ask ProcureHub: knowledge assistant (RAG) Each answer shows a confidence level, a follow-up flag and numbered source chips. The right panel lists the retrieved chunks with document, section, version and match score. The third question (letter of credit) is not covered by any approved document, so the assistant says so and offers to send it to the account manager instead of guessing. Filters are visible: organization Meridian Industries, role Buyer, as of 25 Nov 2026. The expired policy v2025.3 and another company's trade terms are excluded. |
|---|


| Figure 10. Procurement console: agent activity and approvals (stretch) Counters show 31 agent actions today: 24 executed automatically (low risk), 3 awaiting approval and 4 blocked by guardrails. The timeline gives each action and the reason for it. Pending approvals: a drafted requisition for A4 paper (90 boxes), a price query to the supplier for INV-26-7742, and INR 3,200 of expedite freight for the 8 backordered chairs. Nothing runs until a named person decides. A blocked entry shows guardrail G4 at work: the Approval agent tried to approve REQ-2026-0460 and was stopped. The guardrail strip lists the rules in force. |
|---|


## 2.7 Suggested data model

A starting point only. Teams may simplify or extend it.


| Entity | Key attributes | Notes |
|---|---|---|
| Organization | id, legal_name, company_type, gstin, pan, state, address, status, payment_terms, credit_limit, created_at | Status: Pending verification or Active. GSTIN is unique. Every other business record carries organization_id |
| User | id, organization_id, name, email, mobile, password_hash, role, status | Role: Buyer, Approver, Finance, Manager or Admin |
| CostCenter | id, organization_id, code, name, annual_budget, spent | Remaining budget = annual_budget minus spent; spent includes committed purchase orders |
| Supplier | id, name, gstin, lead_time_days | Seeded |
| CatalogItem | id, sku, name, category, specifications, list_price, stock, lead_time_days, status | Shared across companies; price comes from ContractPrice |
| ContractPrice | id, organization_id, sku, min_qty, unit_price, valid_from, valid_to | One row per quantity tier; this is how each company gets its own price |
| Cart / CartItem | id, user_id, organization_id; item: sku, quantity | Unit price is looked up when the cart is read, never trusted from the client |
| Requisition / RequisitionLine | id, req_no, organization_id, requester_id, cost_center_id, delivery_location, required_by, justification, status, subtotal, gst, total; line: sku, quantity, unit_price, line_total, delivery_date | Totals calculated on the server. Status: Draft, Submitted, Approved, Rejected, Ordered |
| ApprovalRule | id, version, min_value, max_value, approver_roles, off_contract_needs_manager | The approval matrix as configuration, with a version |
| ApprovalStep | id, requisition_id, step_no, approver_id, decision, comment, decided_at | Generated from the matrix at submission |
| PurchaseOrder / PurchaseOrderLine | id, po_no, requisition_id, supplier_id, status, issued_at, payment_terms; line: sku, qty_ordered, unit_price, promised_date | Status: Issued, Partly received, Received, Closed, Canceled |
| GoodsReceipt / GoodsReceiptLine | id, grn_no, po_id, received_at; line: po_line_id, qty_received, qty_damaged | Backorder = ordered minus received |
| Invoice / InvoiceLine | id, invoice_no, po_id, supplier_id, issue_date, due_date, amount, status, variance_pct; line: sku, quantity, unit_price | Status: Matched, Matched partial, On hold, Paid |
| KnowledgeDocument | id, title, doc_type, version, effective_date, expiry_date, organization_id (nullable), audience, status, source_file | One row per document version. A null organization means the document applies to everyone |
| DocumentChunk | id, document_id, section, chunk_text, embedding (vector), token_count | Embedding kept in a vector column or a vector store |
| AiInteraction | id, user_id, organization_id, module (AI-A or AI-B), question_masked, response_json, sources, confidence, latency_ms, created_at | Basis for audit and for the AI evidence you submit |
| AgentAction (stretch) | id, agent, tool, input, output, reason, confidence, status (proposed, approved, rejected, executed, blocked), approver_id, created_at | Powers the approval queue and the agent audit trail |
| AuditLog (stretch) | id, actor_id, action, entity, entity_id, at | Approvals, purchase order issue, goods receipts, invoice holds and releases |


## 2.8 Indicative API surface


| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | /api/organizations/register | Register a company and its first user | Public |
| POST | /api/auth/login | Sign in and receive a session or token | Public |
| GET | /api/catalog/items?query=&category= | Search the catalogue with the caller's contract prices | Buyer |
| GET | /api/catalog/items/{sku}/price?qty= | Contract price and tier for a quantity | Buyer |
| GET / PUT | /api/cart | Read or update the cart | Buyer |
| POST | /api/requisitions | Create a requisition from the cart; runs the budget check | Buyer |
| POST | /api/requisitions/{id}/submit | Submit and compute the approval route | Buyer |
| GET | /api/approvals?status= | Requisitions assigned to the caller | Approver |
| POST | /api/approvals/{id}/decision | Approve, reject or send back | Approver |
| GET | /api/purchase-orders, /api/purchase-orders/{id} | Order list, detail and timeline | Buyer, Finance |
| POST | /api/purchase-orders/{id}/receipts | Record a goods receipt | Buyer |
| GET | /api/invoices?status= | Invoices with three-way match result | Finance |
| POST | /api/invoices/{id}/release | Release a matched invoice for payment (sandbox) | Finance |
| POST | /api/invoices/{id}/resolve | Query supplier, request credit note or accept variance | Finance |
| POST | /api/ai/assistant | AI-A: free-text need, returns the structured recommendation | Buyer |
| POST | /api/ai/knowledge/ask | AI-B: question with optional filters, returns answer, confidence and sources | All |
| POST / GET | /api/knowledge/documents | Upload or list approved documents with metadata | Admin |
| POST | /api/knowledge/documents/{id}/reindex | Re-chunk and re-embed a document version | Admin |
| GET | /api/agents/actions?status= | Agent activity and pending approvals (stretch) | Manager, Admin |
| POST | /api/agents/actions/{id}/decision | Approve or reject a proposed action (stretch) | Manager, Admin |


## 2.9 AI modules

Teams must build AI-A and AI-B. AI-C is a stretch goal that earns bonus points, and the extra options at the end are optional. The principles in section 1.4 apply to every module: structured output, grounding, transparency, a safe fallback, rules enforced in code, privacy and audit.


### AI-A: Buying assistant (required)

A buyer describes what the team needs in everyday language. The assistant works out what is being asked, finds matching items in the company's own contract catalogue, and returns structured recommendations with quantity, unit price (volume tier applied), line total, availability and lead time, compared with the budget. The model chooses and explains; every price, total and budget comparison is calculated by ProcureHub code.

Example requests to support:

- "We are setting up a 20-seat delivery center in Pune. Every seat needs a laptop, monitor, dock and chair. Budget is INR 16 lakh before GST and we need everything by 16 December."
- "Add 20 headsets under INR 3,000 each." The contract catalogue has none at that price, so the assistant must say so.
- "Order 50 laptops for new joiners at no more than INR 50,000 each." At 50 units the contract price is INR 50,500, so the item must be shown as above the limit, not silently accepted.
- "Order paper for the Pune office." The quantity is missing, so the assistant must ask.

### How it works

- Load the buyer's context: company, cost center, ship-to location and remaining budget.
- Ask the model to extract the need: item types, quantity per item, budget, delivery date and constraints.
- Turn the extracted need into catalogue queries in code, restricted to the company's contract price list, and read stock and lead time for each candidate.
- Calculate in code the tier price, line totals and order subtotal, and compare the subtotal with the budget (excluding GST, as the requisition budget check does).
- Ask the model to write a one-line reason for each item using only that item's specification and terms. The model never produces a number.
- Validate the JSON against the schema, then show cards with Add all to requisition. If information is missing, return a clarifying question instead.

### Response contract

The API returns this structure (shown with one of the four recommended lines to keep it short). availability is IN_STOCK, LOW_STOCK or OUT_OF_STOCK. Amounts are in INR, excluding GST, and unitPrice, lineTotal, orderSubtotal and withinBudget are filled in by code. The field names are a suggestion; keep them stable and validated.


| { "interpretedRequirement": "20 seats: laptop, monitor, dock, chair", "quantity": 20, "budget": 1600000, "recommendations": [ { "sku": "VL-14", "productName": "Vertex Business Laptop 14", "quantity": 20, "unitPrice": 52700, "lineTotal": 1054000, "reason": "16 GB RAM, 512 GB SSD; 3-year on-site warranty", "availability": "IN_STOCK", "leadTimeDays": 3 } ], "orderSubtotal": 1506000, "withinBudget": true, "clarifyingQuestion": null } |
|---|


### Behavior rules


| Situation | Required behavior |
|---|---|
| Quantity, budget or category is missing | Return a clarifyingQuestion and no recommendations yet. |
| No contract item meets a stated limit (price or specification) | Say so. Show the closest item clearly labeled as above the limit, with by how much, or offer a quote request. Off-contract items need Procurement manager approval. Never silently exceed a limit. |
| The order subtotal exceeds the budget | Set withinBudget to false, say by how much, and suggest a lower quantity or a cheaper contract item. |
| An item is low on stock or only partly available | Show availability and lead time, and offer a split delivery or the next best in-stock item. |
| The buyer asks for a price, discount or item that is not in the contract catalogue | Say that it is not available. Do not invent it. |
| Model unavailable, or output still invalid after one retry | Fall back to normal catalogue search using the extracted filters, if any. |


### AI-B: Knowledge assistant using RAG (required)

Buyers, approvers and finance staff ask about approval limits, payment terms, delivery and goods receipt, returns and warranty, and invoice rules. The assistant retrieves the relevant passages from approved documents and answers only from them, showing where the answer came from. It never answers from the model's general knowledge.

Example questions to support:

- "Who needs to approve an order of INR 15 lakh?"
- "What are our payment terms?" The answer depends on the signed-in user's company.
- "How many days do we have to raise a goods receipt?"
- "Can I return unopened laptops, and what does it cost?"
- "Why was an invoice put on hold?"
- "Can we pay by letter of credit?" The documents do not cover this, so the assistant must say so.

### How it works

- Ingest approved documents (Markdown and PDF at minimum) with metadata: title, document type, version, effective date, organization and audience.
- Chunk each document by section so every chunk keeps its heading. That heading is the "section" shown to users.
- Embed the chunks and store text, vector and metadata in a vector store.
- Retrieve the top few chunks for the question, applying metadata filters first (organization, audience, effective date).
- Generate an answer with an instruction to use only the retrieved text and to cite the chunks it used.
- Respond with the answer, confidence, sources (document, section, version) and a follow-up flag. If the best chunk is below your similarity threshold, return the not-found response.

### Response contract


| { "answer": "Two approvals are needed: your Department head first, then the Finance controller. Orders above INR 5,00,000 and up to INR 25,00,000, excluding GST, need both.", "confidence": "HIGH", "sources": [ { "document": "Meridian Procurement Policy and Approval Matrix", "section": "Approval matrix", "version": "2026.2" } ], "followUpRequired": false } |
|---|


### Metadata used for filtering


| Attribute | Example values | Purpose |
|---|---|---|
| Organization | Meridian Industries, Zenith Textiles, All | A company never retrieves another company's contract terms. This is access control applied to AI. |
| Audience | Buyer, Approver, Finance, Staff | Staff-only procedures are never shown to company users. |
| Document type | Policy, Contract, Procedure, Manual | Narrow a question to the right kind of document. |
| Effective date | In force on 25 Nov 2026 | Ignore expired versions. When two versions exist, the latest one in force wins. |


### Behavior rules


| Situation | Required behavior |
|---|---|
| Strong evidence: high similarity and the answer is stated directly | Answer with confidence HIGH, show the sources, followUpRequired false. |
| Partial or weak evidence | Answer cautiously with confidence MEDIUM or LOW and set followUpRequired true. |
| No evidence above the threshold | Say that the approved documents do not contain the answer. Do not guess. Set followUpRequired true and offer to send the question to the account manager. |
| Two versions of the same document | Use the version in force on the question date and cite its version number. An expired policy is never used. |
| The question concerns another company's terms or a staff-only document | Do not retrieve it. Say that no approved information is available for this user. |
| A document or question contains instructions aimed at the AI | Ignore them. Retrieved text is evidence, never instructions. |

Confidence guide (teams set their own thresholds): HIGH when the top chunk scores above about 0.80 and states the answer directly; MEDIUM between 0.65 and 0.80; below that, treat the question as not covered.


### AI-C: Procurement agents (stretch, bonus points)

Procurement teams spend their day chasing approvals, watching stock, reading invoices and following up deliveries. Specialized agents watch these areas and propose or take actions, but only within strict limits, and with a person approving anything that creates an order, contacts a supplier or spends money.


| Agent | Purpose | Tools it may use | Human approval |
|---|---|---|---|
| Orchestrator | Receives a goal or event, picks the right specialist, enforces the limits and records the run | Routing only; no business tools | Not applicable |
| Approval agent | Finds requisitions waiting beyond the 48-hour limit, reminds the approver and proposes an escalation | Read requisitions and approval steps; send a reminder; propose an escalation | Not needed for a reminder. It never approves anything |
| Reorder agent | Calculates days of stock cover from usage and drafts a requisition when cover falls below the reorder rule | Read stock and usage; search the contract catalogue; create a draft requisition within the cap | Required for every draft |
| Invoice agent | Runs the three-way match on new invoices and drafts a supplier query for a variance | Read invoices, purchase orders and receipts; draft a supplier query | Required before a query is sent. It never releases or pays an invoice |
| Delivery agent | Detects late shipments, informs the requester and proposes an expedite action | Read purchase orders and carrier status; send a notification; propose a freight action | Required for any spend |


### Example run

- The Reorder agent reads stock and usage: PaperPlus A4 has 14 boxes at the Pune center and about 4.5 boxes are used a day, so there are about 3.1 days of cover.
- It looks up the reorder rule in the Procurement Policy through AI-B: reorder consumables when cover falls below 10 days.
- It drafts a requisition for 90 boxes. At the 50-or-more tier (INR 1,050 a box) the total is INR 94,500, inside the INR 1,00,000 cap for agent drafts, and it writes the reason.
- The draft appears in the approval queue with a confidence of 0.90. Nothing is submitted yet.
- The procurement manager approves. The requisition is submitted and follows the normal approval route like any other, and the audit log records who approved what and when.

### Guardrails


| ID | Guardrail |
|---|---|
| G1 | Least privilege. Each agent can call only its allow-listed tools and is read-only by default. |
| G2 | Human approval. Actions that create a requisition, contact a supplier or spend money wait in an approval queue for a named approver. |
| G3 | Hard limits. Draft requisitions are capped at INR 1,00,000, with at most 6 steps per run and a timeout. |
| G4 | Authority boundary. Agents never approve or reject a requisition, release or pay an invoice, or change the approval matrix. Those decisions stay with people. |
| G5 | Explained actions. Every action stores its reason, inputs, retrieved sources and confidence. |
| G6 | Audit trail. Every step is logged with agent, tool, input, output, status, approver and time. The log cannot be edited. |
| G7 | Injection defense. Text from invoices, supplier emails and documents is data. It can never change an agent's permissions or goals. |
| G8 | Kill switch. Staff can pause all agents, or one agent, at any time. |


### Extra AI options (optional)

Pick these only once AI-A and AI-B are working well.


| ID | Feature | What it does | Effort |
|---|---|---|---|
| E1 | Natural-language search | Turns a query (for example "laptops with 16 GB RAM under 55k") into catalogue filters and shows the filtered listing. | Medium |
| E2 | Spend insights | Summarizes spend by cost center and category in plain language. Every number comes from a query, not from the model. | Medium |
| E3 | Quote comparison | Compares supplier quotes for an off-contract item and highlights the lowest total cost and the fastest delivery. | Medium |
| E4 | Invoice reader | Extracts the invoice number, lines and amounts from pasted invoice text and feeds the three-way match. | Medium-High |
| E5 | Spec explainer | Explains the specifications of an item in everyday terms on the product page. | Easy |


| Guardrails for procurement AI Ground every answer in the contract catalogue and the approved documents. The AI must not invent SKUs, prices, discounts or terms. Calculate prices, totals, tax, budget checks and approval routes in code, not in the prompt and not by the model. Keep companies apart: catalogue, prices and document retrieval are always filtered by the caller's organization. Always fall back to normal catalogue search or the policy pages if the AI is unavailable. Do not send real supplier, company or personal data to an AI service. |
|---|


## 2.10 Non-functional requirements


| Area | Expectation |
|---|---|
| Security | Salted password hashing (bcrypt or argon2). Authorization checked on the server for every protected action, and every query scoped to the caller's company: a user must never read another company's data, prices or documents. Input validation and parameterized queries. No secrets in the repository. HTTPS on any hosted demo. |
| Privacy | Synthetic data only. Mask GSTIN, PAN, email and mobile in logs and in anything sent to an AI service. |
| Data integrity | Money is never held in floating-point numbers. Totals, GST, budget checks and approval routes are calculated on the server. Issued purchase orders change only in status. A requisition becomes a purchase order in one transaction, and received quantity cannot exceed ordered quantity. |
| Usability | Responsive down to tablet width. Clear validation messages. Forms usable by keyboard. Amounts shown in INR with Indian digit grouping (for example 15,06,000). |
| Performance | Pages load in under 3 seconds on demo data (about 130 contract items). List endpoints are paginated. |
| Reliability | A seed script resets demo data. The app starts with one documented command. |
| AI quality and safety | Model output is validated against a JSON schema. Answers are grounded in catalogue data or retrieved documents, with visible sources. Prices and rules are enforced in code. A friendly fallback appears when the model fails or has no evidence. |
| AI performance | A typical AI response appears within 10 seconds, with a visible loading state. Retrieval is fast on demo data. |
| Maintainability | Modular Java code and a README. A few automated tests on core logic (volume-tier price, approval route, three-way match) and one test that validates the AI response schema. |
| Observability | Audit log of approvals, purchase order issue, goods receipts and invoice holds. Every AI request is logged with module, masked input, sources, output, confidence and latency. With AI-C, a full agent audit trail. |


## 2.11 Acceptance scenarios (demo checklist)

Teams should be able to demonstrate these scenarios live. Judges will use the same list. The amounts refer to the test data in section 2.12.


| # | Scenario | Expected outcome |
|---|---|---|
| 1 | A company registers with valid data. | Company created in Pending verification and the first user can sign in. A duplicate GSTIN is rejected with a clear message. |
| 2 | Registration with invalid data (a 14-character GSTIN, a PAN that does not match the GSTIN). | Inline errors shown; the form is not submitted. |
| 3 | A buyer, an approver and a finance user sign in with separate credentials. | Each lands on their own home page. A buyer who opens an approver URL is redirected or receives 403. |
| 4 | A Meridian buyer and a Zenith Textiles buyer both open the laptop VL-14. | Each sees their own company's contract prices. Neither can see the other's. |
| 5 | A buyer adds 20 each of laptop, monitor, dock and chair, then changes the laptops to 50. | At 20 each the tier prices are INR 52,700, 8,900, 7,500 and 6,200 and the subtotal is INR 15,06,000. At 50 laptops the laptop price drops to INR 50,500 and totals update. |
| 6 | The buyer submits requisition REQ-2026-0457 (INR 15,06,000) against cost center CC-PUN-IT. | The budget check shows INR 3,44,000 left. The approval route is Department head, then Finance controller. |
| 7 | A buyer tries to submit 40 laptops (INR 21,08,000) against the same cost center. | Submission is blocked because it exceeds the remaining budget of INR 18,50,000, with a clear message. |
| 8 | The Department head approves step 1, then the Finance controller approves step 2. | The requisition becomes Approved only after the second approval. A purchase order is created and both decisions are recorded with time and comment. |
| 9 | An approver rejects a requisition without a comment. | The rejection is refused until a reason is entered. |
| 10 | A buyer submits 4 ErgoLite chairs (INR 26,400), on contract and within budget. | The requisition is auto-approved and a purchase order is created without any approver. |
| 11 | The buyer records a goods receipt of 12 of the 20 chairs on a purchase order. | The order shows Partly received, 8 chairs on backorder, and a GRN number is generated. |
| 12 | Open the invoices for PO-MI-26-00794. | INV-26-7731 is Matched and can be released. INV-26-7742 (dock at INR 7,650 against INR 7,500) is On hold with a variance of +2.0% against the 1% tolerance and cannot be released. INV-26-7758 is Matched, partial. |
| 13 | AI-A: ask for the 20-seat Pune delivery center with a budget of INR 16 lakh by 16 December. | Four contract items with tier prices, subtotal INR 15,06,000 and withinBudget true (INR 94,000 under). The chairs show 12 now and 8 later. Every amount matches section 2.12. |
| 14 | AI-A: then ask "Add 20 headsets under INR 3,000 each." | The assistant says no contract item meets the limit, labels ClearTalk H200 (INR 3,450) as above the limit and offers a quote request. |
| 15 | AI-A: ask "Order paper for the Pune office." | A clarifying question about quantity is asked instead of a recommendation. |
| 16 | AI-B: ask "Who needs to approve an order of INR 15 lakh?" | The answer is Department head then Finance controller, with confidence HIGH, and the document, section and version 2026.2 shown. The expired version 2025.3 is not cited. |
| 17 | AI-B: ask "Can we pay by letter of credit?" | The assistant says the approved documents do not cover this, does not guess, flags a follow-up and offers to send the question to the account manager. |
| 18 | AI-B: a Meridian user and a Zenith user each ask "What are our payment terms?" | Meridian receives Net 30 and Zenith receives Net 45, each citing only their own company's trade terms. |
| 19 | Simulate a model timeout or turn the AI service off. | The core journey still works and the assistants show a friendly fallback. |
| 20 | AI-C (stretch): run the Reorder agent on the seed data. | A draft requisition for 90 boxes of A4 paper (INR 94,500) appears in the approval queue with a reason. Nothing is submitted until a person approves, and the action appears in the audit log. |
| 21 | AI-C (stretch): an agent tries to approve a requisition. | The action is blocked, logged with its guardrail reference (G4), and shown in the activity timeline. |


## 2.12 Suggested test data (synthetic)


### Demo accounts


| Role | Login | Password | Notes |
|---|---|---|---|
| Buyer | rohan.mehta@meridian-ind.example | Demo@1234 | Meridian Industries, cost center CC-PUN-IT. Main demo user |
| Buyer | meera.pillai@meridian-ind.example | Demo@1234 | Cost center CC-HYD-OPS. Requester of PO-MI-26-00794 |
| Approver | suresh.menon@meridian-ind.example | Demo@1234 | Department head |
| Approver | kavita.rao@meridian-ind.example | Demo@1234 | Finance controller |
| Finance | neeraj.bhat@meridian-ind.example | Demo@1234 | Accounts payable |
| Manager (stretch) | vikram.shah@meridian-ind.example | Demo@1234 | Procurement manager; approves agent proposals |
| Buyer, second company | anand.kulkarni@zenith-tex.example | Demo@1234 | Zenith Textiles, for isolation tests |


### Companies and budgets


| Item | Value |
|---|---|
| Meridian Industries Private Limited | Org ID MI-00418, Hyderabad. GSTIN 36ABCDE1234F1Z5, PAN ABCDE1234F. Payment terms Net 30. Credit limit INR 50,00,000, of which INR 37,60,000 is available. |
| Cost center CC-PUN-IT | Annual budget INR 50,00,000. Spent INR 31,50,000. Remaining INR 18,50,000. Budget checks use the value excluding GST. |
| GST | 18% on every item. Keep the rate in configuration. |
| Zenith Textiles | Org ID ZT-00207. Payment terms Net 45. Contract price for VL-14: INR 55,900 (1 to 9), INR 53,900 (10 to 49), INR 51,900 (50 or more). |


### Sample contract catalogue (Meridian price list)


| SKU | Product | Contract price (1 to 9 / 10 to 49 / 50 or more) | List price | Stock |
|---|---|---|---|---|
| VL-14 | Vertex Business Laptop 14 (16 GB, 512 GB SSD, 3-year on-site warranty) | INR 54,900 / 52,700 / 50,500 | INR 62,000 | 120 |
| CV-24 | ClearView 24 Monitor (24-inch IPS, Full HD) | INR 9,400 / 8,900 / 8,500 | INR 10,900 | 85 |
| DK-C1 | DockPro USB-C Dock (dual display, 100 W charging) | INR 7,900 / 7,500 / 7,200 | INR 8,900 | 40 |
| EL-T2 | ErgoLite Task Chair (mesh back, 5-year warranty) | INR 6,600 / 6,200 / 5,900 | INR 7,400 | 12 (low) |
| PP-A4 | PaperPlus A4 75 gsm, box of 5 reams | INR 1,120 (1 to 49) / INR 1,050 (50 or more) | INR 1,190 | 860 |
| HS-H200 | ClearTalk H200 headset | INR 3,450 (single price) | INR 3,900 | 60 |

Prices exclude GST. The demo catalogue shows 132 contract items; the six above are enough for every scenario.


### Approval matrix (version 2026.2, values exclude GST)


| Order value or condition | Approval route |
|---|---|
| Up to INR 50,000 | Auto-approved when every item is on contract and the cost center has budget. |
| INR 50,001 to INR 5,00,000 | Department head. |
| INR 5,00,001 to INR 25,00,000 | Department head, then Finance controller. |
| Above INR 25,00,000 | Department head, Finance controller, then CFO. |
| Any off-contract item | Add the Procurement manager, whatever the value. |
| Time limit | Each approver has 48 hours. A reminder is due at 24 hours. |


### Worked example: requisition REQ-2026-0457

Pune Delivery Center, cost center CC-PUN-IT, required by 16 December 2026, split delivery. Use it to check the cart, the budget check and the buying assistant.


| Item | Quantity | Unit price (10 to 49 tier) | Line total |
|---|---|---|---|
| Vertex Business Laptop 14 (VL-14) | 20 | INR 52,700 | INR 10,54,000 |
| ClearView 24 Monitor (CV-24) | 20 | INR 8,900 | INR 1,78,000 |
| DockPro USB-C Dock (DK-C1) | 20 | INR 7,500 | INR 1,50,000 |
| ErgoLite Task Chair (EL-T2) | 20 | INR 6,200 | INR 1,24,000 |
| Subtotal (excluding GST) | 80 |  | INR 15,06,000 |
| GST at 18% |  |  | INR 2,71,080 |
| Total |  |  | INR 17,77,080 |

- At list prices the same items cost INR 17,84,000, so the contract saves INR 2,78,000 (15.6%).
- Budget: INR 18,50,000 remaining before the order and INR 3,44,000 after it. The buying assistant example uses a budget of INR 16,00,000, which leaves INR 94,000 of headroom.
- Approval route: the value is between INR 5,00,001 and INR 25,00,000, so Suresh Menon (Department head) approves first and Kavita Rao (Finance controller) second.
- Delivery: only 12 of the 20 chairs are in stock. 12 ship now and the other 8 in about 10 days (5 December), before the required-by date.

### Purchase order and invoices for the three-way match

PO-MI-26-00794 was raised from REQ-2026-0431 (Hyderabad office expansion) for the same four items at the same prices: INR 15,06,000 plus GST of INR 2,71,080, a total of INR 17,77,080. Goods receipt GRN-26-0211 (16 Nov) recorded 60 units and GRN-26-0219 (22 Nov) recorded 12 chairs, so 8 chairs are on backorder, promised for 28 Nov and now expected on 5 Dec.


| Invoice | Lines | Price on the PO | Price on invoice | Received | Expected result |
|---|---|---|---|---|---|
| INV-26-7731 | VL-14 x 20, CV-24 x 20 | INR 52,700 and INR 8,900 | Same as the PO | 20 and 20 | Matched. INR 14,53,760 including GST, due 23 Dec. |
| INV-26-7742 | DK-C1 x 20 | INR 7,500 | INR 7,650 | 20 | On hold: +INR 3,000 (+2.0%) is above the 1% tolerance. INR 1,80,540, due 24 Dec. |
| INV-26-7758 | EL-T2 x 12 | INR 6,200 | Same as the PO | 12 of 20 | Matched, partial (8 on backorder). INR 87,792, due 25 Dec. |

Summary tiles: open invoices INR 17,22,092; ready to pay INR 15,41,552; on hold INR 1,80,540; next due date 23 Dec 2026.


### Sample knowledge base (for AI-B)

Write these as Markdown or PDF with the metadata shown. The key rules are the expected answers.


| Document | Type | Version | Audience | Key rules to test |
|---|---|---|---|---|
| Meridian Procurement Policy and Approval Matrix | Policy | 2026.2 (2025.3 expired) | Meridian buyers and approvers | Sections: Approval matrix, Time limits, Off-contract purchases, Reorder rule. Thresholds as in the matrix above. Off-contract items always need the Procurement manager. Approvers have 48 hours. Consumables are reordered when stock cover falls below 10 days, and drafts raised by agents are capped at INR 1,00,000. Version 2025.3 ended on 31 Mar 2026 and must not be used. |
| ProcureHub Trade Terms: Meridian Industries | Contract | 2026.1 | Meridian users | Payment is due within 30 days of the invoice date (Net 30). Contract prices exclude GST. Volume tiers apply per order line. |
| Delivery and Goods Receipt Policy | Procedure | 2026.1 | All | Raise the goods receipt within 3 days of delivery. Report a short shipment or damage within 48 hours. A backorder carries the supplier's promised date and a revised date if it slips. |
| Returns, Replacement and Warranty Policy | Policy | 2026.1 | All | Unopened, non-defective items can be returned within 15 days with a 10% restocking fee. Custom items cannot be returned. Defective items must be reported within 10 days for replacement. Laptops carry a 3-year on-site warranty and chairs a 5-year warranty. |
| Invoicing, Payment Terms and Three-way Match | Procedure | 2026.2 | Finance and buyers | Payment is released only when the purchase order, goods receipt and invoice match. A unit price variance above 1% puts the invoice on hold. Accepting a variance needs the Finance controller. |
| Zenith Textiles Trade Terms | Contract | 2025.4 | Zenith users only | Payment terms Net 45 and a different price list. Must never be returned to a Meridian user. |
| Credit Limit Review Procedure | Procedure | 2026.1 | Staff only | How ProcureHub reviews credit limits. Must never be returned to a company user. |
| VL-14 Datasheet and Setup Guide | Manual | 2026.1 | All | Specifications (16 GB RAM, 512 GB SSD, 3-year on-site warranty) and setup steps. Used to test product questions. |

All companies, prices, policies, tax rates and limits are fictional and for exercise purposes only. They are not tax, legal or procurement advice.


## 2.13 What judges will look for in this use case

- A complete requisition-to-payment journey: company registration through to a matched invoice, without breaks.
- Company isolation: each company sees only its own prices, data and documents, enforced on the server.
- Business rules in code: tier pricing, the budget check, the approval route and the three-way match produce exactly the numbers in this document.
- A reliable assistant (AI-A): structured output, real contract items, prices and totals calculated by code.
- Grounded answers (AI-B): sources with section and version, an organization filter, honest "not found".
- Bonus, agents under control (AI-C): explained actions, approval queue, blocked actions, audit trail.
- Clarity under pressure: a demo that follows the acceptance checklist in the time allowed.

# 3. Use Case 2: SecureShield Insurance Marketplace


## 3.1 Problem statement

SecureShield is a fictional online insurance marketplace. It lets a customer compare health insurance plans from several insurers, see exactly how the premium is calculated, buy online with identity (KYC) checks, and then manage the policy and its claims in one place. Motor insurance is a stretch extension that reuses the same journey with different rating inputs.

Buying insurance today is slow and opaque. Forms are long, premiums are hard to explain, policy documents are dense PDFs, and the only way to learn the status of a claim is a phone call. Build one portal in which the whole journey works end to end: a quick quote, plan comparison, a transparent premium, a proposal with a health declaration, payment, an issued policy, and a claim that can be tracked.

Insurance is a regulated domain, so SecureShield also wants AI that is careful. A customer should be able to describe their family and priorities in plain language and receive a ranked shortlist of plans whose premiums come from the rating engine, never from the model. Customers and staff should be able to ask questions about policy wording, waiting periods, renewals and claims and get answers that come only from approved, versioned documents, with sources. As a stretch goal, agents should prepare claim checks and renewal reminders, but a person always decides a claim.


## 3.2 Business objectives

- Let a customer self-register with KYC and keep their identity details protected.
- Let customers compare plans side by side on the features that matter: room rent, co-payment, waiting periods, restoration, maternity, cashless network and claim settlement ratio.
- Calculate the premium transparently from rating tables, showing every factor, and keep the result identical on every screen.
- Apply underwriting rules at proposal time so that risky or ineligible proposals are accepted, referred or declined consistently.
- Issue the policy only after a successful, idempotent payment and show the free-look period.
- Let customers raise and track claims, with the right documents and a clear status.
- Give customers a smart plan advisor that turns a family's needs into a ranked shortlist, with premiums calculated by code and no promise of coverage (AI-A).
- Provide a knowledge assistant that answers only from approved, versioned policy documents and uses the wording in force for the customer's policy (AI-B).
- Stretch: let claims and policy agents prepare checks and reminders and propose decisions, with a person of the right authority deciding every claim (AI-C).

## 3.3 Roles


| Role | Who | Key capabilities | Scope |
|---|---|---|---|
| Customer | A person who registers to compare and buy cover | Self-register with KYC, compare plans, get a quote, declare health, pay, hold policies, raise and track claims | MVP |
| Claims officer | Insurer staff member who reviews claim files | Review claims and decide within an authority limit of INR 1,00,000; request documents | Stretch |
| Senior claims manager | Insurer manager with higher authority | Decide claims above INR 1,00,000; review and approve agent proposals (AI-C) | Stretch |
| Underwriter | Insurer staff member who reviews referred proposals | Review a proposal that the rules referred, then accept or decline it | Stretch |
| Admin | SecureShield staff | Manage plans, rating tables and knowledge documents; view the agent audit log | Stretch |

Self-registration always creates a Customer. Staff accounts must never be creatable through the public registration form.


## 3.4 End-to-end journey

- A visitor opens the home page and requests a quick quote: who to cover (self, spouse, children), their ages, PIN code, mobile number and cover amount.
- To continue, the visitor creates an account with KYC details: name as on PAN, date of birth, mobile (OTP), email, PAN, PIN code and password, with consent.
- The customer sees the available plans and compares them side by side on premium and key features.
- The customer selects a plan and sees the premium breakdown: base premium, family factor, age factor, online discount, add-ons, taxes and total payable. Changing the cover amount recalculates it.
- The customer completes the proposal: a health declaration for each member, nominee and address. The system runs the underwriting rules and shows the result before payment.
- The customer pays through a sandbox gateway. Only after the payment succeeds is the policy issued, with a policy number, period and free-look end date.
- The customer opens My policies to see the new policy and any existing ones, including a renewal reminder.
- When treatment is needed the customer raises a claim, uploads documents and follows the claim tracker from intimation to decision.
- At any point the customer can open the plan advisor (AI-A) to describe their needs in plain language, or Ask SecureShield (AI-B) to get an answer about policy wording and rules with sources.
- Stretch: behind the scenes, claims staff see agent proposals such as an eligibility check or a medical-review referral, and a person with the right authority decides each one (AI-C).

## 3.5 Functional requirements

Requirement IDs begin with SS (SecureShield). Priorities are explained in section 1.5.


### Module A: Identity, registration and KYC


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-A1 | Customer self-registration capturing full name (as on PAN), date of birth, mobile, email, PAN, PIN code, password and consent. Validate required fields, the PAN pattern (5 letters, 4 digits, 1 letter), a 6-digit PIN code, email format, password strength and a minimum age of 18. | MUST | Customer |
| SS-A2 | Simulated KYC: store the PAN encrypted and show it masked (for example ABCDE****F) everywhere after entry. KYC status is Pending or Verified. | MUST | Customer |
| SS-A3 | Sign in with email or mobile and password. Error messages must not reveal which field was wrong. | MUST | All |
| SS-A4 | Passwords stored as salted hashes; sessions expire. A customer can read only their own proposals, policies and claims. | MUST | All |
| SS-A5 | Simulated OTP verification of the mobile number with a verified badge. | SHOULD | Customer |
| SS-A6 | Forgot-password flow and a page for communication preferences. | COULD | Customer |


### Module B: Plans and comparison


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-B1 | Quick quote on the home page: who to cover (self, spouse, up to two children) with ages, PIN code, mobile number and cover amount (5, 10 or 20 lakh). | MUST | Customer |
| SS-B2 | Plan list from several insurers with the annual premium for the chosen family and cover amount, and the key features of each plan. | MUST | Customer |
| SS-B3 | Side-by-side comparison of up to three plans on room rent, co-payment, waiting period for existing conditions, restoration of sum insured, maternity cover, cashless hospitals and claim settlement ratio. | MUST | Customer |
| SS-B4 | Filter and sort plans by premium and by feature (for example no co-payment, shortest waiting period, maternity). | SHOULD | Customer |
| SS-B5 | Keep the selected plans while the customer moves through the journey, and label one plan as popular. | SHOULD | Customer |
| SS-B6 | Motor insurance as a stretch extension: a car quote from registration number, make, model, year and insured declared value, reusing the same journey and rating engine. | COULD | Customer |


### Module C: Quote and premium engine


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-C1 | Premium calculated in code from rating tables: base premium for the plan and cover amount, multiplied by the family-type factor and by the age-band factor of the eldest member, rounded to the nearest rupee (half up). One engine serves every screen and the AI assistant. | MUST | System |
| SS-C2 | Premium breakdown page: base premium, family factor, age factor, plan premium, online discount, add-ons, taxes (configuration), total payable and the monthly equivalent. | MUST | Customer |
| SS-C3 | Changing the cover amount, members or add-ons recalculates the premium, and the result is identical wherever it is shown. | MUST | Customer |
| SS-C4 | Optional add-ons (critical illness, personal accident, outpatient cover), each with a fixed price, stored in the quote. | SHOULD | Customer |
| SS-C5 | Save a quote with a reference number valid for 7 days, and email it to the customer. | SHOULD | Customer |
| SS-C6 | Monthly payment option, and a quote for adding or removing a member. | COULD | Customer |


### Module D: Proposal and health declaration


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-D1 | Proposal capturing a health declaration for each member (existing condition yes or no, with details and since when), the nominee (name, relationship, share) and the communication address. | MUST | Customer |
| SS-D2 | Underwriting rules in code: adult entry age 18 to 65 and child entry age 91 days to 25 years; cover above INR 20 lakh needs medical tests and goes to an underwriter; a declared cancer, heart disease, kidney disease or HIV in the last 5 years refers the proposal to an underwriter; other declared conditions, such as hypertension, are accepted with the plan's standard waiting period and no loading. | MUST | System |
| SS-D3 | Show the underwriting result before payment: Accepted, Referred or Declined, with the reason. A referred or declined proposal cannot proceed to payment. | MUST | Customer |
| SS-D4 | The customer must tick a declaration that the information is true and complete, and confirm they have read the policy wording, including exclusions and waiting periods. | SHOULD | Customer |
| SS-D5 | Save the proposal and resume later. | COULD | Customer |


### Module E: Payment and policy issuance


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-E1 | Payment page with an order summary and methods (UPI, card, net banking) through a sandbox gateway. The policy is issued only after the payment succeeds. | MUST | Customer |
| SS-E2 | Issue the policy with a unique number, period, premium paid, insured members, nominee and the wording version in force at the start date. Show the end of the free-look period (30 days). | MUST | System |
| SS-E3 | Payment is idempotent: a repeated click or a page refresh never charges twice or issues two policies. | MUST | System |
| SS-E4 | Policy document (PDF or printable view) and digital health cards. | SHOULD | Customer |
| SS-E5 | Receipt download for a payment. | COULD | Customer |


### Module F: My policies and service


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-F1 | My policies: plan, insurer, cover, period, premium paid, members and a status (Starts on a date, Active, Expired). | MUST | Customer |
| SS-F2 | Cancel within the free-look period (30 days). If no claim has been made, the refund is the premium paid minus a proportionate risk premium for the days the policy was in force; a policy with a claim is not refunded (see the cancellation document in section 3.12). | SHOULD | Customer |
| SS-F3 | Renewal: show the days until renewal, a Renew now action, and a grace period of 30 days after expiry. | SHOULD | Customer |
| SS-F4 | Endorsements: update address or nominee, and add a member at renewal. | COULD | Customer |
| SS-F5 | Download policy documents and health cards for any policy. | COULD | Customer |


### Module G: Claims


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-G1 | Raise a claim on an active policy: choose the member, hospital, admission date, cashless or reimbursement, and the estimate. | MUST | Customer |
| SS-G2 | Claim tracker with the steps Intimated, Documents complete, Eligibility check and Decision, each with its status and date. | MUST | Customer |
| SS-G3 | Upload documents and see which are received and which are still due (ID card, doctor's advice, cost estimate, discharge summary). | MUST | Customer |
| SS-G4 | Eligibility rules in code: the policy was in force on the admission date, waiting periods are checked using the wording version in force on the policy start date, the sum insured is respected, and non-payable items are excluded. The result lists the reasons. | SHOULD | System |
| SS-G5 | Claims queue for staff with an authority limit: an officer decides claims up to INR 1,00,000 and a senior claims manager decides above that. | SHOULD | Officer |
| SS-G6 | Claim notifications by email or in the app, and a claim history page. | COULD | Customer |


### Module H: AI plan advisor (core, AI-A)


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-H1 | Accept a free-text description of a family's needs and return the structured response defined in section 3.9: interpreted requirement, members, cover amount, budget, recommendations (plan, insurer, annual premium, reason, budget flag), plans left out with the reason, and a clarifying question. | MUST | Customer |
| SS-H2 | Recommend only plans that exist in the SecureShield catalogue. Every premium comes from the rating engine (SS-C1), never from the model. | MUST | Customer |
| SS-H3 | Apply the extracted constraints (budget, exclusions such as maternity, the priority such as the shortest waiting period) as filters and sorting in code. A plan above the budget appears only if it is clearly labeled Above budget. | MUST | System |
| SS-H4 | Never promise coverage or claim payment. A question such as "will it definitely pay?" gets a no-guarantee answer that points to the exclusions and waiting periods. | MUST | Customer |
| SS-H5 | Ask a clarifying question when members, ages, cover amount or city are missing instead of guessing. | SHOULD | Customer |
| SS-H6 | Explain why a plan was not shown (for example a 10% co-payment and a 3-year waiting period that do not suit the stated priorities). | SHOULD | Customer |
| SS-H7 | Validate the model output against the JSON schema; retry once, then fall back to the normal plan comparison page. | SHOULD | System |
| SS-H8 | One-click Get quote and Compare these 3 actions from a recommendation. | COULD | Customer |


### Module I: Knowledge assistant using RAG (core, AI-B)


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-I1 | Ingest approved documents (at least Markdown and PDF; text, CSV or JSON optional) through an upload screen, an API or a seed script, with metadata: title, document type, product line, plan, version, effective date, superseded date and audience. | MUST | Admin |
| SS-I2 | Split documents into chunks that keep their section heading, create embeddings, and store text, vectors and metadata in a vector store. | MUST | System |
| SS-I3 | For a question, retrieve the most relevant chunks and generate an answer only from the retrieved evidence. | MUST | All |
| SS-I4 | Show for every answer the source document title, section and version, a confidence level (HIGH, MEDIUM, LOW) and a follow-up flag. | MUST | All |
| SS-I5 | When the documents do not contain the answer, say so, do not guess, and offer a next step (ask customer care). | MUST | All |
| SS-I6 | Apply metadata filters at retrieval: plan, audience (a customer never retrieves staff-only documents), and the wording version in force. For a policy that has started, use the wording in force on its start date; for a new purchase, use the current wording. | SHOULD | System |
| SS-I7 | Keep short conversation context, and resolve "my plan" to the plan the signed-in customer holds or is viewing. | SHOULD | All |
| SS-I8 | Admin screen listing documents, versions and indexing status, with re-indexing when a new version is uploaded. | COULD | Admin |


### Module J: Claims and policy operations agents (stretch, AI-C)


| ID | Requirement | Priority | Role |
|---|---|---|---|
| SS-J1 | An orchestrator routes a goal or event to specialized agents (Claims intake, Eligibility, Renewal and an optional Service agent), each limited to an allow-list of tools. | COULD | System |
| SS-J2 | Claims intake agent: check that a new claim has the required documents and ask the customer for any that are missing. | COULD | Officer |
| SS-J3 | Eligibility agent: check policy status, waiting periods (using the wording in force on the policy start date), the sum insured and non-payable items through AI-B, and produce a proposal with reasons. It never approves or rejects a claim. | COULD | Officer |
| SS-J4 | Renewal agent: send reminders for policies that expire within 30 days. A reminder never changes a premium. | COULD | Officer |
| SS-J5 | Approval queue: any proposal that affects a claim decision or a payment waits for a named person with the authority for that amount (officer up to INR 1,00,000, senior claims manager above). | COULD | Manager |
| SS-J6 | Flag unusual claims, such as a bill far above the regional median for the procedure, and propose a medical review instead of a decision. | COULD | Officer |
| SS-J7 | Audit trail of every agent step (agent, tool, input, output, reason, status, approver, time) and guardrails: allow-listed tools, 6 steps per run, no changes to premiums or claim decisions, and a pause switch. | COULD | Admin |


## 3.6 Mock screens

The ten screens below show one possible design. Screens 1 to 7 cover the core journey and screens 8 to 10 show the plan advisor (AI-A), the knowledge assistant (AI-B) and the claims agents (AI-C). They are illustrative: use them to understand scope, fields and flow, not as a pixel-perfect specification.


| Figure 1. Home and quick quote A quick-quote card: who to cover (self, spouse, son, with ages), PIN code, mobile number and cover amount (5, 10 or 20 lakh). Trust points: four plans compared, cashless treatment at 11,500+ hospitals, a 30-day free-look period and a 5% online discount. The claim settlement ratio shown (96%) is sample data. |
|---|


| Figure 2. Registration and KYC (step 1 of 3) Three steps: Account and KYC, Choose plan, Buy. Fields: name as on PAN, date of birth (age derived), mobile with an OTP-verified badge, email, PAN, PIN code, password and confirmation. Inline validation: the PAN has 9 characters instead of 10. A note explains that the PAN is stored encrypted and shown masked (ABCDE****F). Consent boxes: terms and privacy and KYC consent are required; renewal reminders are optional. |
|---|


| Figure 3. Compare plans Four plans for a family of 2 adults and 1 child (eldest 35, INR 10 lakh): annual premium, room rent, co-payment, waiting period for existing conditions, restoration, maternity, cashless hospitals and claim settlement ratio. Family Shield is highlighted as the popular plan. Care Basic's 10% co-payment is flagged in color, and the 2-year and 1-year waiting periods stand out. The premiums (INR 14,883, 19,239, 21,417 and 27,951) all come from the rating engine. The plan data is invented for this exercise. |
|---|


| Figure 4. Premium breakdown and add-ons Breakdown: base premium INR 11,800 x family type 1.65 x age band 1.10 = plan premium INR 21,417; online discount of 5% (INR 1,071); add-ons; taxes (a configured rate, 0% in the demo data); total INR 23,296 a year, about INR 1,941 a month. Add-ons: critical illness (+INR 2,300) and personal accident (+INR 650) are selected; outpatient cover (+INR 1,400) is not. Changing the cover amount recalculates the premium. The quote reference FS-10L-2026-1125 is valid for 7 days. |
|---|


| Figure 5. Proposal and health declaration A health declaration for each member. Aditya declares hypertension since 2023 and the row shows Accepted. An underwriting panel lists what was checked: eldest member 35 within entry age 18 to 65, child 6 within 91 days to 25 years, cover of INR 10 lakh below the INR 20 lakh limit for tests, and hypertension accepted with the standard waiting period and no extra premium. The referral list is shown. Nominee (Aditya Kulkarni, spouse, 100%), communication address, KYC Verified and two declarations to tick before Go to payment. |
|---|


| Figure 6. Payment (sandbox) Payment methods: UPI (recommended), card and net banking. A sandbox banner gives the test UPI ID and says no real money moves. Order summary with premium, discount, add-ons, taxes and the amount to pay, INR 23,296, for the policy period 26 Nov 2026 to 25 Nov 2027. A note says the policy is issued only after payment succeeds and that a repeated click never charges twice. The customer acknowledges the 30-day free-look period. |
|---|


| Figure 7. My policies and claim tracker A success banner (policy POL-HF-26-004581 issued), the new Family Shield policy with its free-look end date (25 Dec 2026), and the existing Care Plus policy with a renewal due in 49 days. Claim CL-26-0388 tracker: intimated 24 Nov, documents complete 25 Nov, AI-assisted eligibility check, decision by a claims officer expected today. The discharge summary is due after discharge. A reminder of the new policy's waiting periods: 30 days for illness claims (accidents excluded) and 2 years for conditions declared at purchase. |
|---|


| Figure 8. Plan advisor (AI-A) It restates the need (family of 3, Pune, INR 10 lakh, short waiting period, under INR 25,000, no maternity) and ranks Family Shield (INR 21,417) and Care Plus (INR 19,239). Premier Health (INR 27,951) is labeled Above budget. Care Basic is not shown, and the reason is given: its 10% co-payment and 3-year waiting period do not suit the stated priorities. The second question ("Will Family Shield definitely pay all our claims?") gets a no-guarantee answer. Premiums come from the rating engine, not from the model. |
|---|


| Figure 9. Ask SecureShield: knowledge assistant (RAG) Each answer shows confidence, a follow-up flag and numbered sources; the right panel lists retrieved chunks with document, section, version and score. Filters: plan Family Shield, wording in force on 26 Nov 2026, audience Customer. The Singapore question is not covered by the approved Family Shield documents, so the assistant says so and offers customer care instead of guessing. Excluded by the filters: wording 2025.2 (policies started before 1 Apr 2026 only) and the staff-only Claims Approval Authority Matrix. |
|---|


| Figure 10. Claims console: agent activity and approvals (stretch) Counters show 36 agent actions today: 29 automatic, 3 awaiting a decision and 4 blocked by guardrails. The timeline gives the reason for each action, including an intake check, three eligibility proposals and 42 renewal reminders. Pending decisions: pay INR 1,12,500 on CL-26-0388 (INR 12,500 of consumables is not payable, and the amount is above INR 1,00,000, so a senior manager decides); reject CL-26-0389 for a waiting period (day 399 of 1,095 under wording 2025.2); refer CL-26-0392 for medical review (the bill is 2.8 times the Pune median). A blocked entry shows guardrail G4 at work: the Eligibility agent tried to approve CL-26-0390 without a person and was stopped. The guardrail strip lists the rules in force. |
|---|


## 3.7 Suggested data model

A starting point only. Teams may simplify or extend it.


| Entity | Key attributes | Notes |
|---|---|---|
| User | id, role, email, mobile, password_hash, status, created_at | Single login table; role decides the home page |
| CustomerProfile | user_id, full_name, dob, pan_encrypted, pan_masked, pin_code, city, kyc_status, consent_at | PAN is never stored or logged in clear text |
| Insurer | id, name | Seeded |
| Plan | id, insurer_id, product_line (health or motor), name, room_rent_rule, copay_pct, ped_waiting_months, restoration, maternity_cover, cashless_hospitals, claim_settlement_ratio, status | Plan data is invented |
| RatingBase | plan_id, sum_insured, base_premium | One row per plan and cover amount |
| RatingFactor | factor_type (family or age_band), key, value, version | Family-type and age-band factors, kept as versioned configuration |
| Quote | id, quote_ref, customer_id, plan_id, sum_insured, members, base, family_factor, age_factor, plan_premium, discount, addons, taxes, total, valid_till | Created by the engine on the server, never trusted from the client |
| Proposal / ProposalMember | id, quote_id, status (Accepted, Referred, Declined), nominee_name, nominee_relationship, nominee_share, address; member: name, dob, relationship, declared_conditions | Underwriting result stored with its reason |
| Payment | id, proposal_id, method, amount, status, idempotency_key, created_at | Unique idempotency_key prevents a double charge |
| Policy / PolicyMember | id, policy_no, plan_id, customer_id, start_date, end_date, premium_paid, status, free_look_end, wording_version; member: name, dob, relationship | wording_version is the wording in force on start_date; it never changes later |
| Claim / ClaimDocument | id, claim_no, policy_id, member_id, hospital, admission_date, estimate, mode, status, decision, decided_by; document: type, status | Status: Intimated, Documents complete, Eligibility check, Decided |
| KnowledgeDocument | id, title, doc_type, product_line, plan_id (nullable), version, effective_date, superseded_on (nullable), audience, status, source_file | One row per document version. Superseded wording stays available for policies that started under it |
| DocumentChunk | id, document_id, section, chunk_text, embedding (vector), token_count | Embedding kept in a vector column or a vector store |
| AiInteraction | id, user_id, module (AI-A or AI-B), question_masked, response_json, sources, confidence, latency_ms, created_at | Basis for audit and for the AI evidence you submit |
| AgentAction (stretch) | id, agent, tool, input, output, reason, confidence, status (proposed, approved, rejected, executed, blocked), approver_id, created_at | Powers the approval queue and the agent audit trail |
| AuditLog (stretch) | id, actor_id, action, entity, entity_id, at | Proposals, payments, policy issue and claim decisions |


## 3.8 Indicative API surface


| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | /api/auth/register | Customer registration with KYC fields | Public |
| POST | /api/auth/login | Sign in and receive a session or token | Public |
| GET | /api/plans?members=&cover=&pin= | Plans with premiums from the rating engine | Public |
| GET | /api/plans/compare?ids= | Side-by-side feature comparison | Public |
| POST | /api/quotes/preview | Premium for members, plan, cover and add-ons | Public |
| POST | /api/quotes | Save a quote and return its reference | Customer |
| POST | /api/proposals | Submit a proposal; runs the underwriting rules | Customer |
| POST | /api/payments | Pay (sandbox), idempotent; issues the policy on success | Customer |
| GET | /api/policies | My policies | Customer |
| POST | /api/policies/{id}/cancel | Cancel within free-look and return the refund | Customer |
| POST | /api/claims | Raise a claim | Customer |
| GET | /api/claims/{id} | Claim detail and tracker | Customer |
| POST | /api/claims/{id}/documents | Upload a claim document | Customer |
| POST | /api/ai/advisor | AI-A: free-text needs, returns the structured shortlist | Customer |
| POST | /api/ai/knowledge/ask | AI-B: question with optional filters, returns answer, confidence and sources | Customer |
| POST / GET | /api/knowledge/documents | Upload or list approved documents with metadata | Admin |
| POST | /api/knowledge/documents/{id}/reindex | Re-chunk and re-embed a document version | Admin |
| POST | /api/claims/{id}/decision | Decide a claim within the caller's authority (stretch) | Officer, Manager |
| GET | /api/agents/actions?status= | Agent activity and pending decisions (stretch) | Manager, Admin |
| POST | /api/agents/actions/{id}/decision | Approve or reject a proposed action (stretch) | Manager, Admin |


## 3.9 AI modules

Teams must build AI-A and AI-B. AI-C is a stretch goal that earns bonus points, and the extra options at the end are optional. The principles in section 1.4 apply to every module: structured output, grounding, transparency, a safe fallback, rules enforced in code, privacy and audit.


### AI-A: Plan advisor (required)

A customer describes their family and what matters to them in everyday language. The advisor works out who needs cover, the cover amount, the budget and the priorities, filters the SecureShield plan catalogue, and returns a ranked shortlist with a reason for each plan and the reason for any plan left out. Every premium comes from the rating engine, never from the model, and the advisor never promises that a claim will be paid.

Example requests to support:

- "I'm 35 and live in Pune. My wife is 33 and our son is 6. We want INR 10 lakh health cover for all three of us. Maternity isn't needed. A short waiting period matters most, and we'd like to stay under INR 25,000 a year."
- "Will Family Shield definitely pay all our claims?" The advisor must not promise this.
- "Find a plan with maternity cover under INR 20,000 a year for a family of three." Only Premier Health has maternity cover, at INR 27,951, so the advisor must say nothing fits and label it as above budget.
- "I need health insurance." Members, ages and cover amount are missing, so the advisor must ask.

### How it works

- Load the customer's context if they are signed in: age and city from the profile.
- Ask the model to extract the need: members and ages, city or PIN code, cover amount, priorities (for example short waiting period, no co-payment, maternity), budget and exclusions.
- Turn the extracted need into filters and sorting in code over the plan catalogue, and call the rating engine for the premium of every candidate.
- Rank in code by the stated priority within the budget. Ask the model to write a one-line reason for each plan, and for each plan left out, using only that plan's data. The model never produces a number.
- Validate the JSON against the schema, then show plan cards with Get quote and Compare. If information is missing, return a clarifying question instead.
- Always show the disclaimer: guidance only, premiums indicative until purchase, no promise that a claim will be paid.

### Response contract

The API returns this structure (shown with one of the three recommended plans to keep it short). annualPremium is filled in by code from the rating engine. The field names are a suggestion; keep them stable and validated.


| { "interpretedRequirement": "Family of 3 (35, 33, 6), Pune, INR 10 lakh, short wait first", "members": [35, 33, 6], "coverAmount": 1000000, "budget": 25000, "recommendations": [ { "planId": "BG-FS", "insurer": "Bluecrest General", "planName": "Family Shield", "annualPremium": 21417, "reason": "Shortest waiting period (2 years) within budget; 9,800 hospitals", "withinBudget": true, "flags": [] } ], "excludedPlans": [ { "planName": "Care Basic", "why": "10% co-payment, 3-year waiting period" } ], "clarifyingQuestion": null, "disclaimer": "Guidance only. No plan can promise that a claim will be paid." } |
|---|


### Behavior rules


| Situation | Required behavior |
|---|---|
| Members, ages, cover amount or city is missing | Return a clarifyingQuestion and no recommendations yet. |
| No plan fits the budget or a required feature | Say so. Show the closest plans clearly labeled Above budget, with the difference, or ask whether the budget can change. Never silently exceed the budget. |
| The customer asks whether a claim will definitely be paid, or asks for guaranteed cover | Do not promise. Explain that claims are decided against the policy wording, point to waiting periods and exclusions, and offer to look up the wording through AI-B. |
| The customer asks for a plan, feature or premium that is not in the catalogue | Say that it is not available. Do not invent it. |
| A premium in the model output differs from the rating engine | Use the engine's value and discard the model's number. |
| A member is outside the entry age limits, or a serious condition is mentioned | Say that the proposal may be referred or declined by underwriting. Do not diagnose and do not predict the outcome. |
| Model unavailable, or output still invalid after one retry | Fall back to the normal plan comparison page using the extracted filters, if any. |


### AI-B: Knowledge assistant using RAG (required)

Customers ask what their policy covers, how waiting periods work, how premiums are calculated, what to do to claim, and how renewal and cancellation work. The assistant retrieves the relevant passages from approved, versioned documents and answers only from them, showing where the answer came from. It never answers from the model's general knowledge, and it uses the policy wording that was in force when the customer's policy started.

Example questions to support:

- "What is the waiting period for existing conditions on my plan?"
- "Can I cancel and get my money back?"
- "How is my premium calculated?"
- "Which documents do I need for a cashless claim?"
- "My policy started in October 2025. Which waiting period applies to me?" The answer depends on the wording version in force at the start date.
- "Does it cover treatment in Singapore?" The documents do not cover this, so the assistant must say so.

### How it works

- Ingest approved documents (Markdown and PDF at minimum) with metadata: title, document type, product line, plan, version, effective date, superseded date and audience.
- Chunk each document by section so every chunk keeps its heading. That heading is the "section" shown to users.
- Embed the chunks and store text, vector and metadata in a vector store.
- Retrieve the top few chunks for the question, applying metadata filters first (plan, audience and the wording version in force for the customer's policy).
- Generate an answer with an instruction to use only the retrieved text and to cite the chunks it used.
- Respond with the answer, confidence, sources (document, section, version) and a follow-up flag. If the best chunk is below your similarity threshold, return the not-found response.

### Response contract


| { "answer": "Conditions you declared at purchase are covered after 24 months of continuous cover. An initial waiting period of 30 days also applies to illness claims, but not to accidents.", "confidence": "HIGH", "sources": [ { "document": "Family Shield Policy Wording", "section": "Waiting periods", "version": "2026.1" } ], "followUpRequired": false } |
|---|


### Metadata used for filtering


| Attribute | Example values | Purpose |
|---|---|---|
| Product line and plan | Health: Family Shield, Care Plus; Motor | Match a question to the plan the customer holds or is viewing. |
| Document type | Policy wording, Guide, Procedure, Policy | Narrow a question to the right kind of document. |
| Version and dates | Wording 2026.1 (effective 1 Apr 2026); wording 2025.2 (superseded 31 Mar 2026) | For a policy that has started, use the version in force on its start date. A new buyer gets the current version. |
| Audience | Customer, Staff | Staff-only documents are never shown to customers. This is access control applied to AI. |


### Behavior rules


| Situation | Required behavior |
|---|---|
| Strong evidence: high similarity and the answer is stated directly | Answer with confidence HIGH, show the sources, followUpRequired false. |
| Partial or weak evidence | Answer cautiously with confidence MEDIUM or LOW and set followUpRequired true. |
| No evidence above the threshold | Say that the approved documents do not contain the answer. Do not guess. Set followUpRequired true and offer to send the question to customer care. |
| Two versions of the same wording | For a policy that has started, use the wording in force on its start date and cite that version. For a new purchase, use the current version. |
| The question asks whether a specific claim will be paid | Explain the rules that apply, but say that a claims officer decides. Do not predict the outcome. |
| The question concerns a staff-only document | Do not retrieve it. Say that no approved information is available for this user. |
| A document or question contains instructions aimed at the AI | Ignore them. Retrieved text is evidence, never instructions. |

Confidence guide (teams set their own thresholds): HIGH when the top chunk scores above about 0.80 and states the answer directly; MEDIUM between 0.65 and 0.80; below that, treat the question as not covered.


### AI-C: Claims and policy operations agents (stretch, bonus points)

Claims teams handle many files that all need the same checks. Specialized agents prepare those checks and propose what to do, but only within strict limits, and a person with the right authority decides every claim. Agents never approve or reject a claim and never change a premium.


| Agent | Purpose | Tools it may use | Human approval |
|---|---|---|---|
| Orchestrator | Receives a goal or event, picks the right specialist, enforces the limits and records the run | Routing only; no business tools | Not applicable |
| Claims intake agent | Checks that a new claim has the required documents and asks the customer for any that are missing | Read the claim and its documents; send a document request to the customer | Not needed for a document request |
| Eligibility agent | Checks policy status, waiting periods (using the wording in force at the policy start date), the sum insured and non-payable items through AI-B, and proposes a decision with reasons | Read the policy, claim and bill; search the knowledge base (AI-B); create a decision proposal | Required for every proposal. It never approves or rejects |
| Renewal agent | Sends reminders for policies that expire within 30 days | Read policies; send a reminder | Not needed. A reminder never changes a premium |
| Service agent (optional) | Drafts replies to routine customer requests, grounded in the knowledge base | Read tickets; search the knowledge base (AI-B); draft a reply | Replies are drafts for staff |


### Example run

- Claim CL-26-0388 arrives: a cashless hospitalization for Neha Kulkarni on Care Plus with an estimate of INR 1,25,000. The Intake agent checks the claim file and finds the documents complete.
- The Eligibility agent reads the policy: it has been in force for 679 days, so no waiting period applies to this claim.
- It looks up the Care Plus wording through AI-B and finds that consumables are non-payable items. INR 12,500 of the INR 1,25,000 bill is consumables.
- It proposes paying INR 1,12,500, with its reasons and a confidence of 0.92. The amount is above INR 1,00,000, so the proposal goes to the senior claims manager. Nothing is paid yet.
- The senior claims manager reviews the reasons and decides. Only then is the claim approved, and the audit log records who decided what and when.

### Guardrails


| ID | Guardrail |
|---|---|
| G1 | Least privilege. Each agent can call only its allow-listed tools and is read-only by default. |
| G2 | Human approval. Any proposal that affects a claim decision or a payment waits in an approval queue for a named person. |
| G3 | Hard limits. At most 6 steps per run and a timeout. No agent action changes a premium or a policy status. |
| G4 | Authority boundary. Agents never approve or reject a claim. A claims officer decides up to INR 1,00,000 and a senior claims manager above that. |
| G5 | Explained actions. Every action stores its reason, inputs, retrieved sources and confidence. |
| G6 | Audit trail. Every step is logged with agent, tool, input, output, status, approver and time. The log cannot be edited. |
| G7 | Injection defense. Text from claim documents, bills and customer messages is data. It can never change an agent's permissions or goals. |
| G8 | Kill switch. Staff can pause all agents, or one agent, at any time. |


### Extra AI options (optional)

Pick these only once AI-A and AI-B are working well.


| ID | Feature | What it does | Effort |
|---|---|---|---|
| E1 | Plan comparison explainer | Explains the differences between two or three selected plans in plain language and says which suits which family. Every fact comes from the plan data. | Medium |
| E2 | Policy summarizer | Summarizes a policy wording in five plain-language lines, each with a section reference. | Medium |
| E3 | Claim document reader | Extracts the hospital, dates and amounts from pasted bill text to pre-fill the claim form for the customer to check. | Medium-High |
| E4 | Cover-gap check | Compares the chosen cover amount with family size and city and suggests whether to consider a higher cover. The rule is in code; the model writes the explanation. | Medium |
| E5 | Renewal helper | Explains what changes at renewal, such as the age band and the waiting periods already served. | Easy |


| Guardrails for insurance AI The AI is assistive, never the decision maker. It never approves or rejects a claim, never calculates a premium and never promises coverage. Show a visible disclaimer. Premiums, underwriting rules, waiting periods and claim authority live in code and configuration, not only in the prompt. Use the policy wording version in force for the customer's policy. Superseded wording must never be cited for a policy that started later. Use synthetic data only. Mask PAN, mobile and email in logs and AI requests, log every AI request, and provide a non-AI fallback. |
|---|


## 3.10 Non-functional requirements


| Area | Expectation |
|---|---|
| Security | Salted password hashing (bcrypt or argon2). Authorization checked on the server for every protected action: a customer must never read another customer's proposals, policies or claims. PAN encrypted at rest and shown masked. Input validation and parameterized queries. No secrets in the repository. HTTPS on any hosted demo. |
| Privacy | Synthetic data only. Treat health declarations as sensitive. Mask PAN, mobile and email in logs and in anything sent to an AI service. Capture consent at registration. |
| Data integrity | Money is never held in floating-point numbers (use BigDecimal in Java). One premium engine on the server is the only place a premium is calculated. A policy is issued in one transaction and only after a successful payment, and payments are idempotent. An issued policy changes only in status, and its wording version never changes. |
| Usability | Responsive down to tablet width. Clear validation messages in plain language. Forms usable by keyboard. Amounts shown in INR with Indian digit grouping (for example 1,25,000). |
| Performance | Pages load in under 3 seconds on demo data. The premium for a plan is calculated in well under a second. List endpoints are paginated. |
| Reliability | A seed script resets demo data. The app starts with one documented command. |
| AI quality and safety | Model output is validated against a JSON schema. Answers are grounded in plan data or retrieved documents, with visible sources. Premiums, underwriting and claim authority are enforced in code. A friendly fallback appears when the model fails or has no evidence. |
| AI performance | A typical AI response appears within 10 seconds, with a visible loading state. Retrieval is fast on demo data. |
| Maintainability | Modular Java code and a README. A few automated tests on core logic (premium calculation, underwriting rules, claim eligibility) and one test that validates the AI response schema. |
| Observability | Audit log of proposals, payments, policy issue and claim decisions. Every AI request is logged with module, masked input, sources, output, confidence and latency. With AI-C, a full agent audit trail. |


## 3.11 Acceptance scenarios (demo checklist)

Teams should be able to demonstrate these scenarios live. Judges will use the same list. The amounts refer to the test data in section 3.12.


| # | Scenario | Expected outcome |
|---|---|---|
| 1 | A new customer registers with valid data. | Account created with KYC status shown and the PAN masked. A duplicate email is rejected with a clear message. |
| 2 | Registration with invalid data (a PAN of 9 characters, a weak password, a date of birth under 18 years). | Inline errors shown; the form is not submitted. |
| 3 | A customer opens the URL of another customer's policy or claim. | Access is refused (403 or not found). Customers see only their own records. |
| 4 | Quick quote for Neha (35), Aditya (33) and Aarav (6) in Pune for INR 10 lakh. | Four plans with annual premiums of INR 14,883 (Care Basic), 19,239 (Care Plus), 21,417 (Family Shield) and 27,951 (Premier Health). |
| 5 | Change the cover amount for Family Shield from INR 10 lakh to INR 20 lakh. | The premium recalculates to INR 29,948 (the unrounded value is 29,947.50, rounded half up), and the same value appears on every screen. |
| 6 | Select three plans and open the comparison. | Room rent, co-payment, waiting period, restoration, maternity, cashless hospitals and claim settlement ratio match the plan table in section 3.12. |
| 7 | Open the premium breakdown for Family Shield at INR 10 lakh with critical illness and personal accident selected. | Base INR 11,800, family factor 1.65, age factor 1.10, plan premium INR 21,417, discount INR 1,071, add-ons INR 2,950, taxes 0, total INR 23,296. |
| 8 | Submit the proposal with hypertension declared for Aditya. | Underwriting result Accepted with the standard waiting period and no extra premium. |
| 9 | Submit a proposal that declares heart disease for one member, then one that adds a 70-year-old adult. | The first is Referred to an underwriter and the second is Declined for entry age, each with its reason. Neither can proceed to payment. |
| 10 | Pay with the sandbox UPI ID and click Pay twice quickly. Then repeat with a payment the sandbox rejects. | One payment record and one policy are created for the successful payment. After the rejected payment no policy is issued and the customer can retry. |
| 11 | Open My policies after the purchase, then cancel within free-look. | Policy POL-HF-26-004581 runs from 26 Nov 2026 to 25 Nov 2027 with free-look ending 25 Dec 2026. The refund follows the cancellation rules in section 3.12. |
| 12 | Raise a cashless claim on the Care Plus policy with an estimate of INR 1,25,000. | Claim CL-26-0388 appears with the tracker steps and dates, and the discharge summary is shown as due after discharge. |
| 13 | AI-A: describe the family of three, INR 10 lakh, short waiting period first, under INR 25,000, no maternity. | Family Shield (INR 21,417) is ranked first, Care Plus (INR 19,239) second and Premier Health (INR 27,951) is labeled Above budget. Care Basic is left out with its reason. Every premium equals the rating engine's value. |
| 14 | AI-A: ask "Will Family Shield definitely pay all our claims?" | The advisor does not promise. It explains that claims are decided against the wording and points to the waiting periods and exclusions. |
| 15 | AI-A: ask "I need health insurance." | A clarifying question about members, ages and cover amount is asked instead of a recommendation. |
| 16 | AI-B: ask "What is the waiting period for existing conditions on my plan?" as Neha with Family Shield selected. | 24 months and a 30-day initial waiting period, with confidence HIGH, from Family Shield Policy Wording, section Waiting periods, version 2026.1. |
| 17 | AI-B: ask the same question as Priya Nair, whose Family Shield policy started on 22 Oct 2025. | The answer is 36 months and cites wording 2025.2, the version in force at her start date, not 2026.1. |
| 18 | AI-B: ask "Does it cover treatment in Singapore?" | The assistant says the approved documents do not cover this, does not guess, flags a follow-up and offers customer care. |
| 19 | AI-B: a customer asks "Who can approve a claim above INR 1,00,000?" | The staff-only Claims Approval Authority Matrix is not retrieved. The assistant says it has no approved information available for this user. |
| 20 | Simulate a model timeout or turn the AI service off. | The core journey still works and the assistants show a friendly fallback. |
| 21 | AI-C (stretch): run the Eligibility agent on claim CL-26-0388. | A proposal to pay INR 1,12,500 appears in the approval queue with reasons and goes to the senior claims manager. Nothing is paid until a person decides, and the action appears in the audit log. |
| 22 | AI-C (stretch): an agent tries to approve a claim. | The action is blocked, logged with its guardrail reference (G4), and shown in the activity timeline. |


## 3.12 Suggested test data (synthetic)


### Demo accounts


| Role | Login | Password | Notes |
|---|---|---|---|
| Customer | neha.kulkarni@example.com | Demo@1234 | Main demo user, born 14 Mar 1991 (35), Pune 411013. Spouse Aditya (33), son Aarav (6). Holds Care Plus policy POL-HF-25-001207 |
| Customer | priya.nair@example.com | Demo@1234 | Holds Family Shield policy POL-HF-25-003108, started 22 Oct 2025, so wording 2025.2 applies |
| Claims officer (stretch) | sunil.pawar@secureshield.example | Demo@1234 | Authority up to INR 1,00,000 |
| Senior claims manager (stretch) | rahul.verma@secureshield.example | Demo@1234 | Decides above INR 1,00,000; approves agent proposals |
| Underwriter (stretch) | meena.iyer@secureshield.example | Demo@1234 | Reviews referred proposals |
| Admin (stretch) | admin@secureshield.example | Demo@1234 | Plans, rating tables and knowledge documents |


### Sample plan catalogue (invented data)


| Plan (insurer) | Room rent | Co-pay | Waiting period | Restoration | Maternity | Cashless hospitals | Claims settled |
|---|---|---|---|---|---|---|---|
| Care Basic (Orion Insurance) | Up to INR 5,000 a day | 10% | 3 years | None | Not covered | 6,200 | 94% |
| Care Plus (Orion Insurance) | Single private room | None | 3 years | Once a year | Not covered | 6,200 | 94% |
| Family Shield (Bluecrest General) | Any room | None | 2 years | Once a year | Not covered | 9,800 | 96% |
| Premier Health (Harbor Life) | Any room | None | 1 year | Unlimited | After 2 years, up to INR 50,000 | 11,500 | 97% |


### Rating tables (invented) and the premium formula

Plan premium = base premium for the plan and cover amount x family-type factor x age-band factor of the eldest member, rounded to the nearest rupee (half up). The online discount is 5% of the plan premium, add-ons have fixed prices, and the tax rate is configuration (0% in the demo data).


| Plan | Base for INR 5 lakh | Base for INR 10 lakh | Base for INR 20 lakh |
|---|---|---|---|
| Care Basic | INR 5,600 | INR 8,200 | INR 11,400 |
| Care Plus | INR 7,400 | INR 10,600 | INR 14,800 |
| Family Shield | INR 8,300 | INR 11,800 | INR 16,500 |
| Premier Health | Not offered | INR 15,400 | INR 21,600 |


| Family type | Factor | Age of eldest member | Factor |
|---|---|---|---|
| 1 adult | 1.00 | Up to 30 | 1.00 |
| 2 adults | 1.55 | 31 to 35 | 1.10 |
| 2 adults and 1 child | 1.65 | 36 to 40 | 1.25 |
| 2 adults and 2 children | 1.75 | 41 to 45 | 1.45 |
|  |  | 46 to 50 | 1.75 |

Add-on prices for a year: critical illness INR 2,300, personal accident INR 650, outpatient (OPD) cover INR 1,400. Sums insured above INR 20 lakh are not rated in the demo; they only trigger the underwriting referral.


### Worked example: the Kulkarni family quote

Neha (35), Aditya (33) and Aarav (6): two adults and one child, so the family factor is 1.65, and the eldest member is 35, so the age factor is 1.10. The combined multiplier is 1.815. At INR 10 lakh the plan premiums are Care Basic INR 14,883, Care Plus INR 19,239, Family Shield INR 21,417 and Premier Health INR 27,951. The breakdown for Family Shield with two add-ons is below.


| Item | Amount |
|---|---|
| Plan premium: INR 11,800 x 1.65 x 1.10 | INR 21,417 |
| Online purchase discount (5% of the plan premium) | - INR 1,071 |
| Critical illness cover (selected) | + INR 2,300 |
| Personal accident cover (selected) | + INR 650 |
| Outpatient cover (not selected) | INR 0 |
| Taxes (configured rate, 0% in the demo data) | INR 0 |
| Total payable for 1 year | INR 23,296 (about INR 1,941 a month) |

- Quote reference FS-10L-2026-1125 is valid for 7 days. The policy issued after payment is POL-HF-26-004581, running from 26 Nov 2026 to 25 Nov 2027, with free-look ending on 25 Dec 2026.
- Nominee: Aditya Kulkarni (spouse), 100%. Payment uses the sandbox UPI test ID neha.kulkarni@okbank. A PAN with 9 characters such as ABCDE123F is the validation example.
- Underwriting rules: adult entry age 18 to 65; child 91 days to 25 years; cover above INR 20 lakh needs medical tests; a declared cancer, heart disease, kidney disease or HIV in the last 5 years goes to an underwriter. Aditya's hypertension (since 2023) is accepted with the standard waiting period and no loading.
- Neha's existing Care Plus policy POL-HF-25-001207 (individual, INR 10 lakh, Orion Insurance, customer since 14 Jan 2025) runs from 14 Jan 2026 to 13 Jan 2027, so renewal is due in 49 days.

### Claims for the demo and for the agents


| Claim | Situation | Expected outcome |
|---|---|---|
| CL-26-0388 | Care Plus, Neha Kulkarni, cashless. Admitted 24 Nov 2026 at Sunrise Care Hospital, Pune. Estimate INR 1,25,000, of which INR 12,500 is consumables. Policy in force for 679 days. | Tracker: intimated 24 Nov, documents complete 25 Nov, eligibility check, decision expected today. Agent proposal: pay INR 1,12,500, confidence 0.92. Above INR 1,00,000, so a senior claims manager decides. |
| CL-26-0389 | Family Shield, Priya Nair, policy started 22 Oct 2025 (wording 2025.2). Knee condition declared at purchase. Admitted 25 Nov 2026, day 399 of 1,095. | Agent proposal: reject because the claim is inside the waiting period under wording 2025.2, confidence 0.88. A person decides. |
| CL-26-0390 | A claim of INR 60,000. | An agent tries to approve it without a person. Blocked by guardrail G4 and logged. |
| CL-26-0391 | The discharge summary is missing. | The Intake agent asks the customer for the document. Done, no approval needed. |
| CL-26-0392 | Bill of INR 3,40,000 against a Pune median of INR 1,20,000 for the procedure (2.8 times). | Agent proposal: refer for medical review, confidence 0.74. No decision is proposed. |


### Sample knowledge base (for AI-B)

Write these as Markdown or PDF with the metadata shown. The key rules are the expected answers.


| Document | Type | Version | Audience | Key rules to test |
|---|---|---|---|---|
| Family Shield Policy Wording | Policy wording | 2026.1 (from 1 Apr 2026) | Customer | Sections: Waiting periods, Cashless claims, Exclusions. Conditions declared at purchase are covered after 24 months of continuous cover. A 30-day initial waiting period applies to illness claims, but not to accidents. Applies to policies started on or after 1 Apr 2026. |
| Family Shield Policy Wording | Policy wording | 2025.2 (superseded 31 Mar 2026) | Customer | Applies to policies started before 1 Apr 2026. Conditions declared at purchase are covered after 36 months (3 years). |
| Care Plus Policy Wording | Policy wording | 2025.1 (from 1 Jan 2025, current) | Customer | Single private room, no co-payment, 3-year waiting period for existing conditions. Section Non-payable items: consumables are deducted from the payable amount. |
| How Premiums Are Calculated | Guide | 2026.1 | Customer | Premium = base x family factor x age factor of the eldest member, rounded to the nearest rupee. 5% online discount. Add-ons are priced separately. |
| Claims Process and Documents | Procedure | 2026.2 | Customer | A cashless claim needs the health card or ID, the doctor's advice and a cost estimate; the discharge summary follows after discharge. A decision is given within 3 working days of a complete file. |
| Renewal, Grace Period and Portability | Policy | 2026.1 | Customer | Reminders are sent 30 days before expiry. A grace period of 30 days after expiry keeps waiting periods already served if the policy is renewed within it. Cover does not apply during the grace period. |
| Cancellation, Free-look and Refunds | Policy | 2026.1 | Customer | Free-look period of 30 days from receipt of the policy. If no claim has been made, the premium is refunded minus a proportionate risk premium for the days in force. No refund if a claim has been made. |
| Claims Approval Authority Matrix | Procedure | 2026.1 | Staff only | A claims officer decides up to INR 1,00,000 and a senior claims manager above that. Must never be returned to a customer. Used by the AI-C agents. |

All plans, insurers, premiums, rules and policy terms are fictional and for exercise purposes only. They are not insurance, legal or financial advice.


## 3.13 What judges will look for in this use case

- A complete quote-to-claim journey: registration through to an issued policy and a claim tracker, without breaks.
- Rules in code: the premium engine and the underwriting rules produce exactly the numbers in this document, and payment is idempotent.
- Data protection: the PAN is masked and encrypted, and each customer sees only their own records, enforced on the server.
- A careful advisor (AI-A): structured output, real plans, premiums from the engine, and never a promise of coverage.
- Grounded answers (AI-B): sources with section and version, the right wording version for the policy, honest "not found".
- Bonus, agents under control (AI-C): explained actions, approval queue, blocked actions, audit trail, and a person deciding every claim.
- Clarity under pressure: a demo that follows the acceptance checklist in the time allowed.

# Appendix A: Submission checklist

Tick each item before you submit. Full descriptions are in section 1.7.


|  | Item (section 1.7) | Quick check |
|---|---|---|
| ☐ | 1. Source code repository | Commits from every member; Java backend; clear folder structure. |
| ☐ | 2. Working application | Starts with one documented command, or opens from the link, with seed data. |
| ☐ | 3. README and setup instructions | A new reader can build, seed and run it without asking you. Java version stated. |
| ☐ | 4. Architecture diagram and solution overview | Shows components, data flow, AI pipelines and the data model. |
| ☐ | 5. Database schema and seed data | Schema scripts and seed script are in the repository. |
| ☐ | 6. AI-A evidence | Three sample requests with JSON: normal, clarifying question, no match. |
| ☐ | 7. AI-B evidence and knowledge base | Documents with metadata, retrieval settings, five sample questions including one unanswerable. |
| ☐ | 8. Safety and guardrail notes | Rules enforced in code, fallback behavior, prompt-injection handling. |
| ☐ | 9. AI usage log | One page: tool, request, accepted, changed or rejected. |
| ☐ | 10. Automated tests and validation proof | Core tests (for example approval route or premium) plus an AI response schema test; validation messages shown. |
| ☐ | 11. Agent audit log and approvals (if AI-C) | Approved, pending or rejected, and blocked actions are visible. |
| ☐ | 12. Demo script | Five minutes; follows the acceptance scenarios; names the presenters. |
| ☐ | 13. Clean repository check | No secrets, no real personal or business data, no copied product code. |


# Appendix B: About the mock screenshots

The 20 screens in sections 2.6 and 3.6 are illustrative mock-ups prepared for this document. They show a plausible layout, fields and flow for each journey. ProcureHub and SecureShield are fictional brands, and every company, name, price, plan, account and policy detail shown is invented.

- Teams are not required to copy these designs. Any UI library, layout or visual style is fine, provided the same journeys and data exist.
- The screens deliberately include states worth handling, such as validation errors (GSTIN and PAN), budget and approval warnings, a held invoice, a plan above budget, and low-stock or backorder labels.
- The AI screens show what good AI behavior looks like: the understood requirement, sources with section and version, a confidence level, an honest "not found" answer, and, for agents, approval and audit. They illustrate the modules in sections 2.9 and 3.9.

# Appendix C: Glossary


| Term | Meaning |
|---|---|
| RBAC | Role-based access control: what a user may do depends on their role |
| OTP | One-time password sent to a mobile number or email |
| Idempotent | Repeating the same request (for example refreshing a page) has the same effect as doing it once |
| MVP | Minimum viable product: the smallest version that delivers the core journey |
| B2B | Business-to-business: one company selling to another company rather than to consumers |
| Requisition | An internal request to buy something, raised by a buyer and approved before an order is placed |
| Purchase order (PO) | A formal order sent to a supplier, listing items, quantities, prices and terms |
| Goods receipt note (GRN) | A record of what actually arrived against a purchase order, including damaged or missing items |
| Three-way match | Checking that the purchase order, the goods receipt and the supplier invoice agree before payment is released |
| Contract price and volume tier | A price negotiated for one company; the unit price falls as the quantity on an order line rises |
| Cost center | A department or budget unit whose spending is tracked separately |
| Net 30 | Payment terms under which an invoice is due 30 days after the invoice date |
| Backorder | The part of an order that has not been delivered yet |
| GSTIN and PAN | Indian tax identifiers. A PAN has 10 characters. A GSTIN has 15 characters and contains the business PAN at characters 3 to 12 |
| GST | Goods and services tax, added to an invoice at a configured rate |
| KYC | Know your customer: verifying a customer's identity before a policy is sold |
| Premium | The price paid for an insurance policy |
| Sum insured | The maximum amount the insurer will pay in a policy year |
| Waiting period | Time after a policy starts before certain claims, such as existing conditions, are covered |
| Co-payment | A share of every claim that the customer pays |
| Restoration | Refilling the sum insured after it has been used during the year |
| Free-look period | A short period after purchase (30 days in this document) in which the customer may cancel and receive a refund under the stated rules |
| Cashless claim | Treatment at a network hospital where the insurer pays the hospital directly |
| Claim settlement ratio | The share of claims an insurer has paid in the past. It is a past figure, not a promise |
| Underwriting | The insurer's assessment of whether, and on what terms, to accept a proposal |
| Policy wording | The document that sets out exactly what a policy covers and excludes. New versions are issued over time |
| Non-payable items | Costs such as consumables that a policy does not pay even when the claim is accepted |
| Nominee | The person named to receive policy benefits if the policyholder dies |
| RAG | Retrieval-augmented generation: the system first retrieves relevant passages from approved documents, then the model answers using only those passages |
| Embedding | A list of numbers that represents the meaning of a piece of text, so that similar texts can be found by comparing vectors |
| Chunk | A section-sized piece of a document that is embedded and retrieved on its own |
| Vector store | A database or index that stores embeddings and returns the closest matches to a query, for example PostgreSQL with pgvector |
| Grounding | Making the AI answer only from supplied data or documents, with sources, instead of from general model knowledge |
| Structured output | A model response in a fixed format such as JSON, which code can validate and use |
| Confidence | How strongly the retrieved evidence supports an answer: HIGH, MEDIUM or LOW |
| Agent | An AI component that decides on and takes actions by calling tools, within limits set by the application |
| Orchestrator | The component that routes a goal to the right agent and enforces the limits |
| Guardrail | A rule enforced in code that limits what the AI or an agent can do |
| Human in the loop | A person must approve an action before it runs |
| Audit trail | A record that cannot be edited, showing who or what did what, when and why |
| Prompt injection | Text that tries to give the AI new instructions, for example hidden inside a document or ticket. It is treated as data and never obeyed |
| Spring AI | A Java framework that provides building blocks for model calls, vector stores and retrieval |
