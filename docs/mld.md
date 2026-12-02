# MLD — Modèle Logique de Données

Traduction PostgreSQL du [`mcd.md`](./mcd.md), prête pour Prisma.  
Noms de tables / colonnes en **anglais** (glossaire [`DOMAIN.md`](./DOMAIN.md)).

Une seule base `cowork` (voir `docker-compose.yml` / `.env.example`).

Les listes fermées du domaine sont des **ENUM PostgreSQL** (aussi `enum` Prisma).  
`Equipment` est une **entité catalogue** (table `equipment` + association `space_equipment`), pas un enum.

---

## 1. Enums

```sql
CREATE TYPE member_role AS ENUM ('MEMBER', 'ADMIN');

CREATE TYPE account_status AS ENUM (
  'PENDING_EMAIL_VERIFICATION',
  'PENDING_APPROVAL',
  'ACTIVE',
  'INACTIVE'
);

CREATE TYPE auth_token_purpose AS ENUM (
  'EMAIL_VERIFICATION',
  'PASSWORD_RESET'
);

CREATE TYPE space_type AS ENUM ('DESK', 'MEETING_ROOM');

CREATE TYPE booking_status AS ENUM ('CONFIRMED', 'CANCELLED');

CREATE TYPE event_visibility AS ENUM ('PRIVATE', 'PUBLIC');

CREATE TYPE recurrence_frequency AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');  -- extend later if needed

CREATE TYPE notification_type AS ENUM (
  'EMAIL_VERIFICATION',
  'NEW_MEMBER_PENDING',
  'REGISTRATION_APPROVED',
  'PASSWORD_RESET',
  'BOOKING_CONFIRMATION',
  'BOOKING_REMINDER',
  'BOOKING_CANCELLATION',
  'BOOKING_MODIFICATION'
);
```

| Enum | Used by | Domain VO |
|---|---|---|
| `member_role` | `members.role` | `Role` |
| `account_status` | `members.account_status` | `AccountStatus` |
| `auth_token_purpose` | `auth_tokens.purpose` | `VerificationToken` / `PasswordResetToken` |
| `space_type` | `spaces.space_type` | `SpaceType` |
| `booking_status` | `bookings.status` | `BookingStatus` |
| `event_visibility` | `bookings.visibility`, `recurring_bookings.visibility` | `EventVisibility` |
| `recurrence_frequency` | `recurring_bookings.frequency` | `RecurrenceRule` |
| `notification_type` | `notification_logs.type` | notification kinds |

---

## 2. Diagramme logique

```mermaid
erDiagram
  members ||--o{ bookings : "member_id"
  members ||--o{ recurring_bookings : "member_id"
  members ||--o{ auth_tokens : "member_id"
  spaces ||--o{ bookings : "space_id"
  spaces ||--o{ recurring_bookings : "space_id"
  spaces ||--o{ space_equipment : "space_id"
  equipment ||--o{ space_equipment : "equipment_id"
  recurring_bookings ||--o{ bookings : "recurring_booking_id"

  members {
    uuid id PK
    string email UK
    string password_hash
    member_role role
    account_status account_status
    string first_name
    string last_name
    string phone
    string photo_url
  }
  auth_tokens {
    uuid id PK
    uuid member_id FK
    auth_token_purpose purpose
    string token_hash
    datetime expires_at
    datetime used_at
  }
  spaces {
    uuid id PK
    string name
    space_type space_type
    int capacity
    bool is_archived
  }
  equipment {
    uuid id PK
    string label UK
  }
  space_equipment {
    uuid space_id PK,FK
    uuid equipment_id PK,FK
  }
  bookings {
    uuid id PK
    uuid member_id FK
    uuid space_id FK
    datetime starts_at
    datetime ends_at
    booking_status status
    event_visibility visibility
    string title
    uuid recurring_booking_id FK
  }
  recurring_bookings {
    uuid id PK
    uuid member_id FK
    uuid space_id FK
    recurrence_frequency frequency
    int weekday
    time slot_start
    time slot_end
    date start_date
    date end_date
    event_visibility visibility
    string title
  }
```

---

## 3. Tables

