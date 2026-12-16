# Acceptance test plan — CoWork'Space

English **recipe book** for MVP acceptance (recette).  
Use this document as the checklist for manual QA and as the backlog for automated tests (TDD).

Companion docs:

| Doc | Role |
|---|---|
| [`scenario-test.md`](./scenario-test.md) | Short FR demo walkthrough (soutenance) |
| [`DOMAIN.md`](./DOMAIN.md) | Business rules (`BK-*`, `ID-*`, `SC-*`) |
| [`use-cases.md`](./use-cases.md) | Actors and use cases |

**Stack under test:** React (Vite) + Fastify + PostgreSQL + Prisma  
**Automation:** Jest (`apps/api`) · Vitest (`apps/web`)

**Handoff:** Waves 1–5 ship as **failing Jest specs**; wave 6 as **failing Vitest UI specs** (no production code in this PR).  
Colleagues implement until those tests turn green. Existing domain / Login / Register Vitest stay green.

---

## 1. How to use this plan

1. Pick a **wave** in §8 (start small).
2. For each case: implement or run it, then update the **Status** column.
3. Prefer **domain / use-case tests with in-memory repos** before HTTP or DB.
4. Manual rows stay required for demo day even when Jest is green.

### Status legend

| Status | Meaning |
|---|---|
| `Todo` | Not implemented / not covered yet |
| `Partial` | Domain or happy path only; gaps remain |
| `Done` | Accepted for MVP (manual and/or automated as noted) |

### Environment (manual runs)

1. `cp .env.example .env` and set secrets  
2. `docker compose up -d` → Postgres healthy, Mailpit at <http://localhost:8025>  
3. `cd apps/api && npm ci && npx prisma migrate deploy && npm run prisma:seed` (or README equivalent)  
4. Start API + web (`npm run dev` in each app)  
5. Seed accounts (see README / seed):  
   - Admin: `admin@cowork.local`  
   - Active member: `member@cowork.local`

---

## 2. Identity & access

| ID | Role | Steps | Expected | Rule | Manual | Jest | Status |
|---|---|---|---|---|---|---|---|
| ID-A01 | Visitor | Register with valid email + password | Account created; verification flow starts | ID-01, ID-02 | Yes | Todo | Partial |
| ID-A02 | Visitor | Register with duplicate email | Rejected (`EMAIL_ALREADY_USED`) | ID-01 | Yes | Todo | Todo |
| ID-A03 | Member | Verify email with valid token | Status → `PENDING_APPROVAL`; admins notified | ID-04 | Yes | Todo | Partial |
| ID-A04 | Member | Reuse or expire verification token | Rejected (`INVALID_TOKEN`) | ID-04 | Yes | Todo | Todo |
| ID-A05 | Admin | Approve pending registration | Status → `ACTIVE`; member notified | ID-05 | Yes | Todo | Todo |
| ID-A06 | Admin | Deactivate / reactivate member | Login blocked then allowed again | ID-05 | Yes | Todo | Todo |
| ID-A07 | Member | Log in while `ACTIVE` | JWT issued | ID-03 | Yes | Todo | Partial |
| ID-A08 | Member | Log in while `PENDING_*` or `INACTIVE` | `403` / `ACCOUNT_NOT_ACTIVE` | ID-03 | Yes | Todo | Todo |
| ID-A09 | Member | `GET /auth/me` with Bearer token | Returns `memberId` + `role` | — | Yes | Todo | Partial |
| ID-A10 | Anyone | Call protected route without token | `401 UNAUTHORIZED` | — | Yes | Partial | Partial |

---

## 3. Space catalog

