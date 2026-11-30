# Use cases — CoWork'Space

Business view of who does what with the system. Not technical design (no API routes, no React components).

Bounded contexts and glossary: [DOMAIN.md](./DOMAIN.md). Data model: [mcd.md](./mcd.md) / [mld.md](./mld.md).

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
  Member -->|View floor plan| App
  Member -->|Manage profile| App
  Member -->|Cancel or edit booking| App

  Admin -->|Approve registration| App
  Admin -->|Activate / deactivate member| App
  Admin -->|Manage spaces and equipment| App
  Admin -->|View dashboard| App

  System -->|Send 24h reminder| App
  App -->|Notify admin on registration| Email
  App -->|Booking emails| Email
```

---

## 2. Member

```mermaid
flowchart LR
  Member((Member))
  App[CoWork'Space]

  Member --> UC1[Register]
  Member --> UC2[Log in]
  Member --> UC3[View floor plan]
  Member --> UC4[Book a desk or room]
  Member --> UC5[Create recurring booking]
  Member --> UC6[Edit or cancel booking]
  Member --> UC7[View my bookings]
  Member --> UC8[Update profile]

  UC1 -.-> App
  UC2 -.-> App
  UC3 -.-> App
  UC4 -.-> App
  UC5 -.-> App
  UC6 -.-> App
  UC7 -.-> App
  UC8 -.-> App
```

| Use case | Goal | Preconditions | Notes |
|---|---|---|---|
| Register | Create an account | — | Status `PENDING_APPROVAL` ; **admins** are emailed |
| Log in | Open a session | Account `ACTIVE` | No email self-verification |
| View floor plan | See desks / rooms layout | Logged in | |
| Book a desk or room | Lock a time slot | Active member ; space exists | Conflict → error ; confirmation email |
| Create recurring booking | Repeat a slot | Same as book | Conflicting occurrence → warning, no booking |
| Edit or cancel booking | Change or free a slot | Owns the booking ; ≥ 1 h before start | Cancellation email |
| View my bookings | See history / upcoming | Logged in | |
| Update profile | Change personal data | Logged in | Photo = optional bonus |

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
| Approve registration | Turn `PENDING_APPROVAL` into `ACTIVE` | Manual validation (no member email verify) |
| Activate / deactivate member | Grant or revoke booking rights | |
| List members | Browse accounts | Incl. pending registrations |
| Create / edit / delete space | Maintain desk / room catalog | Incl. capacity, type |
| Manage equipment | Attach gear to spaces | |
| View dashboard | See today’s bookings + weekly occupancy | |
| Export bookings PDF | Download a report | Bonus if time |

---

## 4. System (automated) — emails

MVP emails only:

```mermaid
flowchart LR
  System((System))
  App[CoWork'Space]
  Email((Email system))

  App -->|MemberRegistered| N0[Email admins — new pending member]
  App -->|BookingConfirmed| N1[Email member — confirmation]
  System -->|Cron ~24h before| N2[Email member — reminder]
  App -->|BookingCancelled| N3[Email member — cancellation]

  N0 --> Email
  N1 --> Email
  N2 --> Email
  N3 --> Email
```

| Use case | Trigger | Recipient |
|---|---|---|
| Notify admins of new registration | `MemberRegistered` | Admin(s) |
| Send confirmation email | Booking created | Member |
| Send 24h reminder | Cron (~24h before start) | Member |
| Send cancellation email | Booking cancelled | Member |

**Not in MVP:** member email verification, “account approved” mail, password-reset mail, reschedule mail.

---

## 5. Mapping to bounded contexts

| Use cases (group) | Bounded context |
|---|---|
| Register, log in, profile, approve / activate member | Identity & Access |
| Floor plan, CRUD spaces, equipment | Space Catalog |
| Book, recur, edit, cancel, my bookings, conflicts | Booking (core) |
| Admin notify + booking confirmation / reminder / cancellation | Notifications |
| Dashboard, occupancy, export PDF | Reporting (Pilotage) |

---

## 6. Critical scenarios (short)

### Register + admin approval

1. Visitor registers → `PENDING_APPROVAL`  
2. Admins receive a notification email  
3. Admin approves → `ACTIVE`  
4. Member can log in and book  

### Book a space (happy path)

1. Active member chooses desk or room  
2. Picks date / time slot  
3. System checks conflicts  
4. Booking is created  
5. Confirmation email is sent to the member  

**Alt.** Slot taken → error, no booking.

---

## Out of scope (MVP)

- Payments / subscriptions  
- Multi-site coworking  
- Chat / messaging between members  
- Member email self-verification / password-reset emails  