### `members` (identity)

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` |
| `email` | VARCHAR(320) | UNIQUE NOT NULL |
| `password_hash` | VARCHAR | NOT NULL |
| `role` | `member_role` | NOT NULL |
| `account_status` | `account_status` | NOT NULL DEFAULT `'PENDING_EMAIL_VERIFICATION'` |
| `first_name` | VARCHAR | NULL |
| `last_name` | VARCHAR | NULL |
| `phone` | VARCHAR | NULL |
| `photo_url` | VARCHAR | NULL (bonus) |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() |

Profil = colonnes sur `members` (value object, pas de table séparée au MVP).

Lifecycle: `PENDING_EMAIL_VERIFICATION` → (verify) → `PENDING_APPROVAL` → (admin) → `ACTIVE`.

### `auth_tokens` (identity)

Single-use expiring tokens (ID-04) for email verification and password reset.

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `member_id` | UUID | FK → `members` ON DELETE CASCADE |
| `purpose` | `auth_token_purpose` | NOT NULL |
| `token_hash` | VARCHAR | NOT NULL (store hash, never raw token) |
| `expires_at` | TIMESTAMPTZ | NOT NULL |
| `used_at` | TIMESTAMPTZ | NULL when unused |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() |

### `spaces` (catalog)

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `name` | VARCHAR | NOT NULL |
| `space_type` | `space_type` | NOT NULL |
| `capacity` | INT | NOT NULL, CHECK `> 0` ; desk → `1` |
| `is_archived` | BOOLEAN | NOT NULL DEFAULT false |
| `created_at` / `updated_at` | TIMESTAMPTZ | |

### `equipment` (catalog)

Types d’équipement gérés par l’admin (entité, pas un enum).

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `label` | VARCHAR | UNIQUE NOT NULL — ex. `Projector`, `Screen`, `Whiteboard`, `Video conference` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() |

### `space_equipment` (catalog)

Association N–N Space ↔ Equipment.

| Column | Type | Constraints |
|---|---|---|
| `space_id` | UUID | FK → `spaces` ON DELETE CASCADE |
| `equipment_id` | UUID | FK → `equipment` ON DELETE RESTRICT |
| | | **PK** (`space_id`, `equipment_id`) |

### `recurring_bookings` (booking)

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `member_id` | UUID | FK → `members` |
| `space_id` | UUID | FK → `spaces` |
| `frequency` | `recurrence_frequency` | NOT NULL |
| `weekday` | INT | NULL — 0=Sunday … 6=Saturday (if weekly) |
| `slot_start` | TIME | NOT NULL (local time in opening hours) |
| `slot_end` | TIME | NOT NULL |
| `start_date` | DATE | NOT NULL |
| `end_date` | DATE | NOT NULL — max **3 months** from start (app rule) |
| `visibility` | `event_visibility` | NOT NULL DEFAULT `'PUBLIC'` |
| `title` | VARCHAR | NULL |
| `created_at` | TIMESTAMPTZ | |

### `bookings` (booking — core)

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `member_id` | UUID | FK → `members` NOT NULL |
| `space_id` | UUID | FK → `spaces` NOT NULL |
| `starts_at` | TIMESTAMPTZ | NOT NULL |
| `ends_at` | TIMESTAMPTZ | NOT NULL |
| `status` | `booking_status` | NOT NULL |
| `visibility` | `event_visibility` | NOT NULL DEFAULT `'PUBLIC'` |
| `title` | VARCHAR | NULL (hidden if private → others see busy only) |
| `recurring_booking_id` | UUID | FK → `recurring_bookings` NULL |
| `created_at` / `updated_at` | TIMESTAMPTZ | |

Checks:

```sql
CHECK (ends_at > starts_at)
-- Duration 15 min .. 4 h enforced in application (and optionally CHECK)
-- One member books the whole space; no per-booking headcount
```

### `notification_logs` (optional — notifications)

Useful for demos / debugging Mailpit; not required for BK rules.

| Column | Type | Constraints |
|---|---|---|
| `id` | UUID | PK |
| `member_id` | UUID | FK → `members` |
| `booking_id` | UUID | FK → `bookings` NULL |
| `type` | `notification_type` | NOT NULL |
| `sent_at` | TIMESTAMPTZ | NOT NULL |

---

## 4. Indexes & anti-overlap (BK-03)

```sql
-- Lookups
CREATE INDEX bookings_member_starts_idx ON bookings (member_id, starts_at);
CREATE INDEX bookings_space_starts_idx  ON bookings (space_id, starts_at);
CREATE INDEX members_status_idx         ON members (account_status);

-- Requires: CREATE EXTENSION IF NOT EXISTS btree_gist;

-- No two CONFIRMED bookings on the same space may overlap
ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (
    space_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status = 'CONFIRMED');
```

**Member concurrent bookings** (client: no overlapping bookings for one member):

```sql
ALTER TABLE bookings
  ADD CONSTRAINT bookings_member_no_overlap
  EXCLUDE USING gist (
    member_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status = 'CONFIRMED');
```

Application still runs `AvailabilityPolicy` before insert; the exclusion constraints are the concurrency safety net described in `DOMAIN.md`.

---

## 5. Mapping context → tables

| Context | Tables |
|---|---|
| Identity & Access | `members`, `auth_tokens` |
| Space Catalog | `spaces`, `equipment`, `space_equipment` |
| Booking | `bookings`, `recurring_bookings` |
| Notifications | `notification_logs` (optional) |
| Reporting | none — SQL aggregates on `bookings` / `spaces` |

---

## 6. Seed (MVP demo)

| Data | Quantity |
|---|---|
| Desks | ~50 (`DESK`, capacity 1) |
| Meeting rooms | 4 (`MEETING_ROOM`, capacity 4–12) |
| Equipment | seed Projector / Screen / … then attach to rooms |
| Admins | 1–2 (`role = ADMIN`, `ACTIVE`) |
| Members | a few `ACTIVE` + `PENDING_APPROVAL` |
| Bookings | several for “today” (dashboard) |

---

## 7. Next step

Translate this MLD into `apps/api/prisma/schema.prisma` (with Personne A) using Prisma `enum` blocks matching §1, and keep rule IDs (BK-03, …) referenced in domain tests.