| ID | Role | Steps | Expected | Rule | Manual | Jest | Status |
|---|---|---|---|---|---|---|---|
| SC-A01 | Member | `GET /spaces` (authenticated) | Active desks + rooms; archived hidden | — | Yes | Done | Done |
| SC-A02 | Member | `GET /spaces?type=MEETING_ROOM` | Only rooms | — | Yes | Done | Done |
| SC-A03 | Member | `GET /spaces/:id` unknown id | `404 SPACE_NOT_FOUND` | — | Yes | Done | Done |
| SC-A04 | Member | `GET /equipment` | Catalog labels listed | — | Yes | Done | Done |
| SC-A05 | Member | `POST /spaces` | `403 FORBIDDEN` | — | Yes | Todo | Todo |
| SC-A06 | Admin | Create desk without capacity | Capacity forced to `1` | SC-01 | Yes | Todo | Todo |
| SC-A07 | Admin | Create desk with capacity ≠ 1 | Rejected | SC-01 | Yes | Partial | Partial |
| SC-A08 | Admin | Create room with capacity ≤ 0 | Rejected | SC-02 | Yes | Partial | Partial |
| SC-A09 | Admin | Create space with duplicate name | `409 SPACE_NAME_TAKEN` | SC-04 | Yes | Todo | Todo |
| SC-A10 | Admin | Update space name / capacity | Persisted; SC-01/02 still hold | SC-01, SC-02 | Yes | Todo | Todo |
| SC-A11 | Admin | Archive space | `isArchived=true`; hidden from default list | SC-03 | Yes | Todo | Todo |
| SC-A12 | Member | Try to book an archived space | Rejected (`SPACE_NOT_BOOKABLE`) | SC-03 | Yes | Todo | Todo |
| SC-A13 | Admin | Create / rename / delete equipment | CRUD OK; delete blocked if still attached | — | Yes | Todo | Todo |
| SC-A14 | Admin | Attach / detach equipment on a space | Links updated on space details | — | Yes | Todo | Todo |

> Domain unit tests for `Space.create` (SC-01/SC-02) already exist. Admin HTTP CRUD may land via a separate PR — keep Status updated when merged.

---

## 4. Booking (core)

| ID | Role | Steps | Expected | Rule | Manual | Jest | Status |
|---|---|---|---|---|---|---|---|
| BK-A01 | Member | Book desk, slot 10:00–11:00 (same day, within 09–19) | `CONFIRMED` booking | BK-01, BK-10 | Yes | Todo | Todo |
| BK-A02 | Member | Book with `end ≤ start` | Rejected | BK-01 | Yes | Done | Done |
| BK-A03 | Member | Book a slot that starts in the past | Rejected | BK-02 | Yes | Done | Done |
| BK-A04 | Member | Book outside 09:00–19:00 Europe/Paris | Rejected | BK-10 | Yes | Partial | Partial |
| BK-A05 | Member | Duration &lt; 15 min or &gt; 4 h | Rejected | BK-10 | Yes | Partial | Partial |
| BK-A06 | Member | Second booking overlapping same space | Conflict; no second row | BK-03 | Yes | Todo | Todo |
| BK-A07 | Member | Second overlapping booking on another space | Conflict (same member) | BK-11 | Yes | Todo | Todo |
| BK-A08 | Non-active | Book while not `ACTIVE` | Rejected | BK-04 | Yes | Todo | Todo |
| BK-A09 | Other member | Cancel someone else’s booking | `403` / forbidden | BK-06 | Yes | Todo | Todo |
| BK-A10 | Owner | Cancel ≥ 1 h before start | `CANCELLED` + email | BK-06, BK-07 | Yes | Todo | Todo |
| BK-A11 | Owner | Cancel &lt; 1 h before start | Rejected | BK-07 | Yes | Done | Done |
| BK-A12 | Admin | Cancel another member’s booking | Allowed | BK-06 | Yes | Done | Done |
| BK-A13 | Owner | Reschedule to free slot | Updated; conflicts re-checked | BK-08 | Yes | Todo | Todo |
| BK-A14 | Owner | Reschedule into occupied slot | Rejected | BK-03, BK-08 | Yes | Todo | Todo |
| BK-A15 | Member | Create 3-month recurrence with one clash | Warning; clash skipped; others created | BK-09 | Yes | Todo | Todo |
| BK-A16 | Member | List my bookings | Own bookings only | — | Yes | Todo | Todo |

> **Partial** = domain entity / policy covered in Jest; application use case + HTTP route still **Todo** (primary TDD target).

---

## 5. Notifications (Mailpit)

Emails are in **French**. Check Mailpit UI.

| ID | Trigger | Recipient | Expected mail | Manual | Jest | Status |
|---|---|---|---|---|---|---|
| NT-A01 | Email verified | Admins (`ADMIN_EMAILS`) | New member pending approval | Yes | Partial | Partial |
| NT-A02 | Registration approved | Member | Account approved | Yes | Todo | Todo |
| NT-A03 | Booking confirmed | Member | Confirmation | Yes | Partial | Partial |
| NT-A04 | Booking cancelled | Member | Cancellation | Yes | Partial | Partial |
| NT-A05 | Booking rescheduled | Member | Modification | Yes | Partial | Partial |
| NT-A06 | Cron ~24 h before start | Member | Reminder | Yes | Todo | Todo |

