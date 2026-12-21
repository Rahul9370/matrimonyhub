# MatrimonyHub — Development & GitHub Collaboration Workflow

## 1. Branching Model

```text
main
 └── develop
      ├── feature/backend-foundation
      ├── feature/backend-authentication
      ├── feature/backend-profiles
      ├── feature/backend-matching
      ├── feature/frontend-foundation
      ├── feature/frontend-dashboard
      ├── feature/frontend-search
      ├── feature/frontend-profiles
      ├── feature/security-hardening
      └── feature/testing
```

- **`main`**: Production-ready baseline. Protected against direct pushes where repository permissions allow.
- **`develop`**: Active integration branch. All feature and bugfix pull requests target `develop`.
- **`feature/*` and `fix/*`**: Short-lived task branches created from `develop`.

## 2. Two-Developer Workflow

1. Sync `develop` before starting work: `git checkout develop && git pull origin develop`.
2. Create a scoped branch: `git checkout -b feature/<area>-<topic>`.
3. Commit small, focused changes with clear imperative messages.
4. Push the branch and open a Pull Request targeting `develop`.
5. Wait for GitHub Actions CI (`frontend`, `backend`, `security`, `e2e`) and CodeRabbit review (once the CodeRabbit GitHub App is installed on the repository).
6. Resolve all critical/high security findings and peer review feedback before merging.
7. Merge `develop` into `main` only via PR after milestone validation.

## 3. CodeRabbit Integration Status

- `.coderabbit.yaml` is committed at the repository root using verified Schema V2 options.
- Inspection of `Rahul9370`'s GitHub App installations shows CodeRabbit is **not yet installed** on `Rahul9370/matrimonyhub`.
- Until the repository owner installs CodeRabbit from GitHub Marketplace, automated security gates rely on GitHub Actions (`bandit`, `pip-audit`, `npm audit`, Django `check --deploy`, and Playwright negative security tests).

## 4. Pending Second Collaborator Onboarding

1. Repository owner (`Rahul9370`) invites the second developer under **Settings → Collaborators** with `Write` (or `Maintain`) access.
2. Update [.github/CODEOWNERS](file:///home/antigravity/Rahul9370/matrimonyhub/.github/CODEOWNERS) to assign `/frontend/` and `/tests/e2e/` to `@<second-dev-username>`.
3. Configure branch protection on `main` (and `develop` if on GitHub Team/Pro) to require pull request reviews and passing CI status checks.
