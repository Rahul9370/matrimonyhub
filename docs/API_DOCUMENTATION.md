# MatrimonyHub — API Documentation

Base URL: `/api/v1/`

All protected endpoints expect `Authorization: Bearer <access_token>` (short-lived JWT held in memory by the React SPA). Refresh tokens are stored exclusively in `HttpOnly`, `SameSite=Lax` cookies scoped to `/api/v1/auth/`.

---

## 1. Health

- `GET /api/v1/health/` — Returns `{ status, brand, database }`. Public (`AllowAny`).

## 2. Authentication & Account Lifecycle (`/api/v1/auth/`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register/` | Public | Register adult account (18+), auto-provisions draft `MatrimonialProfile` and `PartnerPreference`, issues access token + refresh cookie |
| `POST` | `/auth/login/` | Public | Authenticate via email or normalized mobile (`identifier` + `password`) |
| `POST` | `/auth/refresh/` | Cookie | Rotate `HttpOnly` refresh cookie and issue new access token |
| `POST` | `/auth/logout/` | Cookie/Auth | Blacklist refresh token and clear refresh cookie |
| `GET` | `/auth/me/` | Active User | Current user summary (`role`, `profile_id`, `meets_marriageable_age`, etc.) |
| `POST` | `/auth/password-reset/` | Public | Enumeration-safe password reset email dispatch |
| `POST` | `/auth/password-reset/confirm/` | Public | Confirm reset with `uid`, `token`, `new_password` |
| `POST` | `/auth/delete-account/` | Active User | Verify password, deactivate account, hide profile, blacklist refresh token |

## 3. Matrimonial Profiles & Private Media (`/api/v1/profiles/`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/profiles/featured/` | Public | Up to 6 approved, published profiles (`primary_photo_url` is gated for authenticated callers) |
| `GET`, `PATCH`, `PUT` | `/profiles/me/` | Active User | View or update own biodata, privacy settings, and `is_published` |
| `GET` | `/profiles/recently-viewed/` | Active User | Recently viewed profiles (respecting blocks/visibility) |
| `POST` | `/profiles/photos/` | Active User | Multipart image upload (max 5 photos, <= 5 MB, Pillow verified & EXIF stripped) |
| `PATCH`, `DELETE` | `/profiles/photos/<photo_id>/` | Owner | Set primary photo or delete photo |
| `GET` | `/profiles/photos/<photo_id>/image/` | Permission-gated | Streams binary image only if `can_view_photo` passes (`403` otherwise) |
| `GET` | `/profiles/<profile_id>/` | Active User | Full biodata with consent-gated contact details, photos, and `interaction_state` |

## 4. Partner Preferences (`/api/v1/preferences/`)

- `GET`, `PATCH`, `PUT` `/preferences/me/` — Retrieve or update desired age/height ranges, marital statuses, locations, educations, occupations, diets, and optional religion/community criteria.

## 5. Matchmaking & Search (`/api/v1/matches/`)

- `GET /matches/recommended/?page=&page_size=` — Ranked matches with transparent weighted compatibility scores, match reasons, formula, and disclaimer.
- `GET /matches/search/?q=&gender=&min_age=&max_age=&location=&education=&occupation=&min_height=&max_height=&income_range=&marital_status=&diet=&community=&profile_status=&sort=&page=` — Multi-filter search respecting blocklists, visibility, and community consent.

## 6. Interactions (`/api/v1/interactions/`)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET`, `POST` | `/interactions/interests/` | List (`direction=received|sent|accepted|all`) or send interest request |
| `POST` | `/interactions/interests/<interest_id>/respond/` | `action`: `accept`, `reject` (receiver only), or `cancel` (sender only) |
| `GET`, `POST` | `/interactions/shortlist/` | List or add/update shortlisted profile with optional private note |
| `DELETE` | `/interactions/shortlist/<profile_id>/` | Remove from shortlist |
| `GET`, `POST` | `/interactions/blocks/` | List or block a user (cancels pending interests & disables messaging) |
| `DELETE` | `/interactions/blocks/<user_id>/` | Unblock user |
| `POST` | `/interactions/reports/` | Submit safety report (`FAKE_PROFILE`, `HARASSMENT`, `INAPPROPRIATE_CONTENT`, `SCAM_OR_FINANCIAL`, `UNDERAGE_CONCERN`, `OTHER`) |

## 7. Messaging (`/api/v1/messaging/`)

- `GET /messaging/conversations/` — List authorized active conversations (mutual `ACCEPTED` interest, neither blocked).
- `POST /messaging/conversations/with/<user_id>/` — Open/retrieve conversation (`403` unless mutually accepted and unblocked).
- `GET`, `POST /messaging/conversations/<conversation_id>/messages/` — Read messages (marks incoming as read) or send message (`body`, max 2000 chars).

## 8. Notifications (`/api/v1/notifications/`)

- `GET /notifications/` — Returns `{ unread_count, results }`.
- `POST /notifications/<notification_id>/read/` — Mark single notification read.
- `POST /notifications/mark-all-read/` — Mark all unread notifications read.

## 9. Administration (`/api/v1/admin/`) — `ADMIN` Role Only

- `GET /admin/stats/`
- `GET /admin/users/?account_status=`
- `POST /admin/users/<user_id>/status/` (`action`: `suspend` | `activate`)
- `GET /admin/profiles/?moderation_status=`
- `POST /admin/profiles/<profile_id>/moderate/` (`decision`: `APPROVED` | `REJECTED` | `PENDING`, `notes`)
- `GET /admin/reports/?status=`
- `POST /admin/reports/<report_id>/resolve/` (`status`, `resolution_notes`, `suspend_reported_user`)
- `GET /admin/audit-logs/`