MVP note: member email-verification and password-reset mails exist in domain events; treat as optional for demo if out of scope for the current sprint.

---

## 6. Admin / reporting smoke

| ID | Role | Steps | Expected | Manual | Jest | Status |
|---|---|---|---|---|---|---|
| AD-A01 | Admin | List pending members | New registrations visible | Yes | Todo | Todo |
| AD-A02 | Admin | Catalog CRUD + archive smoke | Matches §3 admin cases | Yes | Todo | Todo |
| AD-A03 | Admin | Dashboard: today’s bookings + weekly occupancy | Figures consistent with seed + new bookings | Yes | Todo | Todo |
| AD-A04 | Admin | Export bookings PDF (bonus) | File downloads | Yes | Todo | Todo |

---

## 7. Cross-cutting / API smoke

| ID | Steps | Expected | Manual | Jest | Status |
|---|---|---|---|---|---|
| XF-A01 | `GET /health` | `200` `{ status: "ok" }` | Yes | Done | Done |
| XF-A02 | Gitleaks / no secrets in repo | CI `gitleaks` green | Yes | CI | Done |
| XF-A03 | Conventional commits on PR | `commitlint` green | Yes | CI | Done |

---

## 8. TDD waves (attack order)

Work **one wave at a time**. Update §2–§6 Status as you go.

| Wave | Goal | First failing tests to write | Unlocks |
|---|---|---|---|
| **0** | This document + baseline green | — | Shared checklist |
| **1** | `BookSpace` use case + `POST /bookings` | BK-A01, BK-A06, BK-A07, BK-A08 | **Implemented** (`bookSpace` + `POST /bookings` green) |
| **2** | `CancelBooking` + `RescheduleBooking` + routes | BK-A09–BK-A14 | **Implemented** (cancel + reschedule + HTTP green) |
| **3** | Admin member approval + login refusals | ID-A05, ID-A08, AD-A01 | **Implemented** (approve + list pending + login refusal) |
| **4** | Catalog admin HTTP (if not merged) + archived not bookable | SC-A05–SC-A14, SC-A12 | **Tests written** (red until implemented; SC-A12 also in `bookSpace.test.js`) |
| **5** | Recurrence + reminder job | BK-A15, NT-A06 | **Tests written** (red until implemented) |
| **6** | Vitest critical UI smoke | Login (already green), SC-A01 list spaces, BK-A01 book form, BK-A16 my bookings | **Partial** (Plan list + book form green; my bookings still red) |

### Suggested red-green rhythm (Wave 1)

1. Add Jest cases for `createBookSpace({…})` with in-memory `BookingRepository` + stub directories.  
2. Make them pass with minimal application code.  
3. Add HTTP tests (`app.inject`) for `401` / `201` / conflict `409`.  
4. Tick Manual once with Mailpit (NT-A03).

---

## 9. Traceability (rule → cases)

| Rule | Cases |
|---|---|
| ID-01 | ID-A01, ID-A02 |
| ID-02 | ID-A01 |
| ID-03 | ID-A07, ID-A08 |
| ID-04 | ID-A03, ID-A04 |
| ID-05 | ID-A05, ID-A06 |
| SC-01 | SC-A06, SC-A07 |
| SC-02 | SC-A08, SC-A10 |
| SC-03 | SC-A11, SC-A12 |
| SC-04 | SC-A09 |
| BK-01 | BK-A01, BK-A02 |
| BK-02 | BK-A03 |
| BK-03 | BK-A06, BK-A14 |
| BK-04 | BK-A08 |
| BK-06 | BK-A09, BK-A10, BK-A12 |
| BK-07 | BK-A10, BK-A11 |
| BK-08 | BK-A13, BK-A14 |
| BK-09 | BK-A15 |
| BK-10 | BK-A01, BK-A04, BK-A05 |
| BK-11 | BK-A07 |

---

## 10. Sign-off (demo / J10)

- [ ] Wave 1–3 Status mostly `Done` or accepted `Partial` with known gaps listed  
- [ ] [`scenario-test.md`](./scenario-test.md) happy path executed once end-to-end  
- [ ] Mailpit shows admin pending + booking confirmation + cancellation (minimum)  
- [ ] No critical open defects on BK-03 / ID-03 / auth on admin routes  

**Recorded on:** _______________ **By:** _______________
