# CoWork'Space

Coworking space booking platform — monorepo.

| Part | Path | Stack |
|---|---|---|
| API | [`apps/api`](apps/api) | Node.js · Fastify · Jest |
| Web | [`apps/web`](apps/web) | React · Vite · React Router · TanStack Query · CSS Modules · Vitest |
| Infra (local) | [`docker-compose.yml`](docker-compose.yml) | PostgreSQL 16 · Mailpit |

---

## Prerequisites

- **Node.js 26** (version pinned in [`.nvmrc`](.nvmrc)) — with nvm: `nvm use`
- **npm** (bundled with Node)
- **Docker** + **Docker Compose** (Docker Desktop on Windows/macOS)
- **Git**

---

## 1. First-time setup

```bash
# Clone the repository
git clone https://github.com/elodie-boweren/-lesL-coworkspace.git
cd -lesL-coworkspace

# Use the right Node version
nvm use

# Install root tooling (husky + commitlint git hooks)
npm install

# Install API dependencies
cd apps/api
npm install
cd ../..

# Install Web dependencies
cd apps/web
npm install
cd ../..

# Create your local environment file
cp .env.example .env
```

Then open `.env` and set a password:

- `POSTGRES_PASSWORD` — any local password
- `DATABASE_URL` — replace `CHANGE_ME` with **the same** password

> `.env` is git-ignored. Never commit it.

---

## 2. Start the local services (Docker)

Docker runs the **database** and the **mail catcher** only. The API runs on your machine (see step 3).

```bash
# Start in the background
docker compose up -d

# Check status (db should become "healthy")
docker compose ps
```

| Service | Container | URL / port | Purpose |
|---|---|---|---|
| PostgreSQL | `cowork-db` | `localhost:5433` | Application database |
| Mailpit (SMTP) | `cowork-mailpit` | `localhost:1025` | Catches every email sent by the API |
| Mailpit (UI) | `cowork-mailpit` | <http://localhost:8025> | Read the caught emails |

> Postgres is exposed on **5433** (not 5432) to avoid clashing with a local Postgres install. Change `POSTGRES_PORT` in `.env` if needed.

Useful commands:

```bash
docker compose logs -f db        # follow database logs
docker compose stop              # stop containers (data is kept)
docker compose down              # remove containers (data is kept in the volume)
docker compose down -v           # remove containers AND wipe the database volume
```

---

## 3. Database (Prisma)

Schema: [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma) (from MLD).  
With Postgres up (`docker compose up -d`):

```bash
cd apps/api
npm run prisma:generate   # generate client
npm run prisma:deploy     # apply migrations (CI / Docker entrypoint)
# npm run prisma:migrate  # create new migrations during development
```

---

## 4. Run the API in development

```bash
cd apps/api
npm run dev
```

- Loads variables from the root `.env` file.
- Restarts automatically on file changes (`node --watch`).
- Listens on <http://localhost:3000> (or `PORT` from `.env`).

Check that it is up:

```bash
curl http://localhost:3000/health
# {"status":"ok","uptime":1.23}
```

#### Test email (Nodemailer → Mailpit)

With Mailpit running (`docker compose up -d`), set `ADMIN_EMAILS` in `.env`, then:

```bash
# Raw SMTP smoke test
curl -X POST http://localhost:3000/dev/emails/test \
  -H 'content-type: application/json' \
  -d '{"to":"test@cowork.local"}'

# MemberRegistered → verification email to the member
curl -X POST http://localhost:3000/dev/emails/member-registered \
  -H 'content-type: application/json' \
  -d '{"email":"newbie@cowork.local","firstName":"Ada","lastName":"Lovelace","verificationUrl":"https://cowork.local/verify?token=dev"}'

# MemberEmailVerified → NEW_MEMBER_PENDING to admin(s)
curl -X POST http://localhost:3000/dev/emails/member-email-verified \
  -H 'content-type: application/json' \
  -d '{"email":"newbie@cowork.local","firstName":"Ada","lastName":"Lovelace"}'
```

Open <http://localhost:8025> — member verify mail, then admin pending mail.  
Routes disabled when `NODE_ENV=production`.

To run without watch mode (closer to production): `npm start`. In that case, environment variables must be provided by the shell.

### Run the Web app in development

```bash
cd apps/web
npm run dev
```

