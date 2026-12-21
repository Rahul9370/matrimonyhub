# MatrimonyHub — Security Audit & Remediation Report

**Audit Date:** December 21, 2026  
**Audited Scope:** `backend/`, `frontend/src/`, `backend/requirements.txt`, `frontend/package.json`

## 1. Automated Tools Executed

- `bandit -r backend -x '*/migrations/*'` — 0 High, 0 Medium, 3 Low (informational only: `DEBUG`-guarded local fallback `SECRET_KEY`, rate-limit string `"5/hour"`, synthetic demo seed password).
- `pip-audit -r backend/requirements.txt` — Initial audit identified 84 CVEs across 3 pinned packages (`djangorestframework 3.16.1`, `pillow 12.1.1`, `python-dotenv 1.1.1`). After remediation, `pip-audit` reported **0 known vulnerabilities**.
- `npm audit --prefix frontend` — **0 vulnerabilities**.
- `ruff check backend tests` — Fixed unused import in `backend/matchmaking/services.py`; **0 lint errors**.
- CodeRabbit GitHub App — `.coderabbit.yaml` is configured, but the CodeRabbit GitHub App is not installed on `Rahul9370/matrimonyhub` (`docs/DEVELOPMENT_WORKFLOW.md`), so automated reviews ran locally via `bandit`, `pip-audit`, `npm audit`, `ruff`, `eslint`, and security regression tests.

## 2. Findings & Verified Remediations

### Finding 1: Vulnerable Upper-Bounded Backend Dependencies (`pip-audit`)
- **Vulnerable Component:** `backend/requirements.txt` (`djangorestframework<3.17`, `Pillow<12.2`, `python-dotenv<1.2`).
- **Root Cause:** Conservative upper pins prevented installation of security patch releases.
- **Impact:** Exposed serializer/image parsing/dotenv handling to known CVEs.
- **Permanent Fix:** Updated version bounds to `djangorestframework>=3.18.2,<3.19`, `Pillow>=13.0,<13.1`, and `python-dotenv>=1.2.2,<1.3`.
- **Verification:** `pip-audit -r backend/requirements.txt` reports `No known vulnerabilities found`.

### Finding 2: Unauthenticated Access to `REGISTERED_USERS` Photos
- **Vulnerable Component:** `backend/profiles/services.py` (`can_view_photo`).
- **Root Cause:** When `photo_visibility == REGISTERED_USERS`, the final fallback returned `True` even when `request.user` was anonymous.
- **Impact:** Unauthenticated callers could fetch profile photographs marked for "Registered Members" directly from `/api/v1/profiles/photos/<photo_id>/image/`.
- **Permanent Fix:** Updated `can_view_photo` to return `is_auth` for `REGISTERED_USERS`, requiring an authenticated active account. Paired with `ProtectedImage` in React (`frontend/src/components/ProtectedImage.tsx`) to stream private images via `Authorization: Bearer` headers without leaking tokens in URLs.
- **Regression Test:** `tests/unit/test_security_and_api.py::test_private_photo_and_contact_gating` and `tests/e2e/test_matrimonyhub_e2e.py`.

### Finding 3: DRF `UserSummarySerializer` Assertion Failure on Auth Endpoints
- **Vulnerable Component:** `backend/accounts/serializers.py` (`UserSummarySerializer`).
- **Root Cause:** Redundant `source="minimum_marriageable_age"` and `source="meets_marriageable_age"` keyword arguments matched the field names, causing DRF 3.18+ to raise `AssertionError` (`500 Internal Server Error`) on `/auth/register/`, `/auth/login/`, `/auth/refresh/`, and `/auth/me/`.
- **Impact:** Registration and login endpoints failed during end-to-end integration.
- **Permanent Fix:** Removed redundant `source=` arguments in `UserSummarySerializer`.
- **Regression Test:** `tests/unit/test_security_and_api.py::test_valid_registration_and_login_flow` and `tests/e2e/test_matrimonyhub_e2e.py`.

## 3. Security Controls Verified

- Short-lived JWT access tokens stored strictly in JavaScript memory (`apiClient.ts`); refresh tokens stored in `HttpOnly`, `SameSite=Lax` cookies with rotation and blacklisting on logout.
- Zero `localStorage` token storage and zero `dangerouslySetInnerHTML` usage across `frontend/src/`.
- Contact details withheld until mutual `ACCEPTED` interest when `contact_visibility == ACCEPTED_INTERESTS`.
- Messaging strictly gated on mutual `ACCEPTED` interest and absence of blocks.
- Admin routes (`/admin` UI and `/api/v1/admin/*` endpoints) strictly restricted to active `ADMIN` accounts (`403 Forbidden` for standard users).
