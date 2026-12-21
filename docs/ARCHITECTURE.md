# MatrimonyHub — System Architecture

## 1. Overview

**MatrimonyHub** is an original, privacy-focused Indian Matrimony and Marriage Bureau web application built with a **React + TypeScript + Vite** frontend and a **Python + Django + Django REST Framework** backend backed by **PostgreSQL** (with SQLite supported for lightweight unit testing).

The platform name and branding are configurable via environment variables (`VITE_APP_NAME`, `APP_BRAND_NAME`).

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    User["Browser / Mobile User"] -->|"HTTPS"| FE["React + TypeScript SPA (Vite)"]
    FE -->|"REST JSON / Cookies (Axios)"| API["Django REST Framework API (/api/v1/)"]

    subgraph Backend["Django Modular Backend"]
        Accounts["accounts\n(Auth, JWT, Audit)"]
        Profiles["profiles\n(Biodata, Photos, Privacy)"]
        Preferences["preferences\n(Partner Criteria)"]
        Matchmaking["matchmaking\n(Rule-Based Scoring & Search)"]
        Interactions["interactions\n(Interests, Shortlist, Block, Report)"]
        Messaging["messaging\n(Mutual-Consent Chat)"]
        Notifications["notifications\n(In-App Alerts)"]
        Admin["administration\n(Moderation, Stats, Reports)"]
    end

    API --> Accounts
    API --> Profiles
    API --> Preferences
    API --> Matchmaking
    API --> Interactions
    API --> Messaging
    API --> Notifications
    API --> Admin

    Backend --> ORM["Django ORM"]
    ORM --> DB[("PostgreSQL (Prod / Docker)\nSQLite (Unit Tests)")]
    Profiles --> Storage["Private Media Storage\n(Permission-Gated Photo Endpoint)"]
```

---

## 3. Frontend Architecture (`frontend/`)

- **Framework:** React 18+, TypeScript, Vite, React Router.
- **HTTP Layer:** Centralized Axios client (`src/services/apiClient.ts`) with:
  - `withCredentials: true` for `HttpOnly` refresh-token cookies.
  - In-memory short-lived JWT access token attachment via request interceptor.
  - Transparent single-flight token refresh on `401 Unauthorized` responses.
  - Global error normalization (never exposing raw stack traces).
- **State & Context:** `AuthContext` (`src/context/AuthContext.tsx`) managing authenticated user session, role (`USER` / `ADMIN`), profile summary, and clean logout.
- **UI & Design System:**
  - Warm editorial matrimony palette (deep maroon primary, saffron-gold accent, ivory surfaces, high-contrast slate typography).
  - Mobile-first responsive layouts verified across desktop, tablet, and mobile viewports.
  - Reusable components: `Header`, `Footer`, `ProfileCard`, `FilterSidebar`, `Modal`, `ConfirmDialog`, `NotificationBell`, `LoadingSpinner`, `EmptyState`, `ErrorBoundary`.
- **Two Runtime Modes:**
  - **Mode B (Full-Stack, default):** All flows backed by live Django REST APIs.
  - **Mode A (GitHub Pages Static Demo):** Activated only when `VITE_DEMO_MODE=true` for non-commercial static preview using synthetic profiles only.

---

## 4. Backend Architecture (`backend/`)

Separated into 8 cohesive Django apps:

1. **`accounts`**: Custom `User` model (UUID primary key, email + normalized mobile login, `role`, `account_status`), registration with adult-age validation, JWT login/refresh/logout with token blacklisting, password reset, and account deletion requests.
2. **`profiles`**: `MatrimonialProfile`, `ProfilePhoto`, `ProfileView` (recently viewed tracking), structured biodata (personal, education, career, family, location, lifestyle, optional horoscope), and granular privacy controls (`photo_visibility`, `contact_visibility`, `profile_visibility`, `show_community_details`).
3. **`preferences`**: `PartnerPreference` storing desired age, height, locations, education, occupations, marital status, diet, and optional community preferences.
4. **`matchmaking`**: Rule-based compatibility engine and filterable search service. Computes transparent, weighted scores with human-readable match reasons and clear disclaimers.
5. **`interactions`**: `Interest` (send, accept, reject, cancel), `ShortlistedProfile`, `BlockedProfile`, and `ReportedProfile`. Enforces block boundaries and duplicate prevention.
6. **`messaging`**: `Conversation` and `Message` restricted strictly to pairs with a mutually `ACCEPTED` interest and no active block.
7. **`notifications`**: In-app `Notification` records triggered by interests, messages, and moderation updates.
8. **`administration`**: `AuditLog` and admin-only moderation APIs for platform statistics, user suspension/reactivation, profile approval/rejection, and report investigation.

---

## 5. Authentication & Session Architecture

```mermaid
sequenceDiagram
    participant C as React SPA
    participant A as Django Auth API
    participant DB as PostgreSQL / Blacklist

    C->>A: POST /api/v1/auth/login/ (email or mobile + password)
    A->>DB: Verify credentials, active status, rate limit
    A-->>C: 200 OK { access_token (in memory), user } + Set-Cookie: refresh_token (HttpOnly, SameSite=Lax)

    C->>A: GET /api/v1/profiles/me/ (Authorization: Bearer access_token)
    A-->>C: 200 OK

    Note over C,A: On access_token expiry (401) or page reload
    C->>A: POST /api/v1/auth/refresh/ (sends HttpOnly cookie)
    A->>DB: Rotate & blacklist old refresh token
    A-->>C: 200 OK { access_token } + new Set-Cookie: refresh_token

    C->>A: POST /api/v1/auth/logout/
    A->>DB: Blacklist refresh token
    A-->>C: 200 OK + Clear-Cookie: refresh_token
