# Documentation — CoWork'Space

Index des docs du dépôt. Setup machine : voir le [`README`](../README.md) à la racine.

| Doc | Contenu |
|---|---|
| [DOMAIN.md](./DOMAIN.md) | Bounded contexts, context map, glossaire FR→EN, règles métier |
| [use-cases.md](./use-cases.md) | Acteurs et diagrammes de cas d’utilisation |
| [mcd.md](./mcd.md) | Modèle conceptuel de données |
| [mld.md](./mld.md) | Modèle logique (tables PostgreSQL / Prisma) |
| [tech-choices.md](./tech-choices.md) | Choix techniques et architecture MVP |
| API Swagger UI | En local : `http://localhost:3000/docs` (OpenAPI JSON : `/docs/json`) |
| [scenario-test.md](./scenario-test.md) | Parcours de test / démo inscription → réservation (FR) |
| [acceptance-test-plan.md](./acceptance-test-plan.md) | Cahier de recette EN + backlog TDD (Jest / Vitest) |
| [ci-cd.md](./ci-cd.md) | Branches, PR, CI, protection de `main` |
| [secrets.md](./secrets.md) | Scan Gitleaks (local + CI) |

## Ordre de lecture conseillé

1. Domaine + glossaire → `DOMAIN.md`  
2. Cas d’utilisation → `use-cases.md`  
3. Données → `mcd.md` puis `mld.md`  
4. Technique → `tech-choices.md`  
5. Process Git → `ci-cd.md` / `secrets.md`  
6. Recette démo → `scenario-test.md`  
7. Cahier de recette / TDD → `acceptance-test-plan.md`  

