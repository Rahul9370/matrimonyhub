# MatrimonyHub — Phased Implementation Plan

## Team Division

| Role | GitHub Account | Primary Ownership |
| --- | --- | --- |
| **Developer 1** | `Rahul9370` (Admin) | Project owner, Backend architecture (Django/DRF), Database schema & migrations, Authentication & security, Matchmaking & Messaging APIs, Release coordination |
| **Developer 2** | *Pending GitHub Collaborator* | React + TypeScript frontend, Design system & responsive UI, Landing/Registration/Dashboard/Search/Profile pages, API client integration, Frontend & E2E reviews |

> **Collaborator Status Note:** As of Phase 1 inspection, only `Rahul9370` is registered on `Rahul9370/matrimonyhub`. `.github/CODEOWNERS` uses `@Rahul9370` as interim owner and is structured with clear comments for adding `@<dev2-username>` once confirmed.

---

## Development Phases

| Phase | Title | Lead Owner | Key Deliverables & Completion Criteria |
| --- | --- | --- | --- |
| **1** | Repository Inspection & Planning | Rahul9370 | Repo, collaborators, environment, product research, deployment constraints verified |
| **2** | Architecture & Database Design | Rahul9370 | `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `IMPLEMENTATION_PLAN.md` |
| **3** | GitHub Collaboration Setup | Rahul9370 | `develop` branch, `CODEOWNERS`, `CONTRIBUTING.md`, `DEVELOPMENT_WORKFLOW.md`, `.coderabbit.yaml` |
| **4** | Project & Database Foundation | Rahul9370 | Folder structure, `docker-compose.yml` (PostgreSQL), Django & Vite scaffolds |
| **5** | Core Backend APIs & Auth | Rahul9370 | `accounts` JWT cookie auth, rate limits, password reset, synthetic seed command |
| **6** | Profiles & Partner Preferences | Shared | `profiles` + `preferences` CRUD, private photo gating, multi-step profile wizard UI |
| **7** | Search & Matchmaking Engine | Shared | Weighted compatibility scoring, filterable search API, Search & Match UI |
| **8** | Interests, Shortlist, Messaging, Notifications | Shared | `interactions`, `messaging`, `notifications` APIs + Dashboard/Inbox/Detail UI |
| **9** | Admin Moderation Dashboard | Shared | `administration` stats, user suspension, profile approval, report handling + Admin UI |
| **10** | Security Audit & Hardening | Rahul9370 | Threat model, `bandit`, `pip-audit`, `npm audit`, Django deploy checks, vulnerability fixes |
| **11** | Automated & Playwright Testing | Dev 2 / Shared | Pytest unit/integration tests + full Playwright E2E suite across 2 synthetic accounts |
| **12** | GitHub Actions & Deployment | Shared | CI/CD workflows, GitHub Pages Mode A build, Mode B deployment guide |
| **13** | Final Documentation & Handover | Shared | `API_DOCUMENTATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `SECURITY_AUDIT.md`, final report |
