# CoWork'Space

[![CI](https://github.com/elodie-boweren/-lesL-coworkspace/actions/workflows/ci.yml/badge.svg)](https://github.com/elodie-boweren/-lesL-coworkspace/actions/workflows/ci.yml)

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
- `JWT_SECRET` — long random string used to sign login tokens. Generate one with:
  `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
- `ADMIN_EMAILS` — who receives the "new member pending" email (caught by Mailpit locally)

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
npm run prisma:generate   # generate the Prisma client (required: the API won't start without it)
npm run prisma:deploy     # apply migrations to the local database
npm run db:seed           # load demo data (see below)
# npm run prisma:migrate  # create new migrations during development
# npm run prisma:studio   # browse / edit data at http://localhost:5555
# npm run db:reset        # wipe the local database, re-apply migrations, re-run the seed
```

> Run `prisma:generate` again after every `npm install` and every change to `schema.prisma`
> (`prisma:migrate` does it for you).
> Run `prisma:deploy` after pulling new migrations.
> `prisma:migrate`, `prisma:deploy`, `prisma:studio`, `db:seed` and `db:reset` load the **root** `.env`,
> like `npm run dev`. Always use these npm scripts rather than `npx prisma ...` directly.
> The Docker image does not use these scripts: its entrypoint gets `DATABASE_URL` from the container environment.

### Demo data (seed)

[`apps/api/prisma/seed.js`](apps/api/prisma/seed.js) fills the space catalog:

| Data | Content |
|---|---|
| Desks | 50 (`DESK`, capacity 1), named `Poste 01` … `Poste 50` |
| Meeting rooms | 4 (`MEETING_ROOM`, capacity 4 to 12) |
| Equipment | Vidéoprojecteur, Écran, Tableau blanc, Visioconférence — attached to the meeting rooms |

```bash
cd apps/api
npm run db:seed
# Seed done: 50 desks, 4 meeting rooms, 4 equipment.
```

The seed is **idempotent**: it upserts by space name and equipment label, so running it
again creates no duplicates. It is never run automatically (not in the Docker image either).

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

#### Authentication (Identity)

| Method | Route | Body | Result |
|---|---|---|---|
| POST | `/auth/register` | `email`, `password` (8+ chars), `firstName?`, `lastName?` | 201 — verification email sent |
| POST | `/auth/verify-email` | `token` (from the email link) | 200 — account goes to `PENDING_APPROVAL`, admins notified |
| POST | `/auth/login` | `email`, `password` | 200 — `{ accessToken }` (JWT), only for `ACTIVE` accounts |
| GET | `/auth/me` | header `Authorization: Bearer <token>` | 200 — `{ memberId, role }` |

Full flow locally:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"ada@cowork.local","password":"motdepasse123","firstName":"Ada"}'
# → open http://localhost:8025, copy the token from the link

curl -X POST http://localhost:3000/auth/verify-email \
  -H 'content-type: application/json' \
  -d '{"token":"<token>"}'
```

Admin approval is not implemented yet: to log in, set `accountStatus` to `ACTIVE`
with `npm run prisma:studio`, then:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"ada@cowork.local","password":"motdepasse123"}'
```

#### Space catalog

All routes require the header `Authorization: Bearer <accessToken>` (see login above).
Run `npm run db:seed` first to get demo spaces.

| Method | Route | Query / params | Result |
|---|---|---|---|
| GET | `/spaces` | `type?` = `DESK` \| `MEETING_ROOM` | 200 — non-archived spaces with their equipment |
| GET | `/spaces/:id` | `id` (UUID) | 200 — one space · 404 `SPACE_NOT_FOUND` |
| GET | `/equipment` | — | 200 — equipment catalog |

```bash
curl "http://localhost:3000/spaces?type=MEETING_ROOM" \
  -H 'authorization: Bearer <accessToken>'
```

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

Run the API image against the local Docker services (Postgres + Mailpit must be up).
Inside a container, `localhost` is the container itself, so point to the host instead:

```bash
docker build -t cowork-api ./apps/api
docker run --rm -p 3000:3000 --env-file .env -e DATABASE_URL=postgresql://cowork:<POSTGRES_PASSWORD>@host.docker.internal:5433/cowork -e SMTP_HOST=host.docker.internal cowork-api
```

The entrypoint applies migrations automatically, then starts the server (the demo seed is not run).
`/dev/emails/*` routes are disabled in the image (`NODE_ENV=production`).

---

## Project structure

```text
.
├── apps/
│   ├── api/
│   │   ├── Dockerfile          # prisma generate + migrate deploy + start
│   │   ├── docker-entrypoint.sh
│   │   ├── prisma/
│   │   │   ├── schema.prisma   # Database schema (from docs/mld.md)
│   │   │   ├── migrations/     # SQL migrations (applied with prisma:deploy)
│   │   │   └── seed.js         # Demo data: 50 desks, 4 meeting rooms, equipment
│   │   ├── src/
│   │   │   ├── app.js          # Fastify app factory (used by server + tests)
│   │   │   ├── server.js       # Entry point: starts the HTTP server
│   │   │   ├── identity/       # Bounded context: registration, email verification, login (JWT)
│   │   │   │   ├── domain/         # Member, EmailAddress, Role, AccountStatus, errors, events, ports
│   │   │   │   ├── application/    # Use cases: RegisterMember, VerifyEmail, LogIn
│   │   │   │   ├── infrastructure/ # Prisma + in-memory repositories, argon2 hasher, token generator
│   │   │   │   ├── http/           # Fastify routes (/auth/*) + Zod schemas
│   │   │   │   └── register.js     # Wires the context into the app
│   │   │   ├── catalog/        # Bounded context: spaces (desks, meeting rooms) and equipment
│   │   │   │   ├── domain/         # Space, Capacity, SpaceType, Equipment, errors, ports
│   │   │   │   ├── application/    # Use cases: ListSpaces, GetSpaceDetails, ListEquipment
│   │   │   │   ├── infrastructure/ # Prisma + in-memory repositories
│   │   │   │   ├── http/           # Fastify routes (/spaces, /equipment) + Zod schemas
│   │   │   │   └── register.js     # Wires the context into the app
│   │   │   ├── notification/   # Bounded context: emails sent in reaction to domain events
│   │   │   │   ├── domain/         # EmailSender port
│   │   │   │   ├── application/    # Event handlers + French mail templates
│   │   │   │   ├── infrastructure/ # Nodemailer + in-memory email senders
│   │   │   │   ├── http/           # Dev-only email routes (/dev/emails/*)
│   │   │   │   └── register.js     # Subscribes handlers to the event bus
│   │   │   └── shared/         # Cross-context building blocks
│   │   │       ├── domainError.js  # Base class for business rule errors
│   │   │       ├── eventBus.js     # In-process pub/sub for domain events
│   │   │       ├── prisma.js       # Shared Prisma client
│   │   │       └── http/           # /health route + global error handler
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
| `Cannot find module '.prisma/client/default'` | Run `npm run prisma:generate` in `apps/api` |
| `P1012 Environment variable not found: DATABASE_URL` | `.env` must be at the repo root; use the `npm run prisma:*` / `db:*` scripts (they load it), not `npx prisma ...` |
| Prisma Studio opens but shows `Environment variable not found: DATABASE_URL` | Start it with `npm run prisma:studio`, not `npx prisma studio` |
| `Argument where of type ...WhereUniqueInput needs at least one of id` | The Prisma client is out of date: run `npm run prisma:deploy` then `npm run prisma:generate` |
| API crashes with `missing secret` | Set `JWT_SECRET` in the root `.env` |