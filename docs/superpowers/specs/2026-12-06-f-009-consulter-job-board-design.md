# Spécification de conception — F-009 : Consulter le Job Board

- **Feature ID** : `F-009`
- **Issue** : [mongulu-cm/manzi-mfa-2#17](https://github.com/mongulu-cm/manzi-mfa-2/issues/17)
- **Epic** : E-004 — Job Board et Ressources
- **Vague** : 2
- **Exigences sources** : `R-054`
- **Éléments d’architecture** : `AR-005`, `AR-007`, `AR-008`
- **Date** : 2026-12-06
- **Statut** : Validée (accès réservé aux membres connectés, plan validé le 2026-12-06)

---

## 1. Contexte et objectif

Un membre parcourt les offres communautaires (emploi, stage, alternance), identifie leur type et trouve les informations nécessaires pour candidater.

### Décisions prises

| Question | Décision | Raison |
| --- | --- | --- |
| Droit de lecture au lancement | **Membres connectés**, dans `apps/plateforme` (décision de Franck, 2026-12-06) | Question ouverte dans l’issue ; commencer fermé est réversible |
| Source des données | Table `public.job_offers`, **créée par F-010** (#18) | F-009 ne fait que lire ; un seul propriétaire du schéma évite deux migrations concurrentes |
| Statut « active » | `status = 'active'` (valeurs F-010 : `active`, `closed`, `withdrawn`) | Aligné avec F-010 |

### Critères d’acceptation et réponse apportée

| Critère (issue #17) | Réponse de conception |
| --- | --- |
| Seules les offres actives par défaut | Requête filtrée `status = 'active'`, triée par `created_at` décroissant ; la RLS de F-010 limite déjà la lecture aux offres actives |
| Type visible | Badge texte « Emploi », « Stage » ou « Alternance » sur chaque carte et dans le détail ; filtre par type |
| Informations pour poursuivre | Détail : titre, entreprise, lieu, description, date de publication et action de candidature (lien externe ou email) |
| États vide, chargement, erreur | Squelettes au chargement, message vide (global ou par filtre), `UAlert` d’erreur avec « Réessayer » |
| Politique d’accès configurable | Policy SELECT `authenticated` séparée et nommée (F-010) ; ouverture publique = ajout d’une policy `anon` + middleware conditionné par une option de config (§ 5) |

### Hors périmètre

- Publication, modification, fermeture d’offres (F-010, F-011) ; seule la suppression par l’auteur de l’offre est exposée sur le détail.
- Recherche plein texte, favoris, candidature intégrée, alertes.
- Page publique sur la vitrine (à réévaluer si l’accès devient public).

---

## 2. Données lues

Colonnes lues dans `job_offers` (schéma F-010, `supabase/schemas/job_offers.sql`) : `id`, `type` (`emploi` | `stage` | `alternance`), `title`, `company`, `location`, `description`, `apply_url`, `apply_email`, `created_at`. `status` n’est pas exposé à l’interface ; `author_id` est lu par la seule requête du détail (`JOB_OFFER_DETAIL_COLUMNS`), uniquement pour savoir si le membre connecté est l’auteur (`isJobOfferAuthor`), et n’est jamais affiché. La RLS F-010 (`job_offers_read_active`) limite la lecture des membres connectés aux offres `active` ; l’auteur lit aussi les siennes (`job_offers_read_own`), d’où le filtre explicite `status = 'active'` côté client.

- `JobOfferType` dans `apps/plateforme/app/utils/job-offers.ts` (F-010) ; `jobOfferTypeLabel`, `applyAction(offer)` (lien `https:` ou `mailto:` ; aucune action si aucune donnée valide) et `publishedAgo` dans `apps/plateforme/app/utils/job-board.ts`.
- Composables `useJobOffers()` (liste, `load(type)`) et `useJobOffer()` (détail, `load(id)`) via le client Supabase existant (`utils/supabase.ts`), états `loading` / `ready` / `error` et données ; une réponse arrivée après une nouvelle demande est ignorée. Colonnes sélectionnées explicitement ; aucune donnée de l’auteur exposée au-delà de ce que la RLS autorise.

---

## 3. Pages

Alignées sur les maquettes Stitch « Job Board » et « Détail d’une offre » (validé par Franck le 2026-12-08), sans les éléments hors périmètre (recherche, filtre de lieu, favoris, salaire, logos, tags de technologies, missions, notifications).

### 3.1 Liste `/offres`

- `definePageMeta({ middleware: 'auth' })`, `useSeoMeta` (« Offres — Manzi-mfa »).
- H1 « Opportunités Tech » et texte d’introduction ; filtre en pilule segmentée (Toutes les offres, Emploi, Stage, Alternance), `aria-pressed`, synchronisé avec `?type=`. Le libellé « Emploi » (et non « CDI ») suit le type en base.
- Grille de `JobsOfferCard` (`components/jobs/`) : badge de type (Status Badge de `DESIGN.md`), ancienneté relative (« Il y a 2 jours », date complète en `title`), titre, entreprise et lieu avec icônes, bouton « Voir l’offre » (nom accessible incluant le titre).
- Lien « Offres » dans la navigation de la plateforme.

### 3.2 Détail `/offres/[id]`

- Lien « Retour aux offres », badge de type et « Publiée il y a … », grand titre vert, entreprise et lieu avec icônes, carte « À propos du poste » (description), carte « Candidater » : lien externe (`target="_blank"`, `rel="noopener noreferrer"`, nom accessible signalant le site externe) ou `mailto:`.
- Offre introuvable ou inactive : message « Cette offre n’est plus disponible » et retour à la liste (pas d’erreur technique exposée).
- Suppression par l’auteur (décision de Franck, 2026-12-09, remplace la modération par un mentor) : le détail lit `author_id` (jamais affiché, `JOB_OFFER_DETAIL_COLUMNS`) ; si l’utilisateur connecté en est l’auteur (`isJobOfferAuthor`), une carte « Votre offre » propose « Supprimer l’offre ». Une confirmation explicite (« Oui, supprimer » / « Annuler ») précède l’appel `deleteOwnJobOffer` de F-010 ; la RLS (`job_offers_delete_own`) décide. Succès : toast et retour à `/offres` ; échec : message `jobOfferDeleteMessages` (focus sur l’alerte), Sentry avec les tags `code` et `action: 'delete'` seulement, sans contenu d’offre ; sur `forbidden`, l’offre est rechargée (« Offre indisponible » si elle a déjà été supprimée). Le focus revient sur « Supprimer l’offre » après « Annuler ».

### 3.3 États

| État | Rendu |
| --- | --- |
| Chargement | `USkeleton` de cartes, `aria-busy` |
| Vide | « Aucune offre active pour le moment » ; avec filtre : « Aucune offre de ce type » + réinitialiser |
| Erreur | `UAlert` `role="alert"` + « Réessayer » ; erreur envoyée à Sentry sans donnée sensible |

Conforme à `DESIGN.md`, fonctionnel dès 320 px, cibles ≥ 44 px, type jamais transmis par la seule couleur.

---

## 4. Tests

| Niveau | Contenu |
| --- | --- |
| Unitaires | `jobOfferTypeLabel`, `applyAction` (URL https, mailto, données invalides), filtre et tri |
| Stories + a11y | `JobsOfferCard` (défaut, textes longs, chaque type), liste (chargement, vide, vide filtré, erreur), détail |
| DB | Couvert par `supabase/tests/job_offers.test.sql` (F-010) : lecture des seules offres actives, aucun accès `anon` |
| E2E | Accès redirigé vers `/login` sans session ; parcours liste → détail si l’auth de test (F-022) est disponible |

---

## 5. Politique d’accès configurable

Aujourd’hui : policy `authenticated` (F-010) + middleware `auth`. Pour ouvrir au public plus tard : ajouter une policy SELECT `anon` sur les offres actives (schéma déclaratif + migration) et rendre le middleware conditionnel via `runtimeConfig.public.jobBoardPublic` (défaut `false`). Aucun de ces changements n’est livré maintenant.

---

## 6. Décisions à confirmer

1. Libellé de navigation « Offres ».
