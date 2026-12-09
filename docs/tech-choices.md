# Choix techniques — CoWork'Space

Décisions d’architecture pour le MVP (≈ 2 semaines).  
Complète [`DOMAIN.md`](./DOMAIN.md) (métier) et [`ci-cd.md`](./ci-cd.md) (Git / CI).

---

## 1. Stack

| Couche | Choix | Pourquoi |
|---|---|---|
| Front | React + Vite | Standard équipe, SPA rapide pour plan + calendrier |
| API | Node.js + Fastify | Léger, schémas JSON, plugins ; déjà amorcé dans `apps/api` |
| API docs | `@fastify/swagger` + `@fastify/swagger-ui` | OpenAPI UI at `/docs` (JSON at `/docs/json`) |
| Données | PostgreSQL 16 + Prisma *(à venir)* | Contraintes réelles (exclusion GiST pour BK-03), SQL mature |
| Auth | JWT + mots de passe hashés | Compte activé **par l’admin** (pas de vérif email membre) |
| Email | Nodemailer + Mailpit (Docker) | MVP : notif admin (nouvel inscrit) + confirmation / rappel 24h / annulation résa |
| Tests | Jest + Supertest | API + règles métier (conflits) |
| Monorepo | `apps/api`, `apps/web`, `docs/` | Une PR, un CI, frontières DDD en dossiers |
| Qualité Git | Husky + Commitlint + Gitleaks | Messages conventionnels + pas de secrets |

Node version : voir [`.nvmrc`](../.nvmrc).

---

## 2. Architecture applicative

- **Monolithe modulaire** : un process API, plusieurs bounded contexts (`booking`, `identity`, `catalog`, `notification`, `reporting`).
- **DDD “juste assez”** : full DDD sur **Booking** ; CRUD léger sur Catalog ; Notifications pilotées par événements.
- **Hexagone / ports** dans Booking : le domaine ne dépend pas de Fastify ni Prisma (`DOMAIN.md` §5).
- **Pas de microservices** au MVP.

```text
HTTP (Fastify)
  → application (use cases)
    → domain (entities, policies, events)
  ← infrastructure (Prisma, Nodemailer, Clock)
```

---

## 3. Données & concurrence

| Sujet | Décision |
|---|---|
| Schéma | Voir [`mld.md`](./mld.md) |
| Anti double-booking | Policy applicative **+** contrainte `EXCLUDE` GiST PostgreSQL |
| Soft archive espaces | `is_archived` (SC-03) |
| Une DB | Schéma unique ; ownership par module code |

---

## 4. Décisions produit déjà figées (client)

| Sujet | Décision |
|---|---|
| Horaires | 9h–19h |
| Durée réservation | 15 min min. / 4 h max. |
| Plusieurs résas simultanées / membre | Non |
| Annulation / modif | Interdit &lt; 1 h avant le début |
| Récurrence | Horizon 3 mois ; conflit → warning, pas de booking |
| Événement privé | Les autres voient seulement le créneau occupé |

Source : [`DOMAIN.md`](./DOMAIN.md) §6.

---

## 5. Hors scope technique (MVP)

- Paiement / abonnements  
- Multi-sites  
- Event sourcing complet  
- Preview deploy / Kubernetes  

---

## 6. Évolutions prévues

- Jobs CI `api` / `web` (lint, test, build) à la place du check structure minimal  
- Prisma migrate + seed documentés dans le README  
- Export PDF (`pdfkit`) et recherche globale si le temps le permet  
