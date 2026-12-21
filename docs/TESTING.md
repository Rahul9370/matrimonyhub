# MatrimonyHub — Testing Guide

## 1. Test Suites

| Suite | Location | Tooling | Purpose |
| --- | --- | --- | --- |
| Backend Unit & Security Regression | `tests/unit/test_security_and_api.py` | `pytest`, `pytest-django`, DRF `APIClient` | Adult-age registration validation, registration/login serializer serialization, private photo/contact gating, mutual-interest messaging enforcement, block revocation, admin RBAC, upload validation |
| End-to-End Browser & Negative Security | `tests/e2e/test_matrimonyhub_e2e.py` | `pytest-playwright`, Chromium | Full multi-user browser journeys across landing, registration, login, profile wizard, photo upload, search/filters, shortlisting, interest acceptance, messaging, admin console, mobile responsiveness (`390x844`), and non-admin privilege checks |
| Frontend Static Checks | `frontend/` | `tsc`, `eslint`, `vite build` | Strict TypeScript compilation, zero-warning linting, production bundle verification |

## 2. Running Tests Locally

### Unit & Security Regression Tests
```bash
DJANGO_DEBUG=True .venv/bin/pytest tests/unit
```

### Playwright E2E Browser Tests
Ensure Chromium is installed (`.venv/bin/playwright install chromium`) and run:
```bash
DJANGO_DEBUG=True .venv/bin/pytest tests/e2e/test_matrimonyhub_e2e.py -v
```
The E2E fixture automatically boots an isolated Django SQLite backend on `127.0.0.1:8000` (with migrations and `seed_demo_data`) and the Vite frontend on `127.0.0.1:5173`, runs the full multi-user browser journey, captures verification screenshots under `test-results/e2e-screenshots/`, and cleans up the temporary SQLite database on teardown.

### Frontend Checks
```bash
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```
