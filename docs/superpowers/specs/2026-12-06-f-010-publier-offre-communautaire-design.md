# Spécification de conception — F-010 : Publier une offre communautaire

- **Feature ID** : `F-010`
- **Issue** : [mongulu-cm/manzi-mfa-2#18](https://github.com/mongulu-cm/manzi-mfa-2/issues/18)
- **Epic** : E-004 — Job Board et Ressources
- **Vague** : 2
- **Exigences sources** : `R-016`, `R-017`, `R-018`, `R-059`
- **Éléments d’architecture** : `AR-005`, `AR-007`, `AR-008`, `AR-013`
- **Dépendances** : F-002 (#9, terminée), F-017 (#13, terminée)
- **Date** : 2026-12-06
- **Statut** : Politique de publication validée par le porteur (publication ouverte à tous les inscrits au profil complet et actif, directe, suppression par l’auteur ; décision du 2026-12-09, qui remplace la liste blanche puis la validation par un mentor)

---

## 1. Objectif

Permettre aux membres Mongulu et entreprises partenaires autorisés de publier un emploi, un stage ou une alternance, persisté avec son auteur et son état, et disponible pour le Job Board (F-009, #17).

### Critères d’acceptation et réponse apportée

| Critère (issue #18) | Réponse de conception |
| --- | --- |
| Publicateur authentifié et reconnu comme membre ou partenaire autorisé | Session Supabase obligatoire (middleware `auth`) ; droit `profiles.can_publish_jobs` (vrai par défaut, retirable), profil complet et actif (§ 3) |
| Formulaire imposant les informations minimales et le type | `JobOfferForm` (Nuxt UI) : type, intitulé, entreprise, lieu, description, lien ou e-mail ; mêmes règles côté client (`validateJobOffer`) et en base (contraintes `CHECK`) |
| Publication valide persistée avec son auteur et son état | `public.job_offers` : `author_id` par défaut `auth.uid()` et `status` par défaut `active`, colonnes non insérables par le client |
| Utilisateur non autorisé ne peut pas publier | RLS `job_offers_insert_authorized` ; refus `42501` traduit en message dédié ; pgTAP couvre membre dont le droit est retiré, profil incomplet, profil désactivé, usurpation d’auteur et anonyme |
| Politique directe ou avec validation explicitée | **Publication directe ouverte à tous les inscrits au profil complet et actif ; seul l’auteur supprime son offre** (décision du 2026-12-09), documentée dans le README |

### Hors périmètre

- Consultation du Job Board : F-009 (#17), qui lit `job_offers` via `job_offers_read_active`.
- Correction, fermeture et expiration : F-011 (#23). Côté client, seule la suppression par l’auteur est ouverte.
- Bouton « Supprimer » sur la page détail du Job Board : F-009 (#17), avec `deleteOwnJobOffer`.
- Écran d’administration du droit de publier : non demandé ; le retrait se fait en SQL.

## 2. Parcours

```
/  (bouton « Publier une offre » si can_publish_jobs)
└─► /offres/publier
     ├─ profil non autorisé ──► message « contactez l’équipe Mongulu » + retour
     └─ formulaire ──► validation client ──► insert job_offers (status active, RLS)
                         ├─ succès ──► confirmation focalisée, « Publier une autre offre »
                         └─ échec  ──► alerte (invalide / non autorisé / indisponible), saisie conservée
```

## 3. Données et sécurité

- `profiles.can_publish_jobs boolean NOT NULL DEFAULT true`, hors des droits `UPDATE` du rôle `authenticated`.
- `private.can_publish_job_offers()` (SECURITY INVOKER) lit la ligne du profil courant, visible grâce à `profiles_read_own`.
- Suppression : `GRANT DELETE` et politique `job_offers_delete_own` (`author_id = auth.uid()`) ; aucune autre suppression cliente.
- `job_offers` : droits `INSERT` limités aux colonnes saisies ; lecture par deux politiques nommées et séparées (`job_offers_read_active`, `job_offers_read_own`) pour permettre plus tard une lecture anonyme si le Job Board devient public.
- Aucun endpoint Nitro : l’insertion passe par le client Supabase de la SPA, sous RLS, comme `complete_profile` (F-003). Aucun secret n’est requis.
- `job_offers.apply_email` peut contenir l’adresse e-mail personnelle d’un recruteur, visible des membres connectés : `PRIVACY.md` et `/confidentialite` la décrivent (section 3, version du 8 décembre 2026).
- Le lien de candidature doit désigner un hôte réel (`https://hôte.tld`, port, chemin, requête et ancre facultatifs) : même expression côté client et en base, complétée côté client par `URL.canParse`.

## 4. Tests

| Niveau | Fichier | Couverture |
| --- | --- | --- |
| Base (pgTAP) | `supabase/tests/job_offers.test.sql` | Droits, publication autorisée, contraintes, refus (droit retiré, incomplet, désactivé, usurpation, anonyme), suppression par l’auteur seulement (mentor et autre membre exclus), visibilité active/fermée |
| Unitaire | `tests/unit/job-offers.test.ts` | Validation par champ, nettoyage des valeurs envoyées, traduction des erreurs, suppression par l’auteur |
| Stories | `apps/plateforme/stories/jobs/JobOfferForm.stories.ts` | Vide, saisie et envoi, lien invalide (focus), publication en cours, erreur serveur, contenus longs ; a11y axe |
