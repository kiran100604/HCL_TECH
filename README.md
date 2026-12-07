# SecureShield Insurance Marketplace

HCLTech AI Commerce Hackathon, Use Case 2. Quote → KYC → compare → transparent premium → proposal and
underwriting → idempotent payment → policy → claim tracking, with an AI plan advisor (AI-A) and a grounded
knowledge assistant (AI-B). All data is synthetic.

| | |
|---|---|
| Backend | Python 3.11, FastAPI, PostgreSQL 16 + pgvector (see `docs/CONTRACT.md` §2) |
| Frontend | React 19 + Vite + TypeScript (`frontend/`) |
| Design | `docs/SOLUTION_DESIGN.html`, contract `docs/CONTRACT.md`, problem statement `docs/SPEC.md` |

## Prerequisites

- Docker Desktop (for Postgres + pgvector)
- Python 3.11+ and Node 20+

## Run (development)

```powershell
copy .env.example .env                       # then edit secrets if needed
docker compose up -d db                      # Postgres on localhost:5433, schema + reference data loaded
python -m venv .venv                         # once
.venv\Scripts\python -m pip install -r backend\requirements.txt
cd backend
..\.venv\Scripts\python -m uvicorn app.main:app --port 8080 --reload
```

API: http://localhost:8080/api, interactive docs at http://localhost:8080/docs.

Frontend, in a second terminal: `cd frontend; npm install; npm run dev` (http://localhost:5173).

AI: works without a key using rules and local document search. Set `AI_API_KEY` in `.env` to use a model.

Reset all demo data: `docker compose down -v; docker compose up -d db`.

## Tests

```powershell
cd backend
..\.venv\Scripts\python -m pytest
```

Engine tests (rating) need no database. API tests run against the database and are skipped if it isn't up.

## Folder map

```
backend/   app/ (FastAPI modules), db/ (01_schema, 02_reference, 03_seed .sql), tests/
frontend/  React app
knowledge/ approved documents for AI-B (Markdown with front matter) + eval set
scripts/   smoke, eval and measurement scripts (Node)
docs/      design, contract, spec, evidence
```

## Demo accounts

Password `Demo@1234` for every account; one-click logins at http://localhost:5173/demo. See `docs/DEMO_SCRIPT.md`.
