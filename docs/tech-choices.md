# Choix techniques — CoWork'Space

Décisions d’architecture pour le MVP (≈ 2 semaines).  
Complète [`DOMAIN.md`](./DOMAIN.md) (métier) et [`ci-cd.md`](./ci-cd.md) (Git / CI).

---

## 1. Stack

| Couche | Choix | Pourquoi |
|---|---|---|
| Front | React + Vite | Standard équipe, SPA rapide pour plan + calendrier |
| Routing / données front | React Router + TanStack Query | Routes protégées par rôle ; cache, chargement et erreurs des appels API sans code maison |
| Styles | CSS Modules | Styles isolés par composant, sans dépendance supplémentaire |
| API | Node.js + Fastify | Léger, schémas JSON, plugins ; `app.inject` pour tester sans serveur |
| Validation | Zod | Contrôle des entrées HTTP avant les cas d’usage |
| Données | PostgreSQL 16 + Prisma | Contraintes réelles (exclusion GiST pour BK-03), migrations versionnées, client typé |
| Auth | JWT (`@fastify/jwt`) + argon2 | Inscription → vérification email → validation **par l’admin** → `ACTIVE` (seul statut qui peut se connecter, ID-03) |
| Email | Nodemailer + Mailpit (Docker) | Vérification email, notif admin (nouvel inscrit), confirmation / rappel 24h / annulation résa |
| Tests | Jest (API) · Vitest + Testing Library (front) | Règles métier (conflits) côté API ; écrans testés comme les utilise un membre |
| Conteneurs | Docker (API, front servi par nginx) + Docker Compose (PostgreSQL, Mailpit) | Même environnement en local, en CI et au déploiement |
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

**Front** (`apps/web/src`) : `pages/` (un écran par route), `features/<contexte>/` (appels API et règles d’affichage d’un bounded context, ex. `features/identity`), `components/` (layout et UI réutilisables), `lib/apiClient.js` (seul point d’appel HTTP, base URL via `VITE_API_URL`).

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

- Prisma migrate + seed documentés dans le README  
- Publication des images Docker sur GHCR + déploiement (J6)  
- Export PDF (`pdfkit`) et recherche globale si le temps le permet  
