# Spécification de conception — F-010 : Publier une offre communautaire

- **Feature ID** : `F-010`
- **Issue** : [mongulu-cm/manzi-mfa-2#18](https://github.com/mongulu-cm/manzi-mfa-2/issues/18)
- **Epic** : E-004 — Job Board et Ressources
- **Vague** : 2
- **Exigences sources** : `R-016`, `R-017`, `R-018`, `R-059`
- **Éléments d’architecture** : `AR-005`, `AR-007`, `AR-008`, `AR-013`
- **Dépendances** : F-002 (#9, terminée), F-017 (#13, terminée)
- **Date** : 2026-12-06
- **Statut** : Politique de publication validée par le porteur (publication ouverte à tous les inscrits au profil complet et actif, avec validation par un mentor ; décisions du 2026-12-08, qui remplacent la liste blanche puis la publication directe)

---

## 1. Objectif

Permettre aux membres Mongulu et entreprises partenaires autorisés de publier un emploi, un stage ou une alternance, persisté avec son auteur et son état, et disponible pour le Job Board (F-009, #17).

### Critères d’acceptation et réponse apportée

| Critère (issue #18) | Réponse de conception |
| --- | --- |
| Publicateur authentifié et reconnu comme membre ou partenaire autorisé | Session Supabase obligatoire (middleware `auth`) ; droit `profiles.can_publish_jobs` (vrai par défaut, retirable), profil complet et actif (§ 3) |
| Formulaire imposant les informations minimales et le type | `JobOfferForm` (Nuxt UI) : type, intitulé, entreprise, lieu, description, lien ou e-mail ; mêmes règles côté client (`validateJobOffer`) et en base (contraintes `CHECK`) |
| Publication valide persistée avec son auteur et son état | `public.job_offers` : `author_id` par défaut `auth.uid()` et `status` par défaut `pending`, colonnes non insérables par le client ; `reviewed_by`/`reviewed_at` fixés à la validation |
| Utilisateur non autorisé ne peut pas publier | RLS `job_offers_insert_authorized` ; refus `42501` traduit en message dédié ; pgTAP couvre membre dont le droit est retiré, profil incomplet, profil désactivé, usurpation d’auteur et anonyme |
| Politique directe ou avec validation explicitée | **Publication ouverte à tous les inscrits au profil complet et actif, validée par un mentor avant d’apparaître sur le Job Board ; seul un mentor supprime une offre** (décision du 2026-12-08), documentée dans le README |

### Hors périmètre

- Consultation du Job Board : F-009 (#17), qui lit `job_offers` via `job_offers_read_active`.
- Correction, fermeture et expiration par l’auteur : F-011 (#23). Côté client, seuls la validation et la suppression par un mentor sont ouvertes.
- Suppression depuis le Job Board (F-009) : la base l’autorise déjà aux mentors ; le bouton relève de #17.
- Écran d’administration du droit de publier : non demandé ; le retrait se fait en SQL.

## 2. Parcours

```
/  (bouton « Publier une offre » si can_publish_jobs ; « Offres à valider » si mentor)
├─► /offres/publier
│    ├─ profil non autorisé ──► message « contactez l’équipe Mongulu » + retour
│    └─ formulaire ──► validation client ──► insert job_offers (status pending, RLS)
│                        ├─ succès ──► « Votre offre est envoyée », visible après validation
│                        └─ échec  ──► alerte (invalide / non autorisé / indisponible), saisie conservée
└─► /offres/a-valider (mentors)
     └─ file des offres pending ──► « Valider et publier » (pending → active, pas sa propre offre)
                                 └─► « Supprimer » (confirmation) ──► DELETE
```

## 3. Données et sécurité

- `profiles.can_publish_jobs boolean NOT NULL DEFAULT true`, hors des droits `UPDATE` du rôle `authenticated`.
- `private.can_publish_job_offers()` (SECURITY INVOKER) lit la ligne du profil courant, visible grâce à `profiles_read_own`.
- `private.can_review_job_offers()` (SECURITY INVOKER) : profil `mentor`, complet et actif. Politiques `job_offers_read_pending_for_reviewers`, `job_offers_review` (UPDATE de `status` seul, `pending` → `active`, auteur ≠ mentor) et `job_offers_delete_by_reviewer` ; trigger `tr_job_offers_stamp_review` pour `reviewed_by`/`reviewed_at`.
- `job_offers` : droits `INSERT` limités aux colonnes saisies ; lecture par deux politiques nommées et séparées (`job_offers_read_active`, `job_offers_read_own`) pour permettre plus tard une lecture anonyme si le Job Board devient public.
- Aucun endpoint Nitro : l’insertion passe par le client Supabase de la SPA, sous RLS, comme `complete_profile` (F-003). Aucun secret n’est requis.
- `job_offers.apply_email` peut contenir l’adresse e-mail personnelle d’un recruteur, visible des membres connectés : `PRIVACY.md` et `/confidentialite` la décrivent (section 3, version du 8 décembre 2026).
- Le lien de candidature doit désigner un hôte réel (`https://hôte.tld`, port, chemin, requête et ancre facultatifs) : même expression côté client et en base, complétée côté client par `URL.canParse`.

## 4. Tests

| Niveau | Fichier | Couverture |
| --- | --- | --- |
| Base (pgTAP) | `supabase/tests/job_offers.test.sql` | Droits, publication autorisée, contraintes, refus (droit retiré, incomplet, désactivé, usurpation, anonyme), validation par un mentor (pas d’auto-validation, mentoré et mentor désactivé exclus), suppression par un mentor seulement, visibilité en attente/active/fermée |
| Unitaire | `tests/unit/job-offers.test.ts` | Validation par champ, nettoyage des valeurs envoyées, traduction des erreurs, file d’attente, validation et suppression |
| Stories | `apps/plateforme/stories/jobs/JobOfferForm.stories.ts` | Vide, saisie et envoi, lien invalide (focus), publication en cours, erreur serveur, contenus longs ; `JobOfferReviewCard.stories.ts` : valider, supprimer avec confirmation, offre du mentor, action en cours ; a11y axe |
