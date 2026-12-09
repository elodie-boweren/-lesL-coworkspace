# Scénario de test — parcours nominal

Parcours bout-en-bout pour la démo / recette MVP.  
Prérequis : Docker (Postgres + Mailpit), API démarrée, seed chargé.

Voir aussi [`use-cases.md`](./use-cases.md) (fiches UC), [`DOMAIN.md`](./DOMAIN.md) (règles BK / ID) et le cahier de recette EN [`acceptance-test-plan.md`](./acceptance-test-plan.md) (checklist QA + vagues TDD).

---

## 0. Préparation

1. `cp .env.example .env` et renseigner le mot de passe  
2. `docker compose up -d` → db healthy, Mailpit sur <http://localhost:8025>  
3. `cd apps/api && npm install && npm run dev` (ou commandes README)  
4. Seed : 50 desks, 4 rooms, 1 admin, membres de démo  
5. Comptes connus (à documenter dans le seed / README) :
   - Admin : `admin@cowork.local`  
   - Membre actif : `member@cowork.local`  
   - (optionnel) compte à valider : inscription fraîche  

---

## 1. Inscription → validation admin → première réservation

Pas de confirmation d’email par le membre. L’admin valide le compte.

| Étape | Acteur | Action | Résultat attendu |
|---|---|---|---|
| 1.1 | Visiteur | S’inscrit (email + mot de passe + profil) | Compte `PENDING_APPROVAL` |
| 1.2 | Système | Notifie les **admins** | Email “nouvel inscrit” dans Mailpit (destinataire admin) |
| 1.3 | Admin | Approuve l’inscription | Statut → `ACTIVE` |
| 1.4 | Membre | Se connecte | Session / JWT OK |
| 1.5 | Membre | Consulte le plan / la liste des espaces | Desks + rooms visibles |
| 1.6 | Membre | Réserve un desk (créneau dans 9h–19h, 15 min–4 h) | `Booking` `CONFIRMED` ; **email de confirmation** au membre (Mailpit) |
| 1.7 | Membre | Retente le **même** créneau sur le même desk | Erreur conflit (BK-03) ; pas de 2ᵉ booking |
| 1.8 | Membre | Annule une réservation future (≥ 1 h avant) | Statut `CANCELLED` ; **email d’annulation** au membre |
| 1.9 | Cron / job | Stub rappel 24 h | **Email de rappel** au membre (si créneau J+1) |

**Critère de succès global :** inscription → approbation admin → réservation sans double-booking, avec les **3 emails membre** + **1 email admin** visibles dans Mailpit.

---

## 2. Cas admin (smoke)

| Étape | Action | Résultat |
|---|---|---|
| 2.1 | Liste des membres pending | Nouveau compte visible |
| 2.2 | CRUD / archive d’un espace test | Espace archivé, plus bookable |
| 2.3 | Dashboard | Réservations du jour + taux d’occupation semaine (chiffres cohérents avec le seed) |

---

## 3. Cas d’échec à vérifier

| Cas | Attendu |
|---|---|
| Login compte `PENDING_APPROVAL` ou `INACTIVE` | Refus (ID-03) |
| Créneau hors 9h–19h ou durée &lt; 15 min / &gt; 4 h | Refus |
| 2ᵉ réservation qui chevauche la première (même membre) | Refus (règle client) |
| Annulation &lt; 1 h avant le début | Refus |
| Récurrence 3 mois avec une occurrence prise | Warning ; **pas** de booking sur le conflit ; les autres occurrences OK |

---

## 4. Emails MVP (checklist Mailpit)

| Email | Destinataire | Déclencheur |
|---|---|---|
| Nouvel inscrit en attente | Admin(s) | Inscription |
| Confirmation de réservation | Membre | Booking créé |
| Rappel 24 h | Membre | Cron |
| Annulation | Membre | Booking annulé |

Pas d’email de vérif de compte ni de reset password au MVP.

---

## 5. Automatisation

- API : **Jest** · Web : **Vitest**  
- Backlog détaillé et statuts → [`acceptance-test-plan.md`](./acceptance-test-plan.md) §8  
- Ce document reste le **scénario manuel / démo** de référence  

Cocher les étapes lors de la répétition soutenance (J10).
