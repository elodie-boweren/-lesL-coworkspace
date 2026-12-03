# MCD — Modèle Conceptuel de Données

Vue **métier** des données CoWork'Space : entités abstraites et logique métier,  
pas encore de tables SQL. Aligné sur [`DOMAIN.md`](./DOMAIN.md) et [`use-cases.md`](./use-cases.md).

Le MLD (entités logiques, PK → FK) est dans [`mld.md`](./mld.md).  
Le MPD (tables PostgreSQL) est dans [`mpd.md`](./mpd.md).

---

## 1. Conventions

| Règle | Détail |
|---|---|
| Cardinalités simples | `0,1` · `1,1` |
| Cardinalités multiples | `0,n` · `1,n` |
| Association | Verbe d’action **anglais** entre deux entités |
| Niveau | Entités abstraites (métier), pas de noms de tables / types SQL |
| Identifiants | PK abstraites (`member_identifier`, `space_identifier`, …) |

La table de jonction `space_equipment` apparaît au **MLD** seulement ; au MCD, Space ↔ Equipment est une association N–N (`equips`).

---

## 2. Diagramme

Style Merise / Chen (verbe au centre, cardinalités sur chaque côté).

```mermaid
flowchart TB
  Member["Member\n———\nmember_identifier\nemail\nrole\naccountStatus\nprofile"]
  Space["Space\n———\nspace_identifier\nname\nspaceType\ncapacity\nisArchived"]
  Equipment["Equipment\n———\nequipment_identifier\nlabel"]
  Booking["Booking\n———\nbooking_identifier\ntimeSlot\nstatus\nvisibility"]
  RecurringBooking["RecurringBooking\n———\nrecurring_booking_identifier\nfrequency\nweekday\nslotStart\nslotEnd\nstartDate\nendDate\nvisibility\ntitle"]

  places((places))
  owns((owns))
  hosts((hosts))
  targets((targets))
  generates((generates))
  equips((equips))

  Member -->|"0,n"| places
  places -->|"1,1"| Booking

  Member -->|"0,n"| owns
  owns -->|"1,1"| RecurringBooking

  Space -->|"0,n"| hosts
  hosts -->|"1,1"| Booking

  Space -->|"0,n"| targets
  targets -->|"1,1"| RecurringBooking

  RecurringBooking -->|"0,n"| generates
  generates -->|"0,1"| Booking

  Space -->|"0,n"| equips
  equips -->|"0,n"| Equipment
```

---

## 3. Entités

| Entité (FR) | Nom EN | PK abstraite | Contexte | Description |
|---|---|---|---|---|
| Membre | `Member` | `member_identifier` | identity | Compte coworking (email, rôle, statut, profil) — vérif email puis approbation admin |
| Espace | `Space` | `space_identifier` | catalog | Poste (`DESK`) ou salle (`MEETING_ROOM`) |
| Équipement | `Equipment` | `equipment_identifier` | catalog | Projecteur, écran, tableau, visioconf… |
| Réservation | `Booking` | `booking_identifier` | booking | Créneau réservé par un membre sur un espace |
| Réservation récurrente | `RecurringBooking` | `recurring_booking_identifier` | booking | Règle qui génère des occurrences `Booking` |

**Reporting** et **Notifications** n’ajoutent pas d’entité métier obligatoire au MCD :  
- Reporting = lectures sur Booking / Space / Member  
- Notifications = réactions à des événements (logs techniques optionnels au MLD)

---

## 4. Relations & cardinalités

| Verbe | Entité A | Card. A | Entité B | Card. B | Règle |
|---|---|---|---|---|---|
| `places` | Member | `0,n` | Booking | `1,1` | Un membre place 0..n réservations ; chaque booking a exactement un membre |
| `owns` | Member | `0,n` | RecurringBooking | `1,1` | Un membre possède 0..n séries ; chaque série a un propriétaire |
| `hosts` | Space | `0,n` | Booking | `1,1` | Un espace accueille 0..n réservations ; chaque booking cible un espace |
| `targets` | Space | `0,n` | RecurringBooking | `1,1` | Un espace est la cible de 0..n séries |
| `generates` | RecurringBooking | `0,n` | Booking | `0,1` | Une série génère 0..n occurrences ; un booking peut être hors série |
| `equips` | Space | `0,n` | Equipment | `0,n` | Un espace a 0..n équipements ; un équipement équipe 0..n espaces |

---

## 5. Contraintes métier (rappel)

Issues de [`DOMAIN.md`](./DOMAIN.md) + décisions client :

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

## 6. Hors MCD (volontairement)

- JWT de session (infra auth)  
- Contenu des emails / templates  
- Paiement, multi-sites  
- Table de jonction `space_equipment` (MLD)  