```

- **Access Token:** Short-lived JWT (15 min), held strictly in JavaScript memory (not `localStorage`).
- **Refresh Token:** `HttpOnly`, `SameSite=Lax` (`Secure=True` in production HTTPS) cookie rotated and blacklisted on each use and on logout.
- **Account Age & Marriage Eligibility Policy:**
  - Minimum age `18` enforced at account registration (adult-only platform).
  - Minimum legal marriageable age check enforced before publishing a matrimonial profile (`21` for male, `18` for female, `21` for other — configurable in settings; no automatic legal-compliance claims are made without formal verification).

---

## 6. Matchmaking Formula (Rule-Based v1)

Compatibility is calculated transparently using configurable criterion weights:

$$\text{Compatibility Score} = \frac{\sum_{i \in \text{Applicable Criteria}} w_i \cdot m_i}{\sum_{i \in \text{Applicable Criteria}} w_i} \times 100$$

Where:
- $w_i$ is the configured weight for criterion $i$ (e.g., Age Range: 25, Location: 20, Education: 15, Occupation: 15, Height: 10, Lifestyle/Diet: 10, Optional Community: 5).
- $m_i \in [0, 1]$ is the match degree (exact match = 1.0, partial/near range = 0.5, mismatch = 0.0).
- Missing optional preference or target fields are excluded from the denominator (`Applicable Criteria`) rather than unfairly penalizing users.

**Important Disclaimer:** The compatibility score is a preference-alignment helper only. It is not a scientifically validated prediction and does not guarantee marriage compatibility.

---

## 7. Security & Privacy Architecture

- **Authorization & Anti-IDOR:** Object-level permission classes verify ownership or authorized relationship (`ACCEPTED` interest, non-blocked, non-suspended) on every detail, photo, interest, and message endpoint.
- **Private Contact & Photo Gating:** Phone numbers and email addresses are never serialized in public/search profile payloads and are only disclosed when privacy rules (`contact_visibility`) and mutual acceptance permit. Profile photos are served through a permission-checking Django endpoint rather than an open public media directory.
- **File Upload Hardening:** Extension allowlist (`jpg`, `jpeg`, `png`, `webp`), Pillow image signature verification + re-encoding to strip EXIF metadata, max size limit (5 MB), and UUID random filenames.
- **Abuse Controls:** Rate limiting on login, registration, password reset, interest requests, messaging, and reporting.
- **Audit Logging:** Security-relevant events (login failure/success, role changes, suspensions, profile moderation, reports) logged in `AuditLog` without storing passwords, tokens, or private message text.

---

## 8. Deployment Architecture

- **Mode A (Static Demo on GitHub Pages):** Builds `frontend/` with `VITE_DEMO_MODE=true` and deploys static assets via GitHub Actions. Contains zero secrets and zero real user data (synthetic showcase only).
- **Mode B (Full-Stack Production):**
  - Frontend static bundle served over HTTPS (CDN / Nginx / Vercel / Render Static).
  - Backend Django + Gunicorn behind HTTPS reverse proxy.
  - Managed PostgreSQL database.
  - Private object/media storage (S3-compatible or protected persistent volume served via authorized backend/signed URLs).
