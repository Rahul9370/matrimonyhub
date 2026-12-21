# Contributing to MatrimonyHub

MatrimonyHub is developed collaboratively by two developers using GitHub pull requests, automated CI checks, and security-focused code reviews.

## Team Ownership

- **Developer 1 (`Rahul9370`):** Backend architecture, Django REST APIs, database schema & migrations, authentication/security, release coordination.
- **Developer 2 (Pending GitHub Collaborator):** React + TypeScript frontend, UI/UX design system, responsive layouts, frontend integration, E2E review.

## Branching Rules

1. Never commit or push directly to `main`.
2. Branch new features and fixes off `develop`:
   - `feature/backend-*`
   - `feature/frontend-*`
   - `fix/security-*`
3. Open pull requests into `develop` for peer review and automated CI verification.
4. Integrate `develop` into `main` via pull request once milestone checks pass.
5. Never force-push shared branches (`main`, `develop`).

## Pull Request Checklist

- [ ] Code builds cleanly (`npm run build` for frontend, `python manage.py check` for backend).
- [ ] Unit, integration, and applicable Playwright tests pass locally/in CI.
- [ ] Security checks (`bandit`, `pip-audit`, `npm audit`) show no new unresolved high/critical issues.
- [ ] No secrets, `.env` files, or real personal data are included.
- [ ] CodeRabbit findings (when connected) and peer review comments are resolved.
