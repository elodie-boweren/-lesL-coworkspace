# MPD — Modèle Physique de Données

Traduction **physique** (PostgreSQL) du [`mld.md`](./mld.md), alignée sur  
[`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

---

## 1. Conventions

| Règle | Détail |
|---|---|
| Relations | Clés **réelles** d’implémentation (`id` PK, `member_id` FK, …) |
| Champs | Noms et types **réels** de la BDD (snake_case, types SQL) |
| Cardinalités | Une par extrémité, près de chaque table (`1..1` côté FK, `1..n` côté PK) |
| Sens des flèches | De l’**enfant** (porte la FK) vers le **parent** (détient la PK) |
| N–N | Table intermédiaire `space_equipment` |

---

## 2. Diagramme

Schéma issu du MLD uniquement (`auth_tokens` / `notification_logs` : §5, hors diagramme).  
Chaque lien : cardinalité **près de l’enfant**, puis **près du parent** (comme sur un MPD classique).

![MPD CoWork'Space](./assets/mpd.png)

---

## 3. Enums SQL

| Type | Valeurs |
|---|---|
| `member_role` | `MEMBER`, `ADMIN` |
| `account_status` | `PENDING_EMAIL_VERIFICATION`, `PENDING_APPROVAL`, `ACTIVE`, `INACTIVE` |
| `auth_token_purpose` | `EMAIL_VERIFICATION`, `PASSWORD_RESET` |
| `space_type` | `DESK`, `MEETING_ROOM` |
| `booking_status` | `CONFIRMED`, `CANCELLED` |
| `event_visibility` | `PRIVATE`, `PUBLIC` |
| `recurrence_frequency` | `DAILY`, `WEEKLY`, `MONTHLY` |
| `notification_type` | `EMAIL_VERIFICATION`, `NEW_MEMBER_PENDING`, `REGISTRATION_APPROVED`, `PASSWORD_RESET`, `BOOKING_CONFIRMATION`, `BOOKING_REMINDER`, `BOOKING_CANCELLATION`, `BOOKING_MODIFICATION` |

---

## 4. Tables

### `members`

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `email` | `varchar(320)` | UNIQUE |
| `password_hash` | `varchar` | |
| `role` | `member_role` | |
| `account_status` | `account_status` | |
| `first_name` | `varchar` | nullable |
| `last_name` | `varchar` | nullable |
| `phone` | `varchar` | nullable |
| `photo_url` | `varchar` | nullable |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

### `spaces`

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `varchar` | |
| `space_type` | `space_type` | |
| `capacity` | `int` | |
| `is_archived` | `boolean` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

### `equipment`

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `label` | `varchar` | UNIQUE |
| `created_at` | `timestamptz` | |

### `space_equipment`

| Colonne | Type | Rôle |
|---|---|---|
| `space_id` | `uuid` | PK, FK → `spaces.id` |
| `equipment_id` | `uuid` | PK, FK → `equipment.id` |

### `recurring_bookings`

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `member_id` | `uuid` | FK → `members.id` |
| `space_id` | `uuid` | FK → `spaces.id` |
| `frequency` | `recurrence_frequency` | |
| `weekday` | `int` | nullable |
| `slot_start` | `time` | |
| `slot_end` | `time` | |
| `start_date` | `date` | |
| `end_date` | `date` | |
| `visibility` | `event_visibility` | |
| `title` | `varchar` | nullable |
| `created_at` | `timestamptz` | |

### `bookings`

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `member_id` | `uuid` | FK → `members.id` |
| `space_id` | `uuid` | FK → `spaces.id` |
| `starts_at` | `timestamptz` | |
| `ends_at` | `timestamptz` | |
| `status` | `booking_status` | |
| `visibility` | `event_visibility` | |
| `title` | `varchar` | nullable |
| `recurring_booking_id` | `uuid` | FK → `recurring_bookings.id` (nullable) |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

---

## 5. Tables techniques (hors MLD)

Présentes en base / Prisma, absentes du diagramme §2 (pas dérivées du MCD).

### `auth_tokens`

Tokens à usage unique (vérif email, reset password).

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `member_id` | `uuid` | FK → `members.id` |
| `purpose` | `auth_token_purpose` | |
| `token_hash` | `varchar` | |
| `expires_at` | `timestamptz` | |
| `used_at` | `timestamptz` | nullable |
| `created_at` | `timestamptz` | |

### `notification_logs`

Journal des emails envoyés (debug / démo).

| Colonne | Type | Rôle |
|---|---|---|
| `id` | `uuid` | PK |
| `member_id` | `uuid` | FK → `members.id` |
| `booking_id` | `uuid` | FK → `bookings.id` (nullable) |
| `type` | `notification_type` | |
| `sent_at` | `timestamptz` | |

| Parent (PK) | Enfant (FK) |
|---|---|
| `members.id` | `auth_tokens.member_id` |
| `members.id` | `notification_logs.member_id` |
| `bookings.id` | `notification_logs.booking_id` |

---

## 6. Relations métier (PK → FK)

| Parent (PK) | Enfant (FK) |
|---|---|
| `members.id` | `bookings.member_id` |
| `members.id` | `recurring_bookings.member_id` |
| `spaces.id` | `bookings.space_id` |
| `spaces.id` | `recurring_bookings.space_id` |
| `spaces.id` | `space_equipment.space_id` |
| `equipment.id` | `space_equipment.equipment_id` |
| `recurring_bookings.id` | `bookings.recurring_booking_id` |

---

## 7. Mapping MLD → MPD

| MLD (logique) | MPD (table) |
|---|---|
| `Member` / `member_identifier` | `members` / `id` |
| `Space` / `space_identifier` | `spaces` / `id` |
| `Equipment` / `equipment_identifier` | `equipment` / `id` |
| `RecurringBooking` | `recurring_bookings` |
| `Booking` | `bookings` |
| `SpaceEquipment` | `space_equipment` |
| — (hors MLD) | `auth_tokens`, `notification_logs` (§5) |
