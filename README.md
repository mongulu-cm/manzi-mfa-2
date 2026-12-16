# Manzi-mfa

Un projet du Collectif Mongulu : le pont vers l'emploi dans l'IT grâce à un échange d'une heure avec un senior.

Le dépôt contient deux applications Nuxt 4 et une Layer Mongulu commune :

| Application | Production | Rendu | Worker |
| --- | --- | --- | --- |
| `apps/vitrine` | https://manzi-mfa-2.mongulu.cm | SSR, contenu indexable | `manzi-mfa-2` |
| `apps/plateforme` | https://app.manzi-mfa-2.mongulu.cm | SPA, sans indexation | `manzi-mfa-2-app` |

La plateforme propose une connexion LinkedIn OIDC sur `/login`. La première connexion crée le compte et le profil Supabase. Après la création du profil de mentorat, `/` ouvre l’annuaire `/annuaire`. Les membres accèdent aux offres dans `/offres`, à leurs publications dans `/mes-offres` et à leurs informations dans `/profil`. Le menu du compte donne accès à la déconnexion. L’e-mail reste dans Supabase Auth et la table des profils est lisible par leur propriétaire.

## Diagnostic des erreurs

Sentry couvre le navigateur et les endpoints Cloudflare des deux applications. Voir [docs/sentry.md](docs/sentry.md) pour la configuration des environnements, les source maps, le filtrage et la vérification contrôlée. Les secrets d'upload restent dans Workers Builds ; un DSN vide désactive la télémétrie locale.

## Confidentialité

