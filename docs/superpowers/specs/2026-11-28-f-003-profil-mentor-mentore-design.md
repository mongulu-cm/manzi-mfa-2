# Spécification de conception — F-003 : Créer un profil mentor ou mentoré

- **Feature ID** : `F-003`
- **Issue** : [mongulu-cm/manzi-mfa-2#16](https://github.com/mongulu-cm/manzi-mfa-2/issues/16)
- **Epic** : E-002 — Profils et matching
- **Vague** : 2
- **Exigences sources** : `R-002`, `R-004` à `R-010`, `R-060`
- **Éléments d’architecture** : `AR-005`, `AR-007`, `AR-008`
- **Dépendances** : F-002 (#9, terminée), F-017 (#13, terminée)
- **Date** : 2026-11-28
- **Statut** : Proposition à valider

---

## 1. Contexte et objectif

Après sa première connexion LinkedIn, un utilisateur possède un compte et une ligne `public.profiles` créée par trigger (nom et photo seulement, `is_onboarded = false`). F-003 lui permet de **compléter ce profil** : choisir son rôle, renseigner son parcours et sa stack, puis enregistrer un profil complet, exploitable par le matching (F-005).

F-017 a déjà livré l’essentiel du stockage : colonnes `role`, `headline`, `company_or_school`, `years_of_experience`, `linkedin_url`, `skills`, `is_onboarded`, droits `UPDATE` par colonne et RLS « propriétaire seulement ». F-003 ajoute **le référentiel de stack, la garantie de complétude en base, l’enregistrement atomique et le parcours d’interface**.

### Critères d’acceptation et réponse apportée

| Critère (issue #16) | Réponse de conception |
| --- | --- |
| Rôle mentor ou mentoré obligatoire | Écran de choix du rôle ; `role` requis par la fonction d’enregistrement et par une contrainte de complétude (§ 3.2) |
| Nom, métier, années d’expérience, école ou entreprise requis | Validation client (Nuxt UI `UForm`) **et** serveur (fonction SQL + contrainte) avec les mêmes règles (§ 4) |
| LinkedIn et stack facultatifs | Champs optionnels ; LinkedIn validé seulement s’il est saisi ; stack vide acceptée |
| Stack choisie dans le référentiel prévu | Table `public.tech_skills` ; toute valeur hors référentiel est refusée en base (§ 3.1) |
| Profil persisté et rattaché à l’identité authentifiée | Fonction `public.complete_profile` qui n’écrit que la ligne `auth.uid()` ; RLS existante (§ 3.3) |
| Pas de profil partiel silencieux | Brouillon gardé côté client jusqu’à la fin ; **une seule** écriture atomique qui passe `is_onboarded` à `true` ; contrainte qui interdit un profil « onboardé » incomplet ; erreurs affichées et brouillon conservé (§ 5) |

### Hors périmètre

- Modification, désactivation et suppression du profil après création : F-004 (#20).
- Recherche et sélection de mentors : F-005 (#21).
- **« Sujets d’aide »** (Architecture, Carrière, Soft skills, DevOps) visibles dans la maquette 3/3 : absents de l’issue et du design fonctionnel. Proposés en issue séparée (§ 9).
- Photo personnalisée : la photo LinkedIn reste utilisée (#47 prévoit la suppression du bucket `avatars`).
- CV (`resume_url`) et bio : non demandés par l’issue.

---

## 2. Parcours utilisateur

Maquettes Stitch : choix du rôle, étapes 2/3 « Parcours » et 3/3 « Expertise ». **Le lien de l’étape 1/3 dans l’issue est cassé** (node-id tronqué) ; l’étape « Identité » est déduite du fil d’étapes des autres écrans.

```
/login ──► /  (profil non complété) ──► /onboarding
                                        ├─ 0. Choix du rôle      « Je cherche un mentor » / « Je souhaite devenir mentor »
                                        ├─ Import LinkedIn si disponible ──► Coller l’URL publique ──► / (profil importé)
                                        │   « Remplir mon profil manuellement » ouvre les étapes suivantes.
                                        ├─ 1. Identité           Nom (prérempli depuis LinkedIn, modifiable)
                                        ├─ 2. Parcours           Métier*, Années d’expérience*, Entreprise ou École*, Profil LinkedIn
                                        └─ 3. Expertise          Stack (puces du référentiel, facultatif) ──► « Finaliser mon profil »
                                                                                                  │
                                                                                                  ▼
                                                                    complete_profile() ──► /  (profil affiché)
```

- **Garde de navigation** : un utilisateur connecté dont `is_onboarded = false` est redirigé vers `/onboarding` depuis toute page de l’espace ; un utilisateur déjà onboardé qui ouvre `/onboarding` est renvoyé vers `/` (la modification relève de F-004).
- **Une seule page** `/onboarding` avec un état d’étape, plutôt qu’une route par étape : le brouillon reste en mémoire (`useState`), le bouton « Retour » du navigateur et le lien « Retour » de la maquette ramènent à l’étape précédente sans perte. L’étape courante est reflétée dans l’URL (`?etape=parcours`) pour le partage et le rechargement ; un rechargement repart du brouillon conservé en `sessionStorage` (aucune donnée envoyée au serveur avant la fin).
- **Libellés selon le rôle** : « Métier » a pour aide « Ex. : Développeur Fullstack, Étudiant en informatique… » ; pour un mentoré, « Années d’expérience » accepte 0 avec le libellé « Moins d’un an ».
- **Écran final** : la page d’accueil `/` affiche le profil (rôle, métier, entreprise ou école, expérience, stack) à la place du seul nom/e-mail actuel.

---

## 3. Données

### 3.1 Référentiel de stack

Table `public.tech_skills`, déclarée dans `supabase/schemas/tech_skills.sql` :

| Colonne | Type | Rôle |
| --- | --- | --- |
| `slug` | `text` PK, `CHECK (slug ~ '^[a-z0-9][a-z0-9.+#-]{0,49}$')` | Valeur stockée dans `profiles.skills` |
| `label` | `text` NOT NULL | Libellé affiché (« Vue.js », « C# ») |
| `category` | `text` NOT NULL `CHECK` | `langage`, `frontend`, `backend`, `mobile`, `donnees`, `cloud-devops`, `outils` |
| `sort_order` | `int` NOT NULL | Ordre d’affichage dans la catégorie |
| `is_active` | `boolean` NOT NULL DEFAULT `true` | Retrait d’une valeur sans casser les profils existants |

- Lecture par `authenticated` (politique `USING (is_active)`), écriture réservée à `service_role`.
- **Contenu initial** (migration de données) : les 15 valeurs de la maquette (TypeScript, JavaScript, Python, React, Vue.js, Node.js, AWS, Docker, Kubernetes, PostgreSQL, MongoDB, Rust, Go, Tailwind CSS, GraphQL) complétées pour couvrir les profils courants de la communauté : Java, Kotlin, Swift, PHP, C#, .NET, Angular, Nuxt, Next.js, Spring, Django, Laravel, Flutter, React Native, MySQL, Redis, Azure, Google Cloud, Terraform, Linux, Git, Figma, Data Science, Machine Learning — **liste à valider** (§ 9).
- `profiles.skills` garde son type `text[]` (F-017) et contient des **slugs**. Un trigger `BEFORE INSERT OR UPDATE OF skills` appelle `private.assert_skills_in_catalog(skills)` qui lève une erreur `check_violation` si un slug est absent du référentiel actif. (Une contrainte `CHECK` ne peut pas lire une autre table.)
- Le champ libre « Autre technologie ? » de la maquette **n’est pas repris** : il contredit le critère « choisie dans le référentiel ». À la place, un lien « Une technologie manque ? Proposez-la » ouvre un e-mail vers `collectif@mongulu.cm` (§ 9).

### 3.2 Garantie de complétude

Contrainte ajoutée à `public.profiles` :

```sql
CONSTRAINT profiles_onboarded_complete CHECK (
  NOT is_onboarded OR (
    role IS NOT NULL
    AND nullif(btrim(display_name), '') IS NOT NULL
    AND (
      linkedin_details IS NOT NULL OR (
        nullif(btrim(headline), '') IS NOT NULL
        AND nullif(btrim(company_or_school), '') IS NOT NULL
        AND years_of_experience IS NOT NULL
      )
    )
  )
)
```

Le parcours manuel exige le métier, l’entreprise ou l’école et les années d’expérience pour terminer le profil. L’import exige le rôle et le nom et exploite les informations disponibles sur LinkedIn. La migration réinitialise les anciens profils marqués complets auxquels il manque un champ requis avant d’appliquer la contrainte.

`display_name` doit aussi devenir modifiable avec une longueur bornée : `CHECK (display_name IS NULL OR char_length(display_name) <= 80)` (il est déjà dans le `GRANT UPDATE` de F-017).

### 3.3 Enregistrement atomique

Fonction `public.complete_profile(p_role text, p_display_name text, p_headline text, p_company_or_school text, p_years_of_experience int, p_linkedin_url text, p_skills text[]) RETURNS public.profiles` :

- `SECURITY INVOKER` : elle s’exécute avec les droits de l’utilisateur ; la RLS `profiles_update_own` et les `GRANT` par colonne restent la frontière.
- `UPDATE public.profiles SET … , is_onboarded = true WHERE id = auth.uid() RETURNING *` : **une seule instruction**, donc tout ou rien.
- Normalise les textes (`btrim`, chaîne vide → `NULL`), dédoublonne et trie les slugs.
- Si aucune ligne n’est mise à jour (pas de profil pour cet utilisateur) : erreur `P0002` « profile_not_found » au lieu d’un succès vide.
- Refuse un second appel si `is_onboarded` est déjà vrai (`P0001` « profile_already_completed ») : la modification relève de F-004.
- `GRANT EXECUTE` à `authenticated` seulement.

Le client appelle `supabase.rpc('complete_profile', …)` depuis la SPA avec la session de l’utilisateur, comme pour la lecture du profil existante. **Aucun endpoint Nitro ni clé secrète** n’est nécessaire.

---

## 4. Règles de validation (partagées)

Les règles vivent dans `layers/mongulu/app/types/profile.ts` (déjà utilisé par F-017) sous forme d’une fonction pure `validateProfileCompletion(input)` qui retourne des erreurs **par champ**, en français, utilisables par `UForm` :

| Champ | Règle | Message |
| --- | --- | --- |
| Rôle | `mentor` ou `mentee` | « Choisissez votre rôle. » |
| Nom | requis, 2 à 80 caractères après `trim` | « Indiquez votre nom (2 à 80 caractères). » |
| Métier (`headline`) | requis, 2 à 120 caractères | « Indiquez votre métier (2 à 120 caractères). » |
| Années d’expérience | requis, entier 0 à 70 | « Indiquez un nombre d’années entre 0 et 70. » |
| Entreprise ou École | requis, 2 à 120 caractères | « Indiquez votre entreprise ou votre école (2 à 120 caractères). » |
| LinkedIn | facultatif ; si saisi, `https://…linkedin.com/…` (règle F-017) | « Saisissez une adresse LinkedIn commençant par https:// » |
| Stack | facultatif ; 0 à 30 slugs, tous dans le référentiel chargé | « Cette technologie ne fait pas partie de la liste. » |

Les mêmes limites sont imposées par la base (contraintes F-017, § 3.1, § 3.2) : la validation client sert l’ergonomie, la base fait foi.

---

## 5. Erreurs et absence de profil partiel

| Situation | Comportement |
| --- | --- |
| Champ invalide | Erreur sous le champ, associée par `aria-describedby`, focus sur le premier champ en erreur ; impossible de passer à l’étape suivante |
| Référentiel de stack indisponible | Message « La liste des technologies est indisponible. » + « Réessayer » ; l’étape reste finalisable **sans** stack (champ facultatif) |
| Échec réseau ou serveur à l’enregistrement | Alerte « Votre profil n’a pas été enregistré. Vos réponses sont conservées. » + « Réessayer » ; brouillon intact ; le profil reste `is_onboarded = false` |
| Refus de la base (contrainte, slug inconnu) | Message générique + journalisation du code d’erreur seul ; brouillon intact |
| `profile_already_completed` | Redirection vers `/` avec message informatif |
| Double clic sur « Finaliser » | Bouton désactivé et `loading` pendant l’appel |

Comme rien n’est écrit avant l’appel final et que cet appel est atomique, **aucun état intermédiaire n’existe en base**. Les erreurs sont observables via Sentry (F-020) avec le code d’erreur et l’étape, **sans** valeurs saisies.

---

## 6. Interface et composants

Conformes à `DESIGN.md` et aux maquettes (fond crème, cartes blanches, bouton primaire vert pill, police Alegreya pour les titres).

```
apps/plateforme/app/
  pages/onboarding.vue                    # orchestration des étapes, garde « déjà onboardé »
  middleware/onboarding.global.ts         # redirection vers /onboarding si profil incomplet
  composables/useProfileDraft.ts          # brouillon (useState + sessionStorage), étape courante
  composables/useTechSkills.ts            # chargement du référentiel
  components/onboarding/
    RoleChoice.vue                        # 2 cartes sélectionnables (radio group accessible)
    StepIndicator.vue                     # Identité · Parcours · Expertise (aria-current="step")
    IdentityStep.vue                      # UForm : nom
    CareerStep.vue                        # UForm : métier, expérience, entreprise/école, LinkedIn
    ExpertiseStep.vue                     # puces de stack groupées par catégorie (UCheckbox / boutons aria-pressed)
  components/profile/ProfileSummary.vue   # affichage du profil complété sur /
```

- Primitives Nuxt UI (`UForm`, `UFormField`, `UInput`, `UInputNumber` ou `USelect`, `UButton`, `UAlert`, `UBadge`) ; aucune nouvelle bibliothèque.
- Les cartes de rôle sont un groupe de boutons radio (`role="radiogroup"`), activables au clavier, avec état sélectionné non porté par la seule couleur (icône + texte).
- Les puces de stack sont des cases à cocher stylées, regroupées par catégorie avec un titre, cibles ≥ 44 × 44 px, fonctionnelles dès 320 px (retour à la ligne).
- Indicateur d’étape : texte « Étape 2 sur 3 — Parcours » lu par les technologies d’assistance ; annonce du changement d’étape et focus sur le titre de l’étape.

---

## 7. Tests

| Niveau | Contenu |
| --- | --- |
| Unitaires (`tests/unit/`) | `validateProfileCompletion` (chaque règle, espaces, Unicode, LinkedIn vide/invalide, slugs inconnus) ; brouillon (persistance `sessionStorage`, reprise, nettoyage après succès) ; mapping des erreurs Supabase vers les messages |
| pgTAP (`supabase/tests/`) | `tech_skills` lisible par `authenticated`, non modifiable ; trigger de référentiel (slug inconnu ou inactif refusé) ; contrainte de complétude (chaque champ manquant refusé) ; `complete_profile` : succès, autre utilisateur intouché, `anon` refusé, second appel refusé, absence de profil |
| Stories + interactions + axe | `RoleChoice`, `StepIndicator`, chaque étape (défaut, erreurs, chargement, référentiel indisponible, textes longs, mobile), `ProfileSummary` (mentor, mentoré, sans stack, sans LinkedIn) |
| E2E Playwright | Parcours complet mentor et mentoré avec Supabase simulé (comme les tests auth existants) ; redirection vers `/onboarding` puis `/` ; échec d’enregistrement → brouillon conservé puis succès ; navigation clavier ; 320 px |

Seuils de couverture et `fallow` existants inchangés.

---

## 8. Documentation et données personnelles

- `README.md` : section « Profils » (parcours, référentiel, fonction `complete_profile`, ajout d’une technologie au référentiel par migration).
- `PRIVACY.md` : ajouter les données professionnelles saisies (rôle, métier, années d’expérience, entreprise ou école, LinkedIn, stack), leur finalité (mise en relation) et leur visibilité (le profil complet d’un **mentor** devient visible des utilisateurs connectés via `list_active_mentors` ; celui d’un mentoré reste privé). Mettre à jour la date de version **avant** la mise en production.

---

## 9. Décisions à confirmer

1. **Champ « Autre technologie ? » de la maquette** — proposition : non repris (contradiction avec le critère « référentiel ») ; remplacé par un lien de suggestion. Alternative : suggestions stockées « en attente de validation » (relève plutôt de F-013).
2. **Contenu du référentiel** — les 15 valeurs de la maquette + la liste complémentaire du § 3.1.
3. **« Sujets d’aide »** de la maquette — hors périmètre ; ouvrir une issue dédiée si le collectif les veut dans le matching.
4. **Étape 1 « Identité »** — maquette introuvable (lien cassé) : proposition limitée au nom prérempli. Merci de corriger le lien dans l’issue si l’écran prévoit d’autres champs.
5. **Années d’expérience** — champ numérique 0–70 (colonne entière existante) plutôt qu’une liste de tranches ; le libellé « Sélectionner… » de la maquette suggère une liste.
6. **Modification du rôle après création** — non permise par F-003 ; à traiter dans F-004.
