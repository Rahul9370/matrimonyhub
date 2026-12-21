# MatrimonyHub

A secure, privacy-first Indian Matrimony and Marriage Bureau web application built with **React + TypeScript + Vite** and **Python + Django REST Framework + PostgreSQL**.

## Key Capabilities

- **Privacy-First Profiles**: Granular visibility controls (`REGISTERED_USERS`, `MATCHES_ONLY`, `ACCEPTED_INTERESTS`, `HIDDEN`) for profiles, photographs, and contact information.
- **Permission-Gated Private Media**: Uploaded photos are validated with Pillow, stripped of EXIF metadata, stored outside public static roots, and streamed via Bearer-authorized endpoints.
- **Transparent Matchmaking & Search**: Explainable weighted compatibility scoring across age, height, location, education, profession, diet, and optional community preferences.
- **Mutual-Consent Interactions & Messaging**: Interest requests (`PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED`), shortlisting, blocking, safety reporting, and messaging unlocked exclusively after mutual acceptance.
- **Role-Based Moderation Console**: Dedicated administrator dashboard for profile moderation, report resolution, account suspension/activation, and audit logging.

## Project Structure

- `backend/` — Modular Django 5 + DRF API (`accounts`, `profiles`, `preferences`, `matchmaking`, `interactions`, `messaging`, `notifications`, `administration`)
- `frontend/` — React 18 + TypeScript + Vite SPA
- `tests/` — Pytest unit/security tests and Playwright end-to-end browser suite
- `docs/` — Architecture, database design, API docs, testing, security audit, and collaboration workflow

## Quick Start (Local Development)

### 1. Environment Setup
```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements-dev.txt
npm ci --prefix frontend
```

### 2. Run Backend (SQLite Dev or Docker PostgreSQL)
```bash
cp .env.example .env
DJANGO_DEBUG=True .venv/bin/python backend/manage.py migrate
DJANGO_DEBUG=True .venv/bin/python backend/manage.py seed_demo_data
DJANGO_DEBUG=True .venv/bin/python backend/manage.py runserver 127.0.0.1:8000
```

### 3. Run Frontend
```bash
npm --prefix frontend run dev
```
Open `http://127.0.0.1:5173`.

## Verification Commands

- Frontend checks: `npm --prefix frontend run typecheck && npm --prefix frontend run lint && npm --prefix frontend run build`
- Backend checks & unit security tests: `DJANGO_DEBUG=True .venv/bin/pytest tests/unit`
- Playwright E2E suite: `DJANGO_DEBUG=True .venv/bin/pytest tests/e2e/test_matrimonyhub_e2e.py -v`
- Security checks: `.venv/bin/bandit -r backend -x '*/migrations/*' -ll` and `.venv/bin/pip-audit -r backend/requirements.txt` and `npm audit --prefix frontend`
