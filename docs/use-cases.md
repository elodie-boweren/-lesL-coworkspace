# Use cases — CoWork'Space

Business view of who does what with the system. Not technical design (no API routes, no React components).

**Actors**

| Actor (FR) | Actor (EN) | Role |
|---|---|---|
| Membre | Member | Registered user who books spaces |
| Admin | Admin | Staff who validates accounts and manages the catalog / dashboard |
| Système | System | Automated jobs (email reminders, etc.) |
| Système email | Email system | External mail delivery (Mailpit in dev) |

---

## 1. Overview

```mermaid
flowchart LR
  Member((Member))
  Admin((Admin))
  System((System))
  Email((Email system))
  App[CoWork'Space]

  Member -->|Register| App
  Member -->|Log in| App
  Member -->|Book a space| App
  Member -->|View spaces| App
  Member -->|Manage profile| App
  Member -->|Cancel or edit booking| App
  Member --->|Delete account| App

  Admin -->|Approve registration| App
  Admin -->|Activate / deactivate member| App
  Admin -->|Manage spaces and equipment| App
  Admin -->|View dashboard| App

  System -->|Send 24h reminder| App
  App -->|Send email| Email
```

---

## 2. Member

```mermaid
flowchart LR
  Member((Member))
  App[CoWork'Space]

  Member --> UC1[Register]
  Member --> UC2[Confirm email]
  Member --> UC3[Receive registration validation email]
  Member --> UC4[Log in]
  Member --> UC5[Reset password]
  Member --> UC6[View spaces]
  Member --> UC7[Book a desk or room]
  Member --> UC8[Create recurring booking]
  Member --> UC9[Edit or cancel booking]
  Member --> UC10[View my bookings]
  Member --> UC11[Update profile]
  Member --> UC12[Delete account]

  UC1 -.-> App
  UC2 -.-> App
  UC3 -.-> App
  UC4 -.-> App
  UC5 -.-> App
  UC6 -.-> App
  UC7 -.-> App
  UC8 -.-> App
  UC9 -.-> App
  UC10 -.-> App
  UC11 -.-> App
  UC12 -.-> App
```

| Use case | Goal | Preconditions | Notes |
|---|---|---|---|
| Register | Create an account | — | Often stays `pending` until admin approval |
| Confirm email | Prove email ownership | Registration started | Token link |
| Receive registration validation email | Account approved | Registration approved by admin | |
| Log in | Open a session | Account active | |
| Reset password | Recover access | Valid email | |
| View spaces | See desks / rooms (cards) and availability | Logged in | |
| Book a desk or room | Lock a time slot | Active member ; space exists | Conflict → error |
| Create recurring booking | Repeat a slot | Same as book | Team rule if one occurrence conflicts |
| Edit or cancel booking | Change or free a slot | Owns the booking ; within allowed window | Triggers cancellation email |
| View my bookings | See history / upcoming | Logged in | |
| Update profile | Change personal data | Logged in | Photo = optional bonus |
| Delete account | Remove all personal info | Logged in | Account archived for set amount of time before permanent deletion (RGPD)

---

## 3. Admin

```mermaid
flowchart LR
  Admin((Admin))
  App[CoWork'Space]

  Admin --> A1[Approve registration]
  Admin --> A2[Activate / deactivate member]
  Admin --> A3[List members]
  Admin --> A4[Create / edit / delete space]
  Admin --> A5[Manage equipment]
  Admin --> A6[View dashboard]
  Admin --> A7[Export bookings PDF]

  A1 -.-> App
  A2 -.-> App
  A3 -.-> App
  A4 -.-> App
  A5 -.-> App
  A6 -.-> App
  A7 -.-> App
```

| Use case | Goal | Notes |
|---|---|---|
| Approve registration | Turn pending account into active member | Manual validation |
| Activate / deactivate member | Grant or revoke booking rights | |
| List members | Browse accounts | |
| Create / edit / delete space | Maintain desk / room catalog | Incl. capacity, type |
| Manage equipment | Attach gear to spaces | |
| View dashboard | See today’s bookings + weekly occupancy | |
| Export bookings PDF | Download a report | Bonus if time |

---

## 4. System (automated)

```mermaid
flowchart LR
  System((System))
  App[CoWork'Space]
  Email((Email system))

  System -->|Every tick / cron| R1[Send 24h booking reminder]
  App -->|On booking created| R2[Send confirmation email]
  App -->|On booking cancelled| R3[Send cancellation email]
  App -->|On booking modification| R4[Send modification validation or rejection email]
  App -->|On registration| R5[Send email verification to member]
  App -->|On email verified| R5b[Notify admins — pending approval]
  App -->|On registration validation by admin| R6[Send confirmation of registration email]
  App -->|On password reset| R7[Send reset link]

  R1 --> Email
  R2 --> Email
  R3 --> Email
  R4 --> Email
  R5 --> Email
  R6 --> Email
  R7 --> Email
```

| Use case | Trigger | Actor |
|---|---|---|
| Send confirmation email | Booking created | System via app |
| Send cancellation email | Booking cancelled | System via app |
| Send modification email | Booking unchanged or changed | System via app |
| Send 24h reminder | Cron (~24h before start) | System |
| Send email verification | Registration (`MemberRegistered`) | System via app |
| Notify admins new member pending | Email verified (`MemberEmailVerified`) | System via app |
| Send registration validation email | Registration validation | System via app | 
| Send reset link | Password reset requested | System via app |

---

## 5. Mapping to bounded contexts

| Use cases (group) | Bounded context |
|---|---|
| Register, log in, reset password, profile, approve / activate member, delete account | Identity & Access |
| List / CRUD spaces, equipment | Space Catalog |
| Book, recur, edit, cancel, my bookings, conflicts | Booking (core) |
| All email / reminder flows | Notifications |
| Dashboard, occupancy, export PDF, admin member lists (orchestration) | Operations (Pilotage) |

---

## 6. Critical scenarios (short)

### Book a space (happy path)

1. Active member chooses desk or room
2. Picks date / time slot
3. System checks conflicts
4. Booking is created
5. Confirmation email is sent

**Alt.** Slot taken → error, no booking.

### Approve registration

1. Admin opens pending members
2. Approves one account
3. Member status becomes `active`
4. Member receives automated email
5. Member can log in and book

---

## Out of scope (MVP)

- Payments / subscriptions  
- Multi-site coworking  
- Chat / messaging between members
