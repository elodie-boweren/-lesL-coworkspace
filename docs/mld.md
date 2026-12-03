# MLD — Modèle Logique de Données

Traduction **logique** du [`mcd.md`](./mcd.md) : entités et relations, encore **indépendantes d’un SGBD**.  
Noms en **anglais** (glossaire [`DOMAIN.md`](./DOMAIN.md)).

Le MPD (PostgreSQL) est dans [`mpd.md`](./mpd.md) ; implémentation Prisma : `apps/api/prisma/schema.prisma`.

---

## 1. Conventions

| Règle | Détail |
|---|---|
| Relations | Clé primaire → clé étrangère : `*_identifier` **PK → FK** (même nom côté enfant) |
| Types | Généraux seulement : `string`, `int`, `bool`, `datetime`, `date`, `time` |
| Listes fermées | Typées `string` ; valeurs autorisées listées en §3 (pas d’ENUM SQL ici) |
| N–N du MCD | Association `equips` → entité intermédiaire `SpaceEquipment` |
| Diagramme | Pas de verbe d’action, pas de cardinalité |
| Niveau | Entités **logiques** (pas encore tables concrètes / types SGBD) |

---

## 2. Diagramme

Flèches : entité qui **porte la FK** → entité qui **détient la PK**.

![MLD CoWork'Space](./assets/mld.png)

---

## 3. Entités logiques

Listes fermées (valeurs métier, typées `string`) :

| Attribut | Valeurs |
|---|---|
| `role` | `MEMBER`, `ADMIN` |
| `accountStatus` | `PENDING_EMAIL_VERIFICATION`, `PENDING_APPROVAL`, `ACTIVE`, `INACTIVE` |
| `spaceType` | `DESK`, `MEETING_ROOM` |
| `status` (Booking) | `CONFIRMED`, `CANCELLED` |
| `visibility` | `PRIVATE`, `PUBLIC` |
| `frequency` | `DAILY`, `WEEKLY`, `MONTHLY` |

### Member

| Attribut | Type | Rôle |
|---|---|---|
| `member_identifier` | string | PK |
| `email` | string | |
| `password` | string | hash côté physique |
| `role` | string | |
| `accountStatus` | string | |
| `firstName` | string | profil (MCD : `profile`) |
| `lastName` | string | |
| `phone` | string | |
| `photoUrl` | string | |

### Space

| Attribut | Type | Rôle |
|---|---|---|
| `space_identifier` | string | PK |
| `name` | string | |
| `spaceType` | string | |
| `capacity` | int | |
| `isArchived` | bool | |

### Equipment

| Attribut | Type | Rôle |
|---|---|---|
| `equipment_identifier` | string | PK |
| `label` | string | |

### RecurringBooking

| Attribut | Type | Rôle |
|---|---|---|
| `recurring_booking_identifier` | string | PK |
| `member_identifier` | string | FK → Member |
| `space_identifier` | string | FK → Space |
| `frequency` | string | |
| `weekday` | int | |
| `slotStart` | time | |
| `slotEnd` | time | |
| `startDate` | date | |
| `endDate` | date | |
| `visibility` | string | |
| `title` | string | |

### Booking

`timeSlot` du MCD → `startsAt` + `endsAt`.

| Attribut | Type | Rôle |
|---|---|---|
| `booking_identifier` | string | PK |
| `member_identifier` | string | FK → Member |
| `space_identifier` | string | FK → Space |
| `startsAt` | datetime | |
| `endsAt` | datetime | |
| `status` | string | |
| `visibility` | string | |
| `title` | string | |
| `recurring_booking_identifier` | string | FK → RecurringBooking (nullable) |

### SpaceEquipment

Issue de l’association N–N `equips` du MCD. PK composite = les deux FK.

| Attribut | Type | Rôle |
|---|---|---|
| `space_identifier` | string | PK, FK → Space |
| `equipment_identifier` | string | PK, FK → Equipment |

---

## 4. Relations PK → FK

| PK | FK |
|---|---|
| `Member.member_identifier` | `Booking.member_identifier` |
| `Member.member_identifier` | `RecurringBooking.member_identifier` |
| `Space.space_identifier` | `Booking.space_identifier` |
| `Space.space_identifier` | `RecurringBooking.space_identifier` |
| `Space.space_identifier` | `SpaceEquipment.space_identifier` |
| `Equipment.equipment_identifier` | `SpaceEquipment.equipment_identifier` |
| `RecurringBooking.recurring_booking_identifier` | `Booking.recurring_booking_identifier` |

---

## 5. Vers le modèle physique

Voir [`mpd.md`](./mpd.md) pour les tables SQL, enums, PK/FK réels et tables techniques  
(`auth_tokens`, `notification_logs`). Implémentation : `apps/api/prisma/schema.prisma`.