[PRIVACY.md](PRIVACY.md) contient la politique de confidentialité commune aux deux sites, son résumé et ses notes de maintenance. Le texte public est accessible sur la vitrine à [/confidentialite](https://manzi-mfa-2.mongulu.cm/confidentialite), depuis son pied de page. Le responsable est le Collectif Mongulu et le contact est collectif@mongulu.cm. Le texte décrit les comptes LinkedIn et les profils Supabase. Réviser ce texte avant toute nouvelle collecte (CV, échanges, statistiques ou paiements).

## Démarrage

Node.js 24 LTS >= 24.15.0 et npm. Node.js 22 >= 22.22.3 est également supporté. Ces minimums correspondent aux exigences de Nuxt 4.6.

```sh
nvm use
npm ci
```

Pour tester la navigation entre les deux sites, exporter les URL locales dans chaque terminal :

```sh
export NUXT_PUBLIC_APP_URL=http://localhost:3001
export NUXT_PUBLIC_SITE_URL=http://localhost:3000
npm run dev:vitrine
```

Dans un second terminal, avec les mêmes variables :

```sh
npm run dev:app
```

Vitrine : http://localhost:3000. Plateforme : http://localhost:3001 ; les visiteurs anonymes sont redirigés vers `/login`.
`npm run dev` démarre la vitrine. Les variables de `.env.example` sont documentaires : exporter les valeurs ou créer un `.env` dans chaque application. Les valeurs par défaut visent la production.

`NUXT_PUBLIC_APP_URL` définit l’origine HTTP(S) de la plateforme lorsque la vitrine est servie en local ou sur un autre domaine. Indiquer une origine sans sous-chemin, par exemple `http://localhost:3001`. Les liens de connexion visent `/login` à la racine de cette origine. Si la variable est absente, la configuration utilise l’adresse de production par défaut. Une valeur vide, invalide ou utilisant un autre protocole remplace les boutons de connexion par un lien de contact.

Avant un démarrage local, suivre aussi les instructions Supabase de `AGENTS.md`. La plateforme consomme `NUXT_PUBLIC_SUPABASE_URL` et `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (clé de type publishable, nom default). Les exporter aussi dans le terminal plateforme ou les placer dans `apps/plateforme/.env`, ignoré par Git. Les variables `SUPABASE_URL` / `SUPABASE_KEY` utilisées par le workflow CLI ne les remplacent pas.

## Commandes

| Commande | Usage |
| --- | --- |
| `npm run dev:vitrine` / `npm run dev:app` | Développement sur les ports 3000 / 3001 |
| `npm run lint` / `npm run lint:fix` | ESLint pour l'ensemble du dépôt |
| `npm run typecheck` | Types des deux applications et de la Layer qu'elles utilisent |
| `npm run build` | Builds SSR vitrine et SPA plateforme, avec Nitro pour les deux |
| `npm run build:vitrine` / `npm run build:app` | Build d'une seule application |
| `npm run preview:vitrine` / `npm run preview:app` | Prévisualisation locale du build correspondant |
| `npm run generate` | Génération statique de la vitrine si un futur besoin le justifie |
| `npm run deploy:vitrine` / `npm run deploy:app` | Build et déploiement du Worker correspondant |
| `npm run deploy` | Déploiement de la vitrine, comme avant la migration |
| `npm run check` | Lint, types et builds des deux applications |
| `npm run storybook` / `npm run build:storybook` | Catalogue commun en développement / build statique |
| `npm run test:stories` | Interactions et contrôle axe des stories |
| `npm run test:coverage` | Couverture V8 des tests unitaires ; seuils CI : 95 % statements, 85 % branches, 100 % fonctions et lignes |
| `npm run test:e2e` | SSR, navigation entre sites, SPA, clavier et responsive |
| `npm run build:app && npm run test:pwa` | PWA de production sur Wrangler local : manifeste, service worker, repli hors ligne et isolation du cache |

Les workspaces npm (`apps/*`, `layers/*`) utilisent un seul `package-lock.json`. `npm ci` prépare les deux applications. Les sorties `.nuxt/`, `.output/` et `.wrangler/` restent propres à chacune.

## Instructions des dépendances pour les agents

[TanStack Intent](https://tanstack.com/intent/latest) est installé comme dépendance de développement à la racine. Le bloc géré dans `AGENTS.md` indique aux agents comment découvrir et charger les skills livrées avec les paquets installés.

```sh
npm run intent -- list
npm run intent -- load @supabase/server#supabase-server
```

Exécuter ces commandes depuis la racine du monorepo pour inclure ses dépendances et outils partagés. La liste `intent.skills` de `package.json` autorise les skills de `@supabase/server` et de `fallow`, deux dépendances directes du projet. Pour modifier les sources autorisées, utiliser `npm run intent -- install --review` ou éditer cette liste. `npm run intent -- install` régénère le bloc géré dans `AGENTS.md` sans remplacer les consignes du projet. Ces commandes utilisent la version locale verrouillée dans `package-lock.json`.

## Structure et partage

- `apps/vitrine/app/` : pages et layout du site public, bouton « Se connecter », CSS propre à la vitrine.
- `apps/plateforme/app/` : pages et layout de l'espace connecté ; les futurs composants auth et middleware restent ici.
- `apps/plateforme/server/` : futurs endpoints Nitro de l'espace connecté, à créer avec les besoins métier. Avant toute intégration Supabase serveur, appliquer la skill `supabase-server` du dépôt.
- `layers/mongulu/` : thème Nuxt UI, polices locales Fontsource, tokens de `DESIGN.md`, identité et structure commune accessibles avec `extends: ['../../layers/mongulu']`.
- `layers/mongulu/public/logo.png` : source unique du logo fourni, publié à `/logo.png` sur les deux sites par `nitro.publicAssets`, sans modification de l'image.
- `layers/mongulu/stories/` et `apps/*/stories/` : stories communes et spécifiques, réunies dans un seul Storybook utilisant la vitrine comme contexte Nuxt.
- `tests/a11y/` : gate axe pour toutes les stories et vérification des tokens ; `tests/e2e/` : parcours complets avec Playwright.
- `supabase/` : configuration et schémas du backend, indépendants de cette migration.

Les pages, l'authentification et les règles serveur propres à un site restent dans son application. Extraire dans la Layer les composants effectivement partagés, utiliser directement les primitives Nuxt UI et créer seulement les wrappers qui apportent une convention utile. Nuxt UI génère les directives Tailwind `@source` des Layers.

`shared/`, lorsqu'il sera nécessaire, sert aux types et fonctions sans dépendance Vue ou Nitro utilisés côté navigateur et serveur. Il ne contient pas de composants Vue.

Les deux applications utilisent `UApp`, les annonces de navigation et un lien d'évitement clavier. Garder les secrets dans `runtimeConfig` serveur et les valeurs publiques sous `NUXT_PUBLIC_*`.

## PWA et responsive (F-016)

La plateforme est la PWA installable ; la vitrine conserve son rendu SSR. Le manifeste `/manifest.webmanifest` définit l’identité, la langue française, le démarrage à `/`, le périmètre de la plateforme et l’affichage autonome. L’icône et l’icône Apple utilisent le logo original de la Layer, sans transformation. Le navigateur choisit quand proposer l’installation : menu d’installation dans Chrome/Edge, ou Partager → Sur l’écran d’accueil sur iOS. HTTPS est nécessaire en production ; localhost convient pour les tests.

Le service worker est généré au build par `@vite-pwa/nuxt` et enregistré uniquement en production. Il conserve seulement `offline.html`, le logo et le manifeste. Les documents de l’application, les réponses API, les profils, les échanges OAuth et les ressources Supabase restent sur le réseau. Une navigation sans réseau après une première visite affiche « Connexion indisponible » avec un lien « Réessayer » ; ce lien revient à l’accueil une fois le réseau rétabli. Les routes `/auth/` et `/api/` sont exclues du repli pour ne pas masquer une erreur de callback ou une réponse serveur. L’accès au compte nécessite une connexion Internet ; cette version ne fournit pas de parcours métier hors ligne.

Le manifeste et `/sw.js` sont revalidés (`Cache-Control: no-cache`). Une nouvelle version du service worker attend la fermeture des onglets existants et ne force pas le rechargement pendant une connexion. Déployer normalement avec `npm run deploy:app` pour publier ensemble les ressources et le Worker ; vérifier ensuite le manifeste, l’activation du service worker et le repli dans les outils Application du navigateur. Pour retirer une installation locale, supprimer l’application et effacer les données du site dans le navigateur.

Les formats de référence sont `320 × 568` (mobile minimum), `390 × 844` (mobile tactile), `640 × 960` (tablette), `1024 × 768` et `1280 × 900` (desktop), et `844 × 390` (paysage). Ils suivent les ruptures de `DESIGN.md`. Les tests vérifient les limites du contenu et des actions visibles, en plus du débordement global. Le parcours tactile couvre l’échec de connexion, une nouvelle tentative, un profil long, l’erreur de profil puis la déconnexion ; le clavier, les liens d’évitement et axe sont également contrôlés. La connexion LinkedIn est le seul formulaire actuellement livré : les futurs formulaires métier devront conserver les mêmes exigences de labels, erreurs associées, focus et cibles de `44 × 44 px` minimum.

`npm run test:pwa`, après `npm run build:app` et `npx playwright install chromium`, démarre le build Cloudflare en local. Il vérifie les ressources réellement générées, le chargement en ligne, le repli hors ligne et la reprise, ainsi que l’absence de documents personnels dans Cache Storage. Ces tests ne contactent pas LinkedIn et n’envoient aucun e-mail.

Le bouton « Installer l’application » est réservé aux appareils iOS et Android, sur la page de connexion et dans l’espace connecté. Il reste masqué sur desktop. Quand le navigateur fournit une proposition d’installation native (`beforeinstallprompt`), le bouton ouvre cette proposition ; sinon, il affiche la procédure du navigateur détecté et un lien vers son aide officielle. Sur iOS, Chrome et Firefox utilisent leur propre menu Partager ; Safari possède sa procédure d’app web. Les navigateurs sans procédure mobile vérifiée sont dirigés vers la procédure documentée de Chrome sur Android ou de Safari sur iOS. Les sources et les limites de cette vérification sont consignées dans [les guides d’installation](docs/pwa-installation-guides.md). Un refus de la proposition native affiche aussi cette aide. Un refus ne force pas une nouvelle proposition. Le bouton disparaît dans une fenêtre d’application autonome ou après l’événement `appinstalled` ; un onglet ordinaire ne permet pas toujours de détecter une installation existante. Aucun cookie ni indicateur persistant propre au site n’est créé pour mémoriser ce choix. Les tests simulent ces événements et les indications de plateforme ; ils ne remplacent pas un test d’installation sur appareil physique.

## Cloudflare Workers Builds

Chaque application possède son `wrangler.jsonc` et utilise le preset Nitro `cloudflare_module`. La plateforme a `ssr: false` mais conserve Nitro : de futures API serveur pourront y être ajoutées sans transformer le projet en site statique.

Les Workers `manzi-mfa-2` et `manzi-mfa-2-app` sont reliés au dépôt GitHub `mongulu-cm/manzi-mfa-2`. Les paramètres ci-dessous sont enregistrés dans Cloudflare pour la production et les branches d'aperçu, avec le jeton de build existant. La migration du monorepo doit être poussée sur GitHub avant de lancer un build avec ces nouveaux chemins.

Les réglages Workers Builds sont distincts du déploiement Wrangler : une session OAuth CLI peut autoriser le déploiement tout en refusant l’API Builds. Pour les configurer par API, utiliser un token utilisateur avec la permission **Workers Builds Configuration: Edit**, ainsi que **Workers Scripts: Read** pour retrouver le tag du Worker ([documentation Cloudflare](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/)).

| Paramètre Workers Builds | Vitrine | Plateforme |
| --- | --- | --- |
| Répertoire racine | `apps/vitrine` | `apps/plateforme` |
| Build command | `cd ../.. && npx -y npm@11.19.1 ci && npm run build:vitrine` | `cd ../.. && npx -y npm@11.19.1 ci && npm run build:app` |
| Deploy command | `npx wrangler deploy` | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` | `npm run deploy:preview` |
| Branche production | `main` | `main` |
| Domaine | `manzi-mfa-2.mongulu.cm` | `app.manzi-mfa-2.mongulu.cm` |

L’image de build fournit npm 10.9.2, qui refuse le `package-lock.json` produit par npm 11 (dépendances pairs optionnelles absentes, par exemple `Missing: cac@… from lock file`) ; la commande force donc npm 11.19.1 pour `npm ci`. Chaque branche d’aperçu reçoit une copie de ces réglages à sa création : mettre à jour la Base et les branches existantes. La commande de build installe les dépendances depuis la racine du monorepo ; le déploiement s'exécute dans le répertoire de l'application, auprès de sa configuration Wrangler. Configurer aussi `NODE_VERSION=24` dans les variables de build, car les répertoires des applications ne contiennent pas de `.nvmrc`. Si l'installation automatique est activée, la désactiver via `SKIP_DEPENDENCY_INSTALL=true` pour utiliser uniquement le `npm ci` explicite ci-dessus.

Chemins surveillés, relatifs à la racine Git :

- Vitrine : `apps/vitrine/**`, `layers/**`, `package.json`, `package-lock.json`, `.nvmrc`.
- Plateforme : `apps/plateforme/**`, `layers/**`, `package.json`, `package-lock.json`, `.nvmrc`.

Un changement dans la Layer ou les dépendances déclenche donc les deux builds. Les deux Workers disposent de l'observabilité et de previews activées sur leur domaine personnalisé.

Depuis la vitrine, les liens de connexion d’une preview visent l’adresse stable `https://<nom-preview>.app.manzi-mfa-2.mongulu.cm/login`. Chaque Worker a son propre identifiant de déploiement. La vitrine détermine le nom de la preview à partir du premier segment du domaine.

| Préfixe de la vitrine | Nom utilisé pour la plateforme |
| --- | --- |
| Nom stable | Même nom, y compris s’il correspond au nom de branche normalisé et commence par huit caractères hexadécimaux |
| Identifiant seul (huit caractères hexadécimaux) | Nom de branche normalisé |
| `<identifiant>-<nom-preview>` distinct du nom de branche normalisé | Nom qui suit l’identifiant, même si la branche configurée diffère |

Workers Builds fournit `WORKERS_CI_BRANCH` à la compilation. Pour une preview nommée manuellement, définir `NUXT_PUBLIC_PREVIEW_BRANCH` sur la vitrine. La vitrine convertit le nom en minuscules, remplace chaque suite de caractères hors de `a-z0-9-` par un tiret et retire les tirets aux extrémités. Ainsi, `codex/21-annuaire-membres` devient `codex-21-annuaire-membres`. Si le nom obtenu est vide ou dépasse 63 caractères, la vitrine affiche le lien de contact.

En production, la vitrine ouvre `https://app.manzi-mfa-2.mongulu.cm/login`. Pour les liens de retour de la plateforme, définir `NUXT_PUBLIC_SITE_URL` sur l’URL stable de la vitrine correspondante.

Les alias `workers.dev` de production et de preview de la vitrine sont désactivés dans Wrangler. Si un alias de preview est activé, ses liens de connexion visent `https://<nom-preview>-manzi-mfa-2-app.mongulu.workers.dev/login`. Pour tester OAuth depuis cet alias plateforme, se reporter aux URL de retour Supabase ci-dessous.

Avant le premier déploiement de production de `manzi-mfa-2-app`, configurer séparément ses **bindings runtime** dans Cloudflare, **Paramètres → Variables et secrets** : ajouter `NUXT_PUBLIC_SUPABASE_URL` et `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` comme bindings de type **Secret**, hors Git. Leurs valeurs sont publiques et la clé reste de type publishable, jamais secret/service_role ; le type de binding permet à `npx wrangler deploy` de conserver cette configuration lors des déploiements suivants. Les **variables de Workers Builds** alimentent seulement les commandes de build et de déploiement : les définir ne crée pas ces bindings runtime de production.

Les réglages de production ne sont pas hérités par les Worker Previews. Configurer aussi les deux valeurs publiques Supabase dans les **variables de Workers Builds**, hors Git. La commande `npm run deploy:preview` transmet ces valeurs ainsi que les secrets d’import configurés à Wrangler dans un fichier temporaire privé (permissions `0600`), supprimé après la commande même en cas d'échec. Pour une preview déjà créée, actualiser ses propres réglages **Paramètres → Compilations** : modifier la Base ne met pas à jour les variables copiées à sa création. En local, `npm run deploy:preview:app` lit le `.env` de la plateforme et exige les deux valeurs publiques Supabase.

Previews Base peut fournir les secrets aux nouvelles previews, mais une modification de Base ne met pas à jour les previews existantes. `wrangler preview secret bulk` corrige seulement le déploiement courant ; dans la version utilisée, le prochain `wrangler preview` peut remplacer ces bindings. La commande dédiée ci-dessus évite cette perte. La plateforme reste une SPA servie par Nitro : celui-ci transmet sa configuration publique au navigateur dans le HTML, même avec `ssr: false`. Vérifier le HTML de `/login` et le bouton « Continuer avec LinkedIn » après **chaque redéploiement**, puis vérifier qu’il atteint LinkedIn sur le domaine de preview. [Configuration des Worker Previews](https://developers.cloudflare.com/workers/previews/configuration/)

La PR reçoit un commentaire Cloudflare par Worker : l’un concerne la vitrine et l’autre la plateforme. Chaque commentaire contient l’URL stable de la branche et les URL immuables des déploiements. Pour tester la connexion, utiliser l’URL stable plateforme dont le callback est autorisé dans Supabase.

Valider les deux previews avant de publier le nouveau lien en production. Pour la migration initiale vers deux sites, déployer la plateforme avant d'ajouter son lien sur la vitrine. Pour la version avec connexion LinkedIn, suivre l'ordre de publication décrit ci-dessous : migrations, confidentialité sur la vitrine, puis plateforme. Revenir à une version antérieure de chaque Worker séparément si nécessaire.

## Vérification

### Infographie obligatoire avant fusion

Seules les PR dont l’auteur retourné par l’API GitHub est exactement `dependabot[bot]` sont exemptées du contrôle d’image ; tous les autres contrôles restent applicables. Une PR humaine partageant le même commit reste soumise au contrôle.

Les autres PR vers `main` doivent afficher leur infographie générée dans une section intitulée `Infographie`, dans la description ou dans un commentaire. Exemple :

```md
### Infographie

![Problème, changements et résultat](https://raw.githubusercontent.com/organisation/depot/commit/infographic.png)
```

Le statut **Infographie de la PR** vérifie que l’image intégrée est accessible et possède une signature PNG, JPEG ou WebP. Il accepte les images hébergées sur GitHub (pièces jointes ou fichiers du dépôt). Un lien de téléchargement seul, un badge hors de cette section ou un exemple placé dans un bloc de code ne suffit pas. Le contrôle vérifie la présence de l’image ; la génération par IA et la pertinence du contenu restent à vérifier lors de la revue.

Le workflow `.github/workflows/pr-infographic.yml` réévalue le dernier commit lors des modifications de PR, des ajouts/modifications/suppressions de commentaires et du passage en Ready. Le statut reste en attente pendant le Draft et devient vert seulement quand les PR Ready portant ce commit affichent leur image. Une relance manuelle est disponible dans Actions en indiquant le numéro de PR.

À l’installation, **après fusion du workflow dans `main`**, ajouter `Infographie de la PR` (application GitHub Actions, ID `15368`) aux contrôles obligatoires de la protection de `main`, en conservant les contrôles existants et leur configuration. Ne pas l’exiger avant l’installation du workflow : les PR resteraient bloquées sur un statut qui ne peut pas encore être produit.

Le workflow utilise exclusivement le code de la branche cible et un jeton limité à la lecture et à l’écriture des statuts. Il n’exécute ni les sources ni les commandes fournies dans les PR ou commentaires.

```sh
npm run check
npx playwright install chromium
npm run build:storybook
npm run test:stories
npm run test:e2e
npx fallow --ci --format compact
```

Les E2E démarrent leurs propres serveurs sur `127.0.0.1:3100` et `:3101` avec les URL correspondantes. Ils vérifient le HTML SSR et les métadonnées de la vitrine, l'accès direct à `/login`, l'absence de rendu serveur de la plateforme, le logo, le thème commun, la navigation dans le même onglet, le clavier et les largeurs 320px et desktop.

## Connexion LinkedIn et profils

La plateforme utilise `@supabase/supabase-js`, uniquement dans un plugin client, avec PKCE, renouvellement automatique et session locale persistante. Le callback `/auth/callback` échange le code une seule fois et nettoie l’URL. Les métadonnées ne servent jamais aux autorisations. Aucun secret LinkedIn ou clé Supabase secret/service_role n’est nécessaire dans le frontend.

Le départ utilise `POST /api/auth/linkedin`. Le SDK conserve le vérificateur PKCE dans le navigateur ; l’endpoint transmet son challenge S256 à l’API publique du projet Supabase configuré et récupère sa redirection sans la suivre. Il conserve le fournisseur `linkedin_oidc`, l’état généré par Supabase, le client LinkedIn et son callback, puis utilise `www.linkedin.com/oauth/v2/authorization`, l’adresse officielle de LinkedIn. Le domaine `api.linkedin.com` utilisé par le fournisseur intégré ne réutilise pas la session web dans le parcours vérifié. Les destinations inattendues sont refusées ; les réponses ne sont ni mises en cache ni journalisées. Aucune modification des comptes ou du schéma n’est nécessaire. [Configuration OIDC LinkedIn](https://www.linkedin.com/oauth/.well-known/openid-configuration)

Dans Supabase Auth → **URL Configuration**, définir la Site URL sur `https://app.manzi-mfa-2.mongulu.cm` et ajouter aux **Redirect URLs** :

- `https://app.manzi-mfa-2.mongulu.cm/auth/callback`
- `http://localhost:3001/auth/callback`
- `https://*.app.manzi-mfa-2.mongulu.cm/auth/callback` (previews sur le domaine personnalisé).

Ouvrir chaque preview sur `https://<nom-preview>.app.manzi-mfa-2.mongulu.cm`. La plateforme calcule le callback depuis cette origine, et le wildcard autorise le chemin exact `/auth/callback` pour chaque sous-domaine de preview, y compris les déploiements individuels. Conserver les URL exactes de production et de localhost. [Wildcards et redirections Supabase](https://supabase.com/docs/guides/auth/redirect-urls)

Dans LinkedIn Developers, ouvrir l'application puis **Auth → Authorized redirect URLs** et ajouter `https://gdcirvvqangyraxauggy.supabase.co/auth/v1/callback`. Cette URL Supabase est commune au local, à la production et aux previews ; leurs destinations respectives sont autorisées dans Supabase comme indiqué ci-dessus. Activer les permissions OIDC `openid profile email`. Les secrets du fournisseur restent dans Supabase. Configurer les deux variables publiques plateforme dans le build et le runtime Cloudflare ; une configuration absente désactive le bouton de connexion.

`supabase/schemas/` est la source de vérité. Lors de cette initialisation, `db pull` a confirmé que le projet distant était déjà en phase avec la baseline vide : aucun objet applicatif préexistant n’était à migrer. Les déclarations des extensions et privilèges ont été exportées du projet. Pour les évolutions, établir la référence depuis le projet lié avant de générer une modification avec `npx supabase db schema declarative sync -f nom --no-apply`. Les migrations de données sont distinctes des déclarations de structure. Le trigger privé crée un profil à l’inscription ; les comptes existants sont repris sans écrasement. Le nom et l’URL HTTPS de la photo sont capturés à la création, sans synchronisation à chaque login ni édition dans cette version. Supprimer le compte Auth supprime le profil associé.

### Tests auth

- `npm run test:unit` : session, erreurs, concurrence et callback.
- `npm run test:coverage` : même suite avec les seuils de couverture appliqués ; c’est une gate pour les PR vers `main`.
- `npm run test:e2e` : OAuth Supabase simulé dans Playwright, restauration, annulation, profil indisponible, déconnexion, mobile et axe. Aucun appel LinkedIn réel en CI.
- `npx supabase start`, puis `npm run test:db` : trigger, données manquantes, suppression en cascade et accès RLS ; Docker et le client `psql` sont nécessaires. Le runner envoie les assertions pgTAP par stdin à la base locale ; il vérifie le nombre d’assertions et refuse les URL distantes. La CI utilise une base locale jetable.
- `npm run test:linkedin` : smoke opt-in avec Chromium visible, hors CI. Il consomme les variables locales, attend une intervention humaine pour l’autorisation ou un challenge et vérifie le même compte/profil après rechargement et reconnexion, sans enregistrer de données personnelles.
- Test réel manuel : lancer la plateforme avec les variables publiques du projet, cliquer « Continuer avec LinkedIn », vérifier le profil, recharger, se déconnecter puis se reconnecter. Vérifier qu’un seul compte et profil existent. Les variables locales `E2E_LINKEDIN_USERNAME` / `E2E_LINKEDIN_PASSWORD` peuvent servir au smoke test autorisé ; ne jamais les committer, enregistrer de trace contenant les identifiants ou les ajouter à la CI. Une validation MFA ou un challenge LinkedIn nécessite une intervention humaine.

Pour publier la connexion LinkedIn, déployer d'abord les migrations Supabase, puis la confidentialité sur la vitrine, puis la plateforme pour activer l'interface de connexion. En cas de problème, revenir à la version précédente du Worker sans supprimer les comptes ni les profils ; corriger la base par une migration suivante.

## Profils de mentorat (F-003)

À la première connexion, le middleware global `onboarding.global.ts` envoie vers `/onboarding` tout utilisateur dont le profil n’est pas complet (`is_onboarded = false`). Après le choix du rôle, le membre sélectionne l’import LinkedIn ou le formulaire manuel. Le formulaire comporte les écrans d’identité, de parcours et de technologies facultatives. L’étape courante figure dans l’URL (`?etape=`). Si le membre a ouvert un lien d’offre, la connexion puis la création du profil le ramènent à cette annonce. Le paramètre `retour` accepte uniquement des destinations internes connues.

L’import appelle l’acteur Apify `LpVuK3Zozwuipa5bp` en mode sans recherche d’e-mail. `POST /api/profile/linkedin` réserve la tentative puis renvoie un aperçu modifiable et un reçu chiffré lié au membre, valable 30 minutes. `POST /api/profile/linkedin/confirm` utilise le reçu pour enregistrer le profil relu et la réponse dans `linkedin_profile_imports.raw_payload` en une transaction. La confirmation ne relance pas l’appel Apify. L’expérience proposée compte les mois de travail uniques hors périodes de formation d’après les dates disponibles. Les technologies sélectionnées lors de la relecture gardent leur libellé LinkedIn.

Configurer `NUXT_APIFY_API_TOKEN` et `NUXT_SUPABASE_SECRET_KEY` comme secrets de build de la **preview plateforme**. Le script de preview les transmet comme bindings privés et accepte `APIFY_API_TOKEN` en repli pour le premier. En production, définir les deux noms préfixés par `NUXT_` comme secrets du Worker plateforme dans **Variables et secrets**. En l’absence de l’un de ces secrets, le parcours manuel reste disponible. Appliquer la migration Supabase avant de déployer le nouveau code.

Le brouillon manuel reste dans `sessionStorage` (`manzi:profile-draft:<id utilisateur>`), effacé après l’enregistrement et à la déconnexion. L’enregistrement appelle `public.complete_profile` sous la RLS existante et passe `is_onboarded` à `true`. Un second appel de création est refusé (`profile_already_completed`). Depuis `/profil`, le membre peut ensuite modifier les informations de son propre profil avec les droits par colonne existants. Les échecs remontés à Sentry contiennent des codes, sans valeur saisie.

La contrainte `profiles_onboarded_complete` exige un rôle et un nom pour chaque profil terminé. Le parcours manuel exige aussi le métier, l’entreprise ou l’école et les années d’expérience. L’import peut terminer le profil lorsque certaines de ces données publiques manquent.

**Référentiel des technologies.** `public.tech_skills` (slug, libellé, catégorie, ordre, `is_active`) est lisible par les utilisateurs connectés et modifiable seulement par `service_role`. `profiles.skills` contient des slugs ; le trigger `tr_profiles_skills_in_catalog` refuse un slug inconnu ou retiré, sauf s’il figurait déjà dans le profil. Pour ajouter une technologie, écrire une migration de données sur le modèle de `supabase/migrations/*_seed_tech_skills.sql` ; pour en retirer une, passer `is_active` à `false` plutôt que supprimer la ligne. Les membres peuvent proposer une technologie manquante par e-mail depuis l’étape « Expertise ».

Tests : `tests/unit/profile-completion.test.ts` et `profile-draft.test.ts`, stories `apps/plateforme/stories/onboarding/` et `profile/`, pgTAP `supabase/tests/tech_skills.test.sql` et `complete_profile.test.sql`, scénarios E2E « F-003 » de `tests/e2e/sites.test.mjs`.

## Annuaire et sélection d’un mentor (F-005)

Sur `/annuaire`, les mentorés voient les mentors et les autres mentorés. Les mentors voient les autres mentors. Seuls les profils complets et actifs peuvent consulter l’annuaire ou y apparaître. Le rôle choisi à la création du profil ne peut plus être modifié par le membre après validation.

`public.search_members` vérifie l’identité Supabase et lit le rôle en base. La recherche porte sur le nom, le métier, l’entreprise ou l’école et les libellés des technologies. Elle ignore la casse. Les mentors apparaissent en premier, puis les mentorés, par nom et identifiant. La plateforme affiche 12 profils par page. La table `profiles` reste accessible à son seul propriétaire côté client.

Le bouton « Choisir ce mentor » appelle `public.select_mentor`. La fonction vérifie les deux profils et enregistre une seule ligne par paire `(mentee_id, mentor_id)` dans `public.mentor_selections`. Un mentoré peut choisir plusieurs mentors. Seul le demandeur retrouve ses choix dans l’annuaire. Pour Quick Chat et Realtime Chat, le serveur pourra utiliser cette paire après vérification de l’identité des participants et de leur éligibilité. Le choix seul ne crée ni réservation ni message.

Publier la nouvelle notice de confidentialité et informer les membres existants de la visibilité des profils de mentorés avant d’appliquer `*_member_directory.sql`, puis déployer la plateforme. Les codes Sentry `member_directory_unavailable` et `mentor_selection_unavailable` distinguent un échec de recherche d’un échec de sélection sans inclure la recherche ou le profil. Vérifier les autorisations avec `npm run test:db` et le parcours avec `npm run test:e2e`.

## Notifications email (F-008)

Le module `apps/plateforme/server/notifications/` envoie au mentor et au mentoré un email lors de la création ou de la modification d’un Quick Chat. Il ne lit pas la base pour reconstituer l’échange : l’appelant (F-007) fournit un événement complet, avec les adresses lues côté serveur dans Supabase Auth, et une `version` incrémentée à chaque modification. Spécification : `docs/superpowers/specs/2026-10-23-f-008-notifications-email-design.md`.

```ts
const config = useRuntimeConfig(event)
const report = await notifyQuickChat(quickChatEvent, {
  policy: parsePolicy(config.notifications.policy),
  transport: config.notifications.provider === 'cloudflare'
    ? createCloudflareEmailTransport({ binding: event.context.cloudflare?.env.EMAIL })
    : createLogTransport(logger),
  journal: createSupabaseJournal(createAdminClient({
    env: { url: config.public.supabaseUrl, secretKeys: { default: config.supabaseSecretKey } },
  })),
  logger,
  from: { email: config.notifications.fromEmail, name: config.notifications.fromName },
  replyTo: config.notifications.replyTo,
  render: { appUrl: getRequestURL(event).origin, siteUrl: config.public.siteUrl, timeZone: config.notifications.timeZone },
  now: () => new Date(),
})
```

Appeler `notifyQuickChat` après la validation de la transaction du Quick Chat. Un événement ou une configuration invalide lève une erreur avant tout envoi ; un échec d’envoi n’interrompt pas l’opération métier et figure dans le rapport (`sent`, `duplicate`, `in_progress`, `uncertain`, `failed`, `skipped`, `dry_run`). Avec le transport `log`, l’envoi est à blanc : rien ne part et le journal n’est pas écrit, si bien qu’un passage ultérieur à `cloudflare` envoie bien les emails.

**Configuration** (serveur uniquement, voir `.env.example`) : `NUXT_NOTIFICATIONS_PROVIDER` (`log` par défaut, qui n’envoie rien, ou `cloudflare`), `NUXT_NOTIFICATIONS_FROM_EMAIL`, `NUXT_NOTIFICATIONS_FROM_NAME`, `NUXT_NOTIFICATIONS_REPLY_TO`, `NUXT_NOTIFICATIONS_TIME_ZONE` et `NUXT_NOTIFICATIONS_POLICY`. La politique est un JSON facultatif, par exemple `{"events":{"quick_chat.updated":{"enabled":true,"recipients":["mentee"]}}}` ; un événement absent garde sa valeur par défaut et toute valeur inconnue est refusée. `NUXT_SUPABASE_SECRET_KEY` (clé `secret`, jamais `service_role`) se déclare comme secret Cloudflare : `npx wrangler secret put NUXT_SUPABASE_SECRET_KEY` depuis `apps/plateforme`.

**Cloudflare Email Service.** La liaison `send_email` (`EMAIL`) est déclarée dans `apps/plateforme/wrangler.jsonc` : aucune clé d’API côté Worker. L’expéditeur doit appartenir à un domaine d’envoi intégré et confirmé dans le compte Cloudflare (`mongulu.cm` après confirmation dans le tableau de bord, ou `npx wrangler email sending enable <domaine>` pour un autre domaine) ; sinon, seules les adresses de destination vérifiées du compte reçoivent les emails. Une fois l’adresse d’expédition arrêtée, restreindre la liaison à cette adresse avec `allowed_sender_addresses` dans `wrangler.jsonc`. Relever les enregistrements SPF, DKIM et DMARC du domaine lors de son intégration. Le service est en bêta et un nouveau compte démarre avec un quota journalier réduit. Les envois par la liaison apparaissent « dropped » dans le résumé Email Routing : suivre plutôt les métriques **Email Sending**.

**Journal des envois.** `public.notification_deliveries` conserve, par clé `quick-chat:<id>:v<version>:<type>:<rôle>`, le statut, le nombre de tentatives, l’identifiant Cloudflare et les codes d’erreur, sans adresse ni contenu. Les fonctions `reserve_notification_delivery` et `finish_notification_delivery` ne sont exécutables que par la clé secrète. Rejouer un événement renvoie seulement les emails `failed`. Une fin d’envoi ne s’applique qu’à la tentative réservée (`p_attempt`), si bien qu’une tentative attardée n’écrase pas une tentative suivante. Une ligne `uncertain` (délai dépassé, réponse sans identifiant ou envoi interrompu) n’est jamais renvoyée automatiquement : vérifier dans les journaux **Email Sending** si un message est parti vers ce destinataire à l’heure indiquée, puis passer la ligne à `sent` ou, pour qu’un rejeu la renvoie, à `failed` :

```sql
UPDATE public.notification_deliveries SET status = 'failed', updated_at = now()
WHERE idempotency_key = '<clé>' AND status = 'uncertain';
```

Les journaux Workers (`scope: "notifications"`) ne contiennent ni adresse, ni nom, ni contenu ; `email.uncertain` et `email.failed` sont émis au niveau erreur.

**Tests.** `npm run test:unit` couvre le contrat, la politique, les gabarits, l’adaptateur Cloudflare et l’orchestration ; `npm run test:db` couvre la table et ses fonctions. `npm run test:email` est un smoke opt-in hors CI : avec `E2E_EMAIL_TO`, `NUXT_NOTIFICATIONS_FROM_EMAIL`, `CLOUDFLARE_ACCOUNT_ID` et `CLOUDFLARE_EMAIL_API_TOKEN` (jeton limité à l’envoi d’emails) dans `.env`, il envoie les emails de création et de modification par l’API REST, au mentoré sur `E2E_EMAIL_TO` et au mentor sur `E2E_EMAIL_TO_MENTOR` (à défaut, l’alias `+mentor` de `E2E_EMAIL_TO`), puis vérifie que le rejeu n’envoie rien. Sans ces variables, il est ignoré.

**Emails d’authentification Supabase.** Hors F-008, le relais SMTP de Cloudflare Email Service (`smtp.mx.cloudflare.net`, port 465, utilisateur littéral `api_token`, mot de passe : un jeton d’API) peut servir de SMTP personnalisé au projet Supabase. Le configurer dans le tableau de bord (**Authentication → Emails → SMTP Settings**), jamais dans `supabase/config.toml` : l’activer localement enverrait de vrais emails au lieu de les capturer, et `supabase config push` écraserait la configuration distante. Relever ensuite la limite d’envoi des emails d’authentification.

## Ressources d’entretien (F-012)

La page `/ressources` de la vitrine présente une sélection de services externes recommandés par le collectif pour préparer les entretiens techniques. Elle est rendue en SSR, indexable, accessible depuis l’en-tête et le pied de page. Chaque carte affiche un badge « Ressource externe », la langue et le domaine ; le lien s’ouvre dans un nouvel onglet avec `rel="noopener noreferrer"` et un nom accessible qui indique le site externe. Manzi-mfa ne génère pas d’entretiens par IA.

**Modifier la sélection.** Les ressources sont dans `apps/vitrine/app/data/interview-resources.ts` et se modifient par PR. `validateResources` (`apps/vitrine/app/utils/interview-resources.ts`) refuse toute la liste si une ressource est invalide : identifiant non slug, titre ou description vide, catégorie ou langue inconnue, URL non HTTPS, avec identifiants ou paramètre de suivi (`utm_*`, `ref`, `fbclid`, `gclid`), doublon d’identifiant, d’URL ou de titre. Ce contrôle est couvert par `npm run test:unit` et s’exécute aussi au rendu de la page. Ne publier aucune information non vérifiée (prix, gratuité).

**Vérifier les liens.** `npm run test:resource-links` interroge chaque lien (hors CI) : `ok` pour une réponse 2xx/3xx, `à vérifier` pour 401, 403 ou 429 (souvent une protection anti-robot, par exemple LeetCode : contrôler dans un navigateur), `cassé` pour les autres réponses ou une erreur réseau, ce qui fait échouer la commande. Le lancer avant chaque PR de contenu et une fois par mois. Les visiteurs peuvent signaler un lien cassé par e-mail depuis la page.

**Évolution.** F-013 ajoutera la proposition et la modération des ressources en base. La page ne dépend que d’une liste d’`InterviewResource` : la source pourra devenir les ressources `publiée` sans changer l’affichage.

## Publication d’offres communautaires (F-010)

La page `/offres/publier` de la plateforme permet à tout membre inscrit, au profil complet et actif, de publier un emploi, un stage ou une alternance. Le bouton « Publier une offre » se trouve dans `/mes-offres`. Un membre dont le droit a été retiré peut retrouver ses annonces et contacter l’équipe Mongulu depuis le message de la page de publication. Un profil incomplet est redirigé vers `/onboarding`. Le brouillon d’offre et l’identifiant de tentative sont conservés dans le stockage de session de l’onglet, par compte. Si une version précédente a déjà abouti, la nouvelle saisie reste dans le brouillon et l’annonce publiée est accessible dans « Mes offres ». La confirmation donne accès à l’annonce créée et à « Mes offres ».

**Politique retenue.** Publication ouverte à tous les inscrits et directe, sans validation (décision du 2026-12-09, qui remplace la validation par un mentor du 2026-12-08) : une offre valide est active dès sa soumission. Seul son auteur peut la supprimer (politique `job_offers_delete_own`, fonction `deleteOwnJobOffer`). Pour publier, est autorisé un profil complet (`is_onboarded`), actif (`is_active`) et dont le droit de publier n’a pas été retiré (`profiles.can_publish_jobs`, vrai par défaut). La politique RLS `job_offers_insert_authorized` applique cette règle en base ; l’interface ne fait que la refléter.

**Déploiement.** Appliquer les migrations `supabase/migrations/*_job_offers.sql`, `*_f010_job_offers_review.sql` puis `*_f010_job_offers_direct.sql` avant de déployer `apps/plateforme` (la plateforme lit `profiles.is_active` et `profiles.can_publish_jobs`). Les comptes existants reçoivent le droit de publier, comme les nouveaux inscrits. La dernière migration publie les offres restées en attente et retire la validation. `PRIVACY.md` et `/confidentialite` décrivent les offres et l’adresse e-mail de candidature.

**Retirer ou rendre le droit de publier.** Le client ne peut pas modifier `can_publish_jobs`. Depuis le SQL Editor Supabase (rôle `postgres`), sur le projet visé :

```sql
UPDATE public.profiles SET can_publish_jobs = false WHERE id = '<uuid du compte>';  -- true pour le rendre
```

L’identifiant se trouve dans **Authentication → Users**. Retirer l’autorisation n’affecte pas les offres déjà publiées ; leur fermeture relève de F-011.

**Données.** `public.job_offers` stocke le type (`emploi`, `stage`, `alternance`), l’intitulé, l’entreprise, le lieu, la description, un lien `https` et/ou une adresse e-mail de candidature (au moins l’un des deux), l’auteur (`author_id`, fixé à `auth.uid()`), l’état (`active`, `closed`, `withdrawn`, fixé à `active` à la publication) et les dates. Les membres connectés lisent les offres actives (`job_offers_read_active`, base du Job Board F-009). L’auteur lit aussi ses offres inactives (`job_offers_read_own`) et supprime les siennes (`job_offers_delete_own`). Aucune modification cliente avant F-011. Les échecs de publication sont signalés à Sentry avec leur code seulement (`invalid`, `forbidden`, `unavailable`, `already_published`), sans valeur saisie.

Tests : `tests/unit/job-offers.test.ts`, stories `apps/plateforme/stories/jobs/`, pgTAP `supabase/tests/job_offers.test.sql`.
