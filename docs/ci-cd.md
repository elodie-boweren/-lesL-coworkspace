# CI/CD — CoWork'Space

This document describes the continuous integration strategy and Git rules for the repository.

Target stack: React (Vite) + Fastify + PostgreSQL + Prisma · Jest / Supertest · GitHub Actions.

---

## 1. Goals

- Keep broken commits off `main` without review.
- Standardize the team flow: **branch → pull request → review → merge**.
- Run lint, tests, and build automatically on every PR.
- Keep `main` always deployable / demo-ready (presentation).

---

## 2. CI pipeline (GitHub Actions)

File: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)

### Triggers

| Event | Branches | Effect |
|---|---|---|
| `pull_request` | targeting `main` | Runs CI (PR checks) |
| `push` | on `main` | Re-runs CI after merge, then `deliver` (CD) |

### Jobs

`commitlint` and path detection run on every CI trigger. Check names below are what you select in the branch ruleset.

`api` / `web` **always report a status check** (so required checks stay green), but their heavy steps run only when relevant paths change ([`dorny/paths-filter`](https://github.com/dorny/paths-filter)).

| Job | Contents |
|---|---|
| `changes` | Detects whether `api` / `web` paths changed (outputs for the other jobs) |
| `commitlint` | Always → root `npm ci --ignore-scripts` → Conventional Commits on the PR range (`base`…`head`), or `--last` on push to `main` |
| `api` | Always reports; full pipeline only if API paths changed → Postgres 16 → `npm ci` → Prisma → lint → format → Jest |
| `web` | Always reports; full pipeline only if web paths changed → lint → format → Vitest → Vite build |
| `deliver` | **Push to `main` only** (after green CI) → Docker builds + optional deploy hooks — see §3 |

#### Path filters

| Output | Paths that trigger the full job |
|---|---|
| `api` | `apps/api/**`, `.github/workflows/ci.yml`, `.nvmrc`, `docker-compose.yml`, `.env.example` |
| `web` | `apps/web/**`, `.github/workflows/ci.yml`, `.nvmrc` |

Examples: a PR that only edits `apps/api/**` skips the heavy web steps; docs-only PRs skip both heavy pipelines (checks still pass). Changing `ci.yml` or `.nvmrc` runs **both** full jobs.

`api` / `web` always run `actions/checkout` first so `working-directory: apps/api|web` exists even when the heavy steps are skipped.

### Secrets scan (Gitleaks)

File: [`.github/workflows/gitleaks.yml`](../.github/workflows/gitleaks.yml) — see [secrets.md](./secrets.md).

Runs in parallel with CI. Require the `gitleaks` check in the branch ruleset alongside `commitlint`, `api`, and `web`.

### Failure rule

If a job fails, the PR cannot be merged (see §4). Fix on the branch and push again: CI re-runs.

---

## 3. CD — `deliver` (push to `main`)

After a green CI run on **`push` to `main`**, the `deliver` job builds production Docker images, pushes them to **GitHub Packages (GHCR)**, and optionally triggers external deploy hooks.

| Step | Behaviour |
|---|---|
| Login GHCR | `GITHUB_TOKEN` + `packages: write` |
| Build + push API | `ghcr.io/<owner>/lesl-coworkspace-api` → tags `latest` and short SHA |
| Build + push front | `ghcr.io/<owner>/lesl-coworkspace-front` (build-arg `VITE_API_URL`) → same tags |
| Deploy hooks | `POST` to hook URLs if the secrets are set; otherwise skip (job still green) |

Images appear under the repo **Packages** tab after the first successful `deliver` run.  
Pull example (private package → authenticate first):

```bash
echo "$GITHUB_TOKEN" | docker login ghcr.io -u USERNAME --password-stdin
docker pull ghcr.io/elodie-boweren/lesl-coworkspace-api:latest
docker pull ghcr.io/elodie-boweren/lesl-coworkspace-front:latest
```

`deliver` is **not** a required PR check (it only runs after merge on `main`).

### Repository settings (optional)

| Kind | Name | Usage |
|---|---|---|
| Variable | `VITE_API_URL` | Injected at web image build time (default `/api` if unset) |
| Secret | `DEPLOY_HOOK_API` | HTTP deploy hook for the API host (Render, Fly, etc.) |
| Secret | `DEPLOY_HOOK_FRONT` | HTTP deploy hook for the frontend host |

Configure under **Settings → Secrets and variables → Actions**. Leave the secrets empty until a host is ready — CI/CD still passes (images are still pushed to GHCR).

---

## 4. Branch protection (`main`)

Team rule: **no direct pushes to `main`**. Everything goes through a PR.

Configure on GitHub:  
**Settings → Branches → Add branch ruleset** (or *Branch protection rule*) for `main`:

| Setting | Value | Why |
|---|---|---|
| Require a pull request before merging | **Yes** | Blocks direct pushes |
| Required approvals | **1** | Another teammate reviews |
| Require status checks to pass | **Yes** | Green CI before merge |
| Required status checks | `commitlint`, `api`, `web`, `gitleaks` | Checks must be green |
| Require conversation resolution | Optional | Close review threads before merge |
| Do not allow bypassing the above settings | **Yes** (if possible) | Admins follow the same rule |

After the first green run of the new jobs, update the ruleset: select those four checks and **remove** the old placeholder `ci` check if it is still listed.

### Who reviews whom

Each person reviews someone else’s PRs (rotation is fine). Authors do not self-approve.

### Bypass

None in normal use. For an emergency (demo hotfix), document it in the PR and restore the rule immediately after.

---

## 5. Contribution workflow

```text
main (protected)
  └── feature/… or fix/… or chore/…
        └── Pull Request → 1 review + green CI → merge
```

1. Start from up-to-date `main`: `git pull origin main`
2. Create a short named branch: `feat/admin-spaces`, `fix/conflict-detection`, `docs/ci-cd`…
3. Commit regularly with clear messages ([Conventional Commits](https://www.conventionalcommits.org/) — husky + commitlint locally)
4. Open a PR to `main` (description + ticket link if needed)
5. Wait for **green CI** + **1 approval**
6. Merge (squash or merge commit — pick one team convention and stick to it)

### Branch naming (suggestion)

| Prefix | Usage |
|---|---|
| `feat/` | New feature |
| `fix/` | Bug fix |
| `chore/` | Tooling, CI, deps |
| `docs/` | `/docs` or README |

---

## 6. One-time activation checklist

Do this once on the GitHub repository (owner / admin):

- [ ] Push `.github/workflows/ci.yml` and this file via a PR
- [ ] Confirm the workflow appears under **Actions** and goes green (`commitlint`, `api`, `web`, `gitleaks`)
- [ ] Enable / update branch protection on `main` (§4)
- [ ] Select the exact status checks in the ruleset (GitHub lists them after at least one successful run); remove obsolete `ci` if present
- [ ] Smoke-test: direct push to `main` → **rejected**; PR without review / red CI → **merge blocked**
- [ ] After first green `deliver` on `main`, confirm `lesl-coworkspace-api` and `lesl-coworkspace-front` under **Packages**
- [ ] (Optional) Set Actions variable `VITE_API_URL` and secrets `DEPLOY_HOOK_API` / `DEPLOY_HOOK_FRONT` (§3)

Useful command (after `gh auth login`) to list rulesets:

```bash
gh api repos/elodie-boweren/-lesL-coworkspace/rulesets
```

---

## 7. Planned follow-ups (outside immediate MVP)

- Docker / Compose job (Postgres + Mailpit) for broader integration tests
- Notifications (Slack / Google Chat) on pipeline failure
- Preview environment (optional)

These are not required to close the CD ticket.
