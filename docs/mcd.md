# MCD — Modèle Conceptuel de Données

Vue **métier** des données CoWork'Space (pas de types SQL).  
Aligné sur [`DOMAIN.md`](./DOMAIN.md) et [`use-cases.md`](./use-cases.md).

Le MLD (tables PostgreSQL) est dans [`mld.md`](./mld.md).

---

## 1. Diagramme

```mermaid
erDiagram
  MEMBER ||--o{ BOOKING : places
  MEMBER ||--o{ RECURRING_BOOKING : owns

  SPACE ||--o{ BOOKING : "booked as"
  SPACE ||--o{ RECURRING_BOOKING : target
  SPACE ||--o{ SPACE_EQUIPMENT : has
  EQUIPMENT ||--o{ SPACE_EQUIPMENT : "listed on"

  RECURRING_BOOKING ||--o{ BOOKING : generates

  MEMBER {
    string email
    string role
    string accountStatus
    string profile
  }
  SPACE {
    string name
    string spaceType
    int capacity
    bool isArchived
  }
  EQUIPMENT {
    string label
  }
  BOOKING {
    datetime timeSlot
    string status
    string visibility
  }
  RECURRING_BOOKING {
    string frequency
    int weekday
    time slotStart
    time slotEnd
    date startDate
    date endDate
    string visibility
    string title
  }
```

---

## 2. Entités

| Entité (FR) | Nom EN | Contexte | Description |
|---|---|---|---|
| Membre | `Member` | identity | Compte coworking (email, rôle, statut, profil) — vérif email puis approbation admin |
| Espace | `Space` | catalog | Poste (`DESK`) ou salle (`MEETING_ROOM`) |
| Équipement | `Equipment` | catalog | Projecteur, écran, tableau, visioconf… |
| Réservation | `Booking` | booking | Créneau réservé par un membre sur un espace |
| Réservation récurrente | `RecurringBooking` | booking | Règle qui génère des occurrences `Booking` |

**Reporting** et **Notifications** n’ajoutent pas d’entité métier obligatoire au MCD :  
- Reporting = lectures sur Booking / Space / Member  
- Notifications = réactions à des événements (logs techniques optionnels au MLD)

---

## 3. Relations & cardinalités

| Relation | Cardinalité | Règle |
|---|---|---|
| Member → Booking | 1 — N | Un membre place 0..N réservations |
| Space → Booking | 1 — N | Un espace reçoit 0..N réservations |
| Member → RecurringBooking | 1 — N | |
| Space → RecurringBooking | 1 — N | |
| RecurringBooking → Booking | 1 — N | Chaque occurrence est un `Booking` (`recurringBookingId`) |
| Space — Equipment | N — N | Via association `SpaceEquipment` |

---

## 4. Contraintes métier (rappel)

Issues de [`DOMAIN.md`](./DOMAIN.md) + décisions client (§6) :

| ID | Contrainte |
|---|---|
| BK-03 | Deux réservations **actives** du même espace ne se chevauchent pas |
| BK-01/10 | Créneau valide, dans les horaires d’ouverture **9h–19h** |
| — | Durée d’un créneau : **15 min min.** / **4 h max.** |
| — | Un membre ne peut pas détenir **plusieurs réservations simultanées** (créneaux qui se chevauchent) |
| BK-05 | Un seul membre réserve l’espace entier ; les autres viennent librement (pas de headcount sur Booking). Desk = `Space.capacity` 1 |
| ID-01 | Email unique |
| ID-03 | Login seulement si `ACTIVE` (après approbation admin) |
| ID-04 | Tokens vérif / reset : usage unique, expiration |
| ID-05 | Seul un admin peut approve / deactivate / reactivate |
| ID-06 | Après vérif email → notification aux **admins** (`NEW_MEMBER_PENDING`) |
| SC-03 | Espace avec réservations futures → archivé, pas supprimé |
| — | Annulation / modification interdite moins d’**1 h** avant le début |
| — | Récurrence : horizon max **3 mois** ; occurrence en conflit → **warning, pas de booking** |

---

## 5. Hors MCD (volontairement)

- JWT de session (infra auth)  
- Contenu des emails / templates  
- Paiement, multi-sites  
