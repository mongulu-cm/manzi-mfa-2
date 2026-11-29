# F-003 : Créer un profil mentor ou mentoré — Plan d’implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permettre à un utilisateur connecté de compléter son profil (rôle, nom, métier, expérience, entreprise ou école, LinkedIn et stack facultatifs) en un parcours de trois étapes, enregistré en une seule écriture atomique et exploitable par le matching.

**Architecture:** Référentiel `public.tech_skills` + trigger de validation des slugs ; contrainte `profiles_onboarded_complete` ; fonction `public.complete_profile` (`SECURITY INVOKER`) appelée depuis la SPA avec la session utilisateur ; page `/onboarding` à étapes avec brouillon client ; middleware global de redirection.

**Tech Stack:** Nuxt 4 (SPA plateforme), Vue 3, Nuxt UI, TypeScript strict, Supabase déclaratif + pgTAP, Vitest, Storybook (interactions + axe), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-f-003-profil-mentor-mentore-design.md`

## Global Constraints

- Schéma : modifier d’abord `supabase/schemas/`, puis `npx supabase db schema declarative sync -f <nom> --no-apply` ; relire et versionner migration + déclaratif ensemble. Les données du référentiel vont dans une migration de données distincte.
- Aucune écriture du profil avant « Finaliser mon profil » ; aucune valeur saisie dans les journaux ni dans Sentry.
- `DESIGN.md` fait foi ; primitives Nuxt UI ; aucune nouvelle dépendance.
- Accessibilité : clavier, focus visible, erreurs associées aux champs, cibles ≥ 44 × 44 px, 320 px sans défilement horizontal.
- Couverture : 95 % statements, 85 % branches, 100 % fonctions et lignes ; `npx fallow --ci` propre.

## Review Focus

- `complete_profile` : une seule instruction `UPDATE … WHERE id = auth.uid()`, `SECURITY INVOKER`, refus du second appel.
- Contrainte de complétude compatible avec les lignes existantes (`is_onboarded = false`).
- Trigger de référentiel : slug inconnu **ou inactif** refusé ; profils existants non revalidés tant que `skills` n’est pas modifié.
- Middleware : pas de boucle de redirection entre `/`, `/login` et `/onboarding` ; comportement quand le profil ne se charge pas.
- Brouillon `sessionStorage` effacé après succès et à la déconnexion.

---

### Task 1: Référentiel de stack

**Files:**
- Create: `supabase/schemas/tech_skills.sql`, `supabase/migrations/<ts>_tech_skills.sql` (généré), `supabase/migrations/<ts>_seed_tech_skills.sql`
- Create: `supabase/tests/tech_skills.test.sql`

- [ ] Déclarer `public.tech_skills` (spec § 3.1), RLS, lecture `authenticated` des lignes actives, écriture `service_role`.
- [ ] Déclarer `private.assert_skills_in_catalog(text[])` et le trigger `BEFORE INSERT OR UPDATE OF skills ON public.profiles`.
- [ ] Générer la migration, la relire ; écrire la migration de données avec la liste validée.
- [ ] pgTAP : lecture autorisée, écriture refusée à `authenticated` ; slug inconnu et slug inactif refusés ; tableau vide accepté.

### Task 2: Complétude et enregistrement atomique

**Files:**
- Modify: `supabase/schemas/profiles.sql`
- Create: `supabase/migrations/<ts>_complete_profile.sql` (généré)
- Modify: `supabase/tests/profiles.test.sql`

- [ ] Réinitialiser les profils précédemment marqués complets auxquels il manque des données requises dans la migration `20261128161010_reset_incomplete_onboarding.sql`, avant d’ajouter `profiles_onboarded_complete` et la borne de longueur de `display_name`.
- [ ] Déclarer `public.complete_profile(...)` (spec § 3.3), `GRANT EXECUTE` à `authenticated` seulement.
- [ ] pgTAP : chaque champ requis manquant refusé ; succès nominal ; un autre profil n’est jamais modifié ; `anon` refusé ; second appel `profile_already_completed` ; utilisateur sans profil `profile_not_found` ; textes normalisés, slugs dédoublonnés.

### Task 3: Validation partagée et accès aux données

**Files:**
- Modify: `layers/mongulu/app/types/profile.ts`
- Create: `apps/plateforme/app/utils/profile.ts`
- Test: `tests/unit/profile-completion.test.ts`, `tests/unit/profile-client.test.ts`

- [ ] `ProfileCompletionInput`, `validateProfileCompletion(input, knownSlugs)` → erreurs par champ (spec § 4).
- [ ] `completeProfile(client, input)` (appel RPC, mapping des codes `P0001`, `P0002`, `23514`, réseau vers des erreurs typées) et `loadTechSkills(client)`.
- [ ] Tests : chaque règle et chaque message ; mapping d’erreurs ; aucune valeur saisie dans les messages.

### Task 4: Brouillon et redirections

**Files:**
- Create: `apps/plateforme/app/composables/useProfileDraft.ts`, `apps/plateforme/app/composables/useTechSkills.ts`, `apps/plateforme/app/middleware/onboarding.global.ts`
- Modify: `apps/plateforme/app/utils/auth.ts` (exposer `is_onboarded` / profil complet, nettoyer le brouillon à la déconnexion)
- Test: `tests/unit/profile-draft.test.ts`, `tests/unit/onboarding-middleware.test.ts`

- [ ] Brouillon `useState` + `sessionStorage` (lecture/écriture protégées par `try/catch`), étape courante synchronisée avec `?etape=`.
- [ ] Middleware : profil incomplet → `/onboarding` ; complet sur `/onboarding` → `/` ; anonyme → comportement existant ; erreur de chargement du profil → pas de redirection (la page affiche l’erreur).
- [ ] Tests des cas de redirection et de la persistance du brouillon.

### Task 5: Composants d’étapes

**Files:**
- Create: `apps/plateforme/app/components/onboarding/{RoleChoice,StepIndicator,IdentityStep,CareerStep,ExpertiseStep}.vue`
- Create: `apps/plateforme/stories/onboarding/*.stories.ts`

- [ ] Implémenter selon spec § 6 et les maquettes (`DESIGN.md` pour couleurs, typographie, rayons).
- [ ] Stories : défaut, erreurs, chargement, référentiel indisponible, données longues, mobile ; interactions (sélection du rôle au clavier, passage d’étape bloqué si invalide, sélection de puces) ; axe sans violation sérieuse.

### Task 6: Page `/onboarding` et affichage du profil

**Files:**
- Create: `apps/plateforme/app/pages/onboarding.vue`, `apps/plateforme/app/components/profile/ProfileSummary.vue`, `apps/plateforme/stories/profile/ProfileSummary.stories.ts`
- Modify: `apps/plateforme/app/pages/index.vue`, `apps/plateforme/app/components/auth/ProfileWelcome.vue`

- [ ] Orchestration des étapes, focus sur le titre à chaque changement, bouton « Finaliser » `loading`/désactivé, alertes d’erreur du § 5, nettoyage du brouillon et redirection après succès.
- [ ] `ProfileSummary` sur `/` (mentor, mentoré, sans stack, sans LinkedIn).

### Task 7: E2E

**Files:**
- Modify: `tests/e2e/sites.test.mjs` (ou nouveau `tests/e2e/onboarding.test.mjs`)

- [ ] Parcours mentor et mentoré avec Supabase simulé ; échec d’enregistrement puis succès sans perte du brouillon ; profil déjà complet redirigé ; clavier seul ; 320 px et desktop.

### Task 8: Documentation

**Files:**
- Modify: `README.md`, `PRIVACY.md`

- [ ] README : section « Profils » (parcours, référentiel, ajout d’une technologie, `complete_profile`).
- [ ] PRIVACY : données professionnelles, finalité, visibilité des profils mentors, date de version.

### Task 9: Vérification finale

- [ ] `npm run check`
- [ ] `npm run test:coverage`
- [ ] `npx playwright install chromium && npm run build:storybook && npm run test:stories`
- [ ] `npm run test:e2e`
- [ ] `npx supabase start` puis `npm run test:db`
- [ ] `npx fallow --ci --format compact`
- [ ] PR en **Draft**, suivie avec `ce-babysit-pr` jusqu’à CI verte ; passage en Ready uniquement sur accord explicite de l’utilisateur.