- Opens on <http://localhost:5173> with hot reload.
- Requests to `/api/*` are proxied to the API (`/api/health` → `http://localhost:3000/health`), so no CORS setup is needed in dev. Start the API first to see the home page report it as online.
- API base URL: `VITE_API_URL` (default `/api`) — see [`apps/web/.env.example`](apps/web/.env.example).
- Production build: `npm run build` (output in `apps/web/dist`), preview it with `npm run preview`.

---

## 5. Tests

```bash
cd apps/api   # or apps/web
npm test
```

| App | Runner | Test files |
|---|---|---|
| API | **Jest** | `apps/api/tests/**/*.test.js` — routes tested with Fastify's `app.inject()`, no server or Docker needed |
| Web | **Vitest** + Testing Library (jsdom) | `apps/web/src/**/*.test.{js,jsx}`, next to the code they test — `fetch` is mocked, no API needed |

In `apps/web`, `npm run test:watch` re-runs tests on every change.

---

## 6. Lint & formatting

Same commands in `apps/api` and `apps/web`:

| Command | What it does |
|---|---|
| `npm run lint` | Runs ESLint on the whole app |
| `npm run format:check` | Checks formatting with Prettier (no changes) |
| `npm run format` | Formats every file with Prettier |

Prettier rules (identical for both apps): single quotes, semicolons, trailing commas, 100-char lines (see [`apps/api/.prettierrc`](apps/api/.prettierrc)).

**Before opening a PR**, make sure these pass:

```bash
npm run lint && npm run format:check && npm test
# apps/web only: also check the production build
npm run build
```

---

## 7. Commits & contribution workflow

Commit messages must follow **[Conventional Commits](https://www.conventionalcommits.org/)** — a git hook (husky + commitlint) rejects the commit otherwise.

```text
feat(api): add booking endpoint
fix(api): handle overlapping reservations
chore: update dependencies
docs: add README
```

Workflow: branch → pull request → 1 review + green CI → merge.
See [`docs/ci-cd.md`](docs/ci-cd.md) for branch naming, protection rules and CI details.

---

## Docker images (production-style)

```bash
# API — image runs `prisma generate` at build; entrypoint runs `prisma migrate deploy` then starts the server
docker build -t cowork-api ./apps/api

# Web (frontend) — Vite build served by nginx
docker build -t cowork-web ./apps/web
```

Run examples:

```bash
docker run --rm -p 3000:3000 --env-file .env cowork-api
docker run --rm -p 8080:80 cowork-web   # http://localhost:8080
```

---

## Project structure

```text
.
├── apps/
│   ├── api/
│   │   ├── Dockerfile          # migrate deploy + start
│   │   ├── docker-entrypoint.sh
│   │   ├── src/
│   │   │   ├── app.js          # Fastify app factory (used by server + tests)
│   │   │   ├── server.js       # Entry point: starts the HTTP server
│   │   │   └── routes/         # Route plugins (health, ...)
│   │   └── tests/              # Jest tests
│   └── web/
│       ├── Dockerfile          # Vite build + nginx
│       ├── nginx.conf
│       ├── src/
│       │   ├── main.jsx        # Entry point: mounts React
│       │   ├── app/            # App root, route definitions, router
│       │   ├── pages/          # One component per route (+ its .module.css)
│       │   ├── components/     # Reusable UI (layout/, ...)
│       │   ├── lib/            # Non-UI helpers (apiClient, ...)
│       │   ├── styles/         # global.css: reset + design tokens (CSS variables)
│       │   └── test/           # Vitest setup + test helpers
│       └── vite.config.js      # Vite, dev proxy and Vitest config
├── docs/                       # Project documentation
├── .github/                    # CI workflow + PR template
├── .husky/                     # Git hooks
├── docker-compose.yml          # Postgres + Mailpit
└── .env.example                # Environment template
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `cowork-db` exits immediately | `POSTGRES_PASSWORD` is empty in `.env` |
| Port 5433 / 1025 / 8025 already in use | Change the port in `.env` (Postgres) or stop the conflicting process |
| Commit rejected by commitlint | Rewrite the message as `type(scope): description` |
| `npm run dev` can't find `.env` | Make sure `.env` exists at the **repository root**, not in `apps/api` |
| Wrong Node version errors | Run `nvm use` (Node 26 required) |
