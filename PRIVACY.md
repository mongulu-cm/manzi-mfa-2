# Politique de confidentialité — Manzi-mfa

**Version du 16 décembre 2026.**

Le Collectif Mongulu explique ici comment les informations sont traitées lors de la consultation de Manzi-mfa et des échanges avec le collectif. Pour toute question ou demande concernant vos données, écrivez à [collectif@mongulu.cm](mailto:collectif@mongulu.cm).

## Partie 1 — Résumé

| Sujet | Situation actuelle |
| --- | --- |
| Responsable | Collectif Mongulu — collectif@mongulu.cm |
| Service | Manzi-mfa facilite l’accès à l’emploi IT grâce à un échange avec un senior ; cette fonctionnalité n’est pas encore ouverte sur les sites |
| Sites concernés | https://manzi-mfa-2.mongulu.cm et https://app.manzi-mfa-2.mongulu.cm |
| Données | Informations techniques, identifiant de compte, nom, e-mail, URL de photo, rôle et informations professionnelles du profil, identifiants du mentoré et du mentor et date du choix, offres d’emploi publiées et leur moyen de candidature, session locale, préférence d’affichage et courriels |
| Utilisation | Affichage des pages et du profil, création du profil, consultation de l’annuaire et sélection de mentors, publication et consultation d’offres d’emploi entre membres, connexion et maintien de session, sécurité, diagnostic et réponse à vos demandes |
| Prestataires | Cloudflare pour les sites, Supabase pour les comptes et profils, LinkedIn pour la connexion et les photos, Apify et l’acteur HarvestAPI pour l’import demandé, Sentry pour le diagnostic des erreurs |
| Conservation | Compte, profil et offres publiées tant que le compte existe. Choix de mentor tant que les deux comptes existent. Session jusqu’à déconnexion ou effacement local ; journaux Workers : 3 ou 7 jours selon l’offre ; préférence locale jusqu’à son effacement ; correspondance pendant le traitement de la demande et la durée nécessaire à sa justification |
| Droits | Accès, rectification, effacement et autres droits selon la législation applicable ; demande par courriel au collectif |
| Cadre juridique | Les règles de protection des données applicables au traitement, notamment le droit camerounais et, lorsque ses critères territoriaux sont remplis, le RGPD |

## Partie 2 — Politique de confidentialité

### 1. Responsable et contact

Le Collectif Mongulu est responsable des traitements réalisés pour Manzi-mfa. Cela signifie qu’il détermine les raisons et les modalités d’utilisation des informations nécessaires au service.

Notre contact pour la confidentialité et l’exercice de vos droits est [collectif@mongulu.cm](mailto:collectif@mongulu.cm). Cette adresse permet également de signaler un problème concernant vos données.

### 2. Périmètre et fonctions actuelles

Cette politique couvre la vitrine à l’adresse https://manzi-mfa-2.mongulu.cm et la plateforme à l’adresse https://app.manzi-mfa-2.mongulu.cm, ainsi que vos demandes relatives à ces sites.

La plateforme permet de se connecter avec LinkedIn. La première connexion crée automatiquement un compte Manzi-mfa ; les suivantes permettent de retrouver ce compte. À la première connexion, un parcours vous invite à compléter votre profil de mentorat. L’accueil connecté affiche l’annuaire des membres. Les offres d’emploi restent accessibles depuis la rubrique Offres. Vous pouvez consulter et modifier vos informations depuis Mon profil, gérer vos publications depuis Mes offres et vous déconnecter depuis le menu du compte. Les sites ne proposent ni dépôt de CV, ni réservation, ni messagerie, ni paiement.

Avant l’ouverture de nouvelles fonctions, cette politique sera actualisée pour expliquer les données concernées, leurs finalités, leurs destinataires et leurs durées de conservation.

### 3. Informations traitées et mode de collecte

**Consultation des sites.** Votre navigateur transmet les informations nécessaires à la connexion : notamment votre adresse IP, l’adresse de la ressource demandée et des en-têtes techniques pouvant indiquer le navigateur, la langue ou la page d’origine. Cloudflare reçoit ce trafic pour distribuer les pages et protéger le service. Certaines de ces informations peuvent permettre de vous identifier indirectement.

**Diagnostic technique.** Les journaux d’exécution des Workers sont activés. Ils peuvent contenir l’horodatage, la méthode et l’adresse de la requête, le résultat de l’exécution et les erreurs. Tous les en-têtes et toutes les adresses IP ne sont pas nécessairement enregistrés dans chaque journal. Évitez d’inscrire des informations confidentielles dans les adresses de pages ou leurs paramètres.

**Suivi des erreurs.** Sentry reçoit les erreurs techniques des deux sites pour diagnostiquer les pannes : pile d’appels, version déployée, environnement, application et informations de navigateur ou de runtime. Les paramètres d’URL, en-têtes, cookies, corps des requêtes, profils et données de formulaire sont exclus de cette collecte. L’enregistrement de sessions et les journaux console Sentry sont désactivés. Le projet Sentry empêche le stockage des adresses IP ; son infrastructure reçoit néanmoins les informations réseau nécessaires à la transmission et peut en déduire le pays, conservé avec l’erreur. Les événements sont hébergés dans la région États-Unis du compte Sentry et conservés selon la rétention de son offre, puis supprimés automatiquement.

**Compte LinkedIn.** Lors de la connexion LinkedIn, Supabase reçoit un identifiant de compte, les informations techniques de connexion et, lorsqu’ils sont disponibles, votre nom, votre adresse e-mail et l’URL de votre photo. L’e-mail est conservé dans le compte d’authentification Supabase Auth. Le nom et l’URL de la photo sont conservés dans les métadonnées de ce compte et copiés dans votre profil applicatif à sa création. Cette version ne synchronise pas le profil applicatif à chaque connexion ; les métadonnées d’authentification peuvent être actualisées par Supabase lors d’une connexion ultérieure.

**Profil de mentorat.** Vous choisissez votre rôle (mentor ou mentoré). Si vous demandez un import, nous transmettons l’URL de votre profil LinkedIn à Apify et à l’acteur HarvestAPI pour en récupérer les informations publiques disponibles. Vous pouvez relire les données proposées et corriger votre métier, votre entreprise ou école, vos années d’expérience et la sélection de technologies avant de créer votre profil. La réponse complète de l’acteur est envoyée au navigateur sous la forme d’un reçu chiffré, gardé en mémoire dans la page de création du profil. Ce reçu permet de confirmer l’import pendant 30 minutes. Si vous confirmez l’import, elle est conservée dans Supabase et reste accessible uniquement au serveur. Elle est supprimée de notre base avec votre compte. Le parcours manuel permet de renseigner les données de votre profil directement. Le brouillon est conservé dans le stockage de session de l’onglet jusqu’à l’enregistrement, la déconnexion ou la fermeture de l’onglet.

**Offres d’emploi.** Lorsque vous publiez une offre d’emploi, de stage ou d’alternance, nous enregistrons son type, le titre du poste, l’entreprise, le lieu, la description, le moyen de candidature indiqué (lien et, le cas échéant, adresse e-mail), l’identifiant de votre compte comme auteur, l’état de l’offre et ses dates de création et de mise à jour. Dès sa publication, l’offre, avec l’identifiant de son auteur et l’adresse e-mail de candidature éventuelle, est visible de tous les utilisateurs connectés. Indiquez de préférence une adresse de recrutement plutôt qu’une adresse personnelle et n’inscrivez dans la description aucune donnée personnelle inutile. Vous pouvez supprimer vos offres à tout moment ; pour en corriger une, écrivez à collectif@mongulu.cm.

**Préférence d’affichage.** Le module de thème peut lire ou mémoriser une préférence sous la clé `nuxt-color-mode` dans le stockage local de votre navigateur. Cette valeur concerne l’affichage et ne constitue pas un identifiant de compte.

**Courriels.** Si vous écrivez à collectif@mongulu.cm, nous recevons votre adresse électronique, le contenu de votre message et les pièces jointes que vous choisissez d’envoyer. Fournissez uniquement les informations nécessaires à votre demande et évitez de transmettre des documents sensibles sans nécessité.

Le nom, la photo et l’adresse e-mail peuvent être fournis par LinkedIn lors de la connexion. Votre mot de passe LinkedIn est saisi uniquement chez LinkedIn et n’est pas reçu par Manzi-mfa. Les pages ne demandent ni CV ni coordonnées de paiement. Elles ne sollicitent pas votre localisation précise, votre caméra ou votre microphone. Le code des applications ne comporte pas d’outil publicitaire, de mesure d’audience, de profilage de candidats ou de décision automatisée de recrutement.

### 4. Finalités

Les données du compte permettent de vous authentifier, de maintenir votre session et d’afficher votre nom, votre photo et votre e-mail dans votre espace. Les informations du profil de mentorat servent à afficher votre profil et à préparer la mise en relation entre mentors et mentorés. Les offres d’emploi publiées servent à faire connaître des opportunités aux membres et à leur permettre de candidater directement auprès du recruteur indiqué.

Les informations techniques servent à afficher les pages et leurs ressources, maintenir leur disponibilité, protéger les sites contre les requêtes abusives et diagnostiquer les erreurs. La préférence locale sert à conserver un affichage cohérent.

Les informations que vous nous adressez par courriel servent à comprendre votre demande, vous répondre et, le cas échéant, traiter l’exercice de vos droits.

Nous ne vendons pas les données recueillies pour ces finalités et ne les utilisons pas pour de la publicité ciblée. Les informations de consultation ne servent pas à évaluer votre aptitude à un emploi ou à vous attribuer un mentor.

### 5. Fondements des traitements

Lorsque le RGPD s’applique, la création et la gestion du compte et du profil de mentorat, l’authentification, le maintien de la session et l’affichage du profil reposent sur l’exécution du contrat conclu avec l’utilisateur pour fournir l’espace connecté demandé (article 6, paragraphe 1, point b). Ce fondement couvre les traitements nécessaires à la fourniture de ce service.

Les traitements techniques nécessaires au fonctionnement et à la sécurité du site, ainsi que la réponse aux demandes générales, reposent sur l’intérêt légitime du collectif à fournir un service disponible et sûr et à répondre à ses interlocuteurs, dans les conditions permises par le droit applicable. Cet intérêt doit être mis en balance avec vos droits et la nécessité du traitement.

Le traitement des demandes d’exercice de droits repose sur les obligations de protection des données applicables au collectif. Une conservation ou une communication imposée par la loi repose sur l’obligation légale correspondante.

La simple consultation du site ne constitue pas un consentement général à l’utilisation de vos données. Un éventuel traitement futur nécessitant votre consentement fera l’objet d’un choix préalable, spécifique et révocable. Les données du compte ne sont pas utilisées pour la publicité ou pour évaluer une candidature.

### 6. Destinataires et prestataires

Les personnes du collectif habilitées à administrer le service ou à traiter votre demande peuvent accéder aux informations nécessaires à leur mission. Les offres d’emploi actives, y compris l’adresse e-mail de candidature éventuelle, sont accessibles à tous les utilisateurs connectés ; une candidature est ensuite adressée directement au recruteur, en dehors de Manzi-mfa.

Cloudflare intervient pour l’hébergement, la distribution des ressources et la protection du trafic. Sentry reçoit les erreurs techniques pour le diagnostic des pannes. Les courriels transitent également par les services de messagerie de l’expéditeur et du destinataire. Les informations peuvent être communiquées aux autorités lorsqu’une demande légalement valable impose cette communication.

Les polices Alegreya et Hanken Grotesk et le logo sont servis par nos sites : leur chargement ne nécessite pas de requête vers Google Fonts. Supabase héberge les comptes, les sessions, les profils et les offres d’emploi. LinkedIn assure la connexion et fournit les informations autorisées. Les photos restent hébergées à l’adresse fournie par LinkedIn : leur affichage entraîne une requête de votre navigateur vers cet hébergeur, sans transmettre l’adresse de la page Manzi-mfa comme référent.

Si vous demandez l’import, Apify exécute l’acteur HarvestAPI à partir de l’URL publique fournie. Apify traite cette URL et les informations publiques récupérées pour fournir le résultat de l’import.

Les informations relatives aux traitements de Cloudflare figurent dans sa [politique de confidentialité](https://www.cloudflare.com/privacypolicy/) et son [accord de traitement des données](https://www.cloudflare.com/cloudflare-customer-dpa/). Vous pouvez nous demander des précisions sur les prestataires intervenant dans le traitement de votre demande.

### 7. Traitements internationaux

Sentry héberge les événements d’erreur de ce projet aux États-Unis. Cloudflare, Supabase et LinkedIn utilisent des infrastructures internationales et les échanges par courriel peuvent également transiter par d’autres pays. L’import peut impliquer des traitements hors de l’Union européenne, notamment aux États-Unis, comme le prévoit l’[accord de traitement des données d’Apify](https://docs.apify.com/legal/data-processing-addendum). Des traitements peuvent donc avoir lieu hors de votre pays de résidence ; cette politique ne garantit pas une conservation exclusivement au Cameroun ou dans l’Union européenne.

Les transferts doivent respecter les conditions du droit applicable. Lorsque le RGPD s’applique, les transferts hors de l’Espace économique européen nécessitent un mécanisme autorisé, tel qu’une décision d’adéquation ou des clauses contractuelles types, selon le transfert concerné. Pour obtenir des informations sur les garanties concernant vos données, contactez collectif@mongulu.cm.

### 8. Durées de conservation

| Informations | Durée ou critère de conservation |
| --- | --- |
| Événements d’erreur Sentry | Suppression automatique après 30 jours en offre Developer ou 90 jours en offre Team, Business ou Enterprise ; l’offre au moment de la réception de l’événement détermine sa durée, même si l’abonnement change ensuite |
| Journaux d’exécution dans Cloudflare Workers Logs | Selon la documentation du prestataire à la date de cette version : 3 jours en offre Free et 7 jours en offre Paid ; suppression à l’expiration de la rétention de l’offre |
| Autres informations de trafic et de sécurité traitées par Cloudflare | Selon les finalités techniques, les obligations et les règles de conservation du prestataire ; la rétention des journaux Workers ne s’applique pas automatiquement à ces autres données |
| Préférence locale `nuxt-color-mode`, lorsqu’elle est mémorisée | Jusqu’à son remplacement ou à l’effacement des données du site dans votre navigateur ; aucune expiration automatique configurée par le module |
| Choix de mentor (identifiants du mentoré et du mentor, date du choix) | Chaque choix est conservé tant que les deux comptes existent. La suppression de l’un des comptes efface automatiquement ce choix. |
| Offres d’emploi publiées | Tant que le compte de leur auteur existe ; suppression avec le compte. Suppression immédiate lorsque l’auteur supprime l’offre. Une offre clôturée ou retirée n’est plus visible des autres utilisateurs |
| Correspondance et demandes d’exercice de droits | Pendant le traitement de la demande, puis uniquement pendant la durée nécessaire à la preuve de son traitement, à une obligation légale ou à la défense d’un droit ; suppression lorsque ces besoins cessent |
| Justificatif d’identité éventuellement nécessaire | Seulement le temps nécessaire à la vérification, sauf obligation légale de conservation |

Les [durées de rétention Sentry](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/) détaillent ce critère par offre et type de données.

La [documentation Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) précise les durées propres à ce service. Elles peuvent évoluer avec l’offre du prestataire. Contactez-nous pour connaître les conditions applicables à une demande particulière.

Le compte et son profil sont conservés tant que le compte existe. Pour demander leur suppression ou leur rectification, écrivez à collectif@mongulu.cm. La suppression du compte efface le profil, les offres d’emploi publiées et les choix de mentor associés à ce compte. Des sauvegardes ou journaux peuvent rester conservés selon les règles du prestataire et les obligations applicables. Aucun CV, réservation ou paiement n’est collecté par les fonctions actuelles.

### 9. Cookies et stockage local

Le code applicatif ne dépose pas de cookie publicitaire ou de mesure d’audience. La préférence éventuelle de thème est conservée dans le stockage local, distinct des cookies. Sur la plateforme, Supabase conserve également les éléments de session dans ce stockage pour maintenir votre connexion et renouveler les jetons expirés. Ils sont retirés à la déconnexion ou lorsque vous effacez les données du site dans votre navigateur. Pendant la création du profil, vos réponses sont conservées dans le stockage de session de l’onglet jusqu’à leur enregistrement, votre déconnexion ou la fermeture de l’onglet. Un brouillon d’offre est conservé dans cet onglet pour votre compte, jusqu’à sa publication, son abandon ou la fermeture de l’onglet.

Cloudflare peut utiliser des cookies de sécurité selon les protections activées. Sa [documentation sur les cookies](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/) décrit leurs fonctions et leurs durées ; cette liste générale ne signifie pas que tous ces cookies sont présents sur nos sites.

Vous pouvez effacer les cookies et le stockage local de chaque domaine dans les paramètres de votre navigateur. Vos préférences et certains mécanismes de sécurité pourront être réinitialisés.

Tout futur traceur nécessitant un consentement sera soumis à votre choix avant son activation. Vous pourrez le refuser et retirer votre consentement. La navigation seule ne vaudra pas acceptation.

### 10. Vos droits

Selon la législation applicable et les conditions qu’elle prévoit, vous pouvez demander l’accès à vos données, leur rectification ou leur effacement et vous opposer à certains traitements. Lorsque le RGPD s’applique, les droits à la limitation et, pour les traitements remplissant ses conditions, à la portabilité sont également prévus. Vous pouvez retirer un consentement lorsqu’un traitement repose sur celui-ci, sans remettre en cause sa licéité avant le retrait.

Écrivez à [collectif@mongulu.cm](mailto:collectif@mongulu.cm) en indiquant le site concerné et l’objet de votre demande. Ne transmettez que les éléments utiles pour retrouver vos informations. Nous ne demandons pas systématiquement une copie de pièce d’identité ; une vérification proportionnée peut être nécessaire en cas de doute raisonnable.

Nous traitons les demandes dans les délais du droit applicable. Lorsque le RGPD s’applique, la réponse intervient en principe dans un mois ; une prolongation de deux mois supplémentaires est possible dans les conditions du règlement, avec une information motivée dans le premier mois.

Vous pouvez saisir l’autorité de protection des données compétente. Lorsque le RGPD s’applique, il peut notamment s’agir de celle de votre résidence habituelle, de votre lieu de travail ou du lieu de la violation alléguée. Vous pouvez nous contacter pour obtenir les informations utiles à votre démarche.

### 11. Sécurité

Les deux sites utilisent HTTPS, qui chiffre les échanges entre votre navigateur et le point de terminaison du service. Cloudflare fournit l’hébergement et les protections techniques du trafic. Les profils ne sont pas publics. L’annuaire est réservé aux membres dont le profil est complet et actif. Les mentorés voient les autres mentorés et les mentors. Les mentors voient uniquement les autres mentors. L’annuaire affiche le nom, le rôle, la photo, le métier, l’entreprise ou l’école, les années d’expérience, les technologies et la présentation, selon les informations disponibles. L’adresse e-mail et le lien LinkedIn restent privés. Quand un mentoré choisit un mentor, nous enregistrons leurs identifiants et la date du choix pour préparer la mise en relation. Seul le mentoré peut consulter ses choix. Ils sont supprimés dès que l’un des deux comptes est supprimé. Chaque utilisateur ne peut compléter ou modifier que son propre profil. Seul un membre dont le profil est complet et actif peut publier une offre d’emploi, et uniquement en son propre nom ; seul l’auteur d’une offre peut la supprimer.

Aucun système ne garantit une sécurité absolue. Si vous constatez une divulgation ou un problème concernant vos données, signalez-le à collectif@mongulu.cm en évitant de communiquer davantage d’informations sensibles que nécessaire.

### 12. Mineurs et données sensibles

Les pages actuelles ne demandent pas l’âge des visiteurs ni de données sensibles et ne comportent pas de mécanisme de vérification d’âge ou d’autorisation parentale. Une visite par un mineur peut néanmoins donner lieu aux traitements techniques décrits dans cette politique.

Ne nous envoyez pas spontanément de données de santé, de documents d’identité ou d’autres informations sensibles qui ne sont pas nécessaires à votre demande. Les modalités d’accès au futur mentorat et les mesures relatives aux mineurs seront définies avant l’ouverture de ces fonctions, en fonction du droit applicable.

### 13. Évolution et liens externes

Cette politique sera actualisée lorsque les fonctions ou les pratiques de traitement changent. La date de version permettra d’identifier le texte le plus récent. Toute nouvelle collecte fera l’objet d’une information adaptée avant sa mise en œuvre et, lorsque cela est nécessaire, d’un consentement préalable.

Les deux sites Manzi-mfa sont couverts par le même texte. Les services tiers accessibles par des liens appliquent leurs propres politiques de confidentialité ; celles-ci ne remplacent pas nos obligations pour les traitements dont le collectif est responsable.

## Partie 3 — Notes de maintenance du document

Cette partie documente le périmètre technique de la version conservée dans le dépôt. Elle accompagne la politique sans constituer une certification de conformité ou de validation juridique.

- L’inventaire du 6 octobre 2026 couvre les sources de `apps/vitrine`, `apps/plateforme` et `layers/mongulu`, ainsi que les pages publiques. Il ne constitue pas un audit exhaustif des réglages Cloudflare ni de la messagerie.
- Les configurations Wrangler activent l’observabilité. La durée de Workers Logs dépend de l’offre ; Cloudflare annonce une évolution de son dispositif au 1er décembre 2026. Actualiser la section 8 si la rétention change.
- Les polices sont locales, le logo est commun aux deux sites et le module de thème utilise `localStorage` avec la clé `nuxt-color-mode`. La plateforme utilise Supabase Auth et une table privée par utilisateur pour les profils. L’e-mail reste dans Auth ; le nom et l’URL de photo sont conservés dans les métadonnées Auth et copiés dans le profil à sa création, sans synchronisation ultérieure de ce profil. Les permissions LinkedIn sont limitées à openid, profile et email.
- Faire relire les fondements juridiques, garanties de transfert et durées des sauvegardes par une personne qualifiée ; cette mise à jour ne constitue pas une validation juridique.
- Le contact désigné pour cette version est `collectif@mongulu.cm`. Les demandes et leurs justificatifs doivent être gérés selon les finalités et critères de conservation décrits ci-dessus.
- Notifications email des Quick Chats (F-008, octobre 2026) : le module est présent mais inactif tant que la réservation (F-007) ne l’appelle pas ou que `NUXT_NOTIFICATIONS_PROVIDER` vaut `log` (envoi à blanc, sans journal). Avant son activation, mettre à jour le texte public et `/confidentialite` : envoi au mentor et au mentoré de l’adresse e-mail, du nom de l’autre participant, de l’horaire et d’un lien vers l’échange par Cloudflare Email Service (prestataire déjà cité, nouvelle finalité) ; journal `notification_deliveries` sans adresse ni contenu (identifiants, statut, tentatives, codes d’erreur), supprimé avec le compte ; fondement : exécution du contrat ; durée de conservation du journal à fixer.
- Profil de mentorat (F-003, novembre 2026) : rôle, nom affiché, métier, années d’expérience, entreprise ou école, LinkedIn facultatif et technologies issues de la table `tech_skills`, enregistrés en une fois par `complete_profile`. Brouillon dans `sessionStorage` (clé `manzi:profile-draft:<id>`), effacé après enregistrement et à la déconnexion. La recherche (F-005) passe par `search_members` et le choix par `select_mentor`. Les choix sont conservés dans `mentor_selections`, inaccessible directement aux membres.
- Offres communautaires (F-010, décembre 2026) : table `job_offers` (type, titre, entreprise, lieu, description, `apply_url` et/ou `apply_email`, `author_id`, statut, dates), supprimée en cascade avec le profil. Toute offre `active` est lisible par le rôle `authenticated`, y compris `apply_email` et `author_id` ; l’auteur lit aussi ses offres non actives. Publication par tout profil complet et actif (`can_publish_jobs`, vrai par défaut, sert à révoquer) et active dès la publication, sans modération (décision du 2026-12-09). L’auteur supprime ses offres (`job_offers_delete_own`) ; aucune modification cliente. Fondement : exécution du contrat. Si le Job Board devient public (rôle `anon`), revoir l’exposition de `apply_email` et ce texte.
- Actualiser la politique et l’inventaire avant l’activation de CV, réservations, échanges, statistiques, paiements ou nouveaux prestataires. Les bases juridiques, garanties de transfert et règles relatives aux mineurs doivent correspondre aux traitements effectivement mis en œuvre.

Le [champ territorial du RGPD](https://www.cnil.fr/reglement-europeen-protection-donnees/chapitre1) dépend notamment de l’établissement, du ciblage de personnes dans l’Union européenne ou du suivi de leur comportement ; une simple accessibilité du site depuis l’Europe ne suffit pas à conclure à son application. Le [chapitre III du RGPD](https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre3) décrit les obligations d’information et les droits. Le cadre camerounais comprend la loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel ; ses conditions d’application doivent être prises en compte pour les traitements concernés.

Le texte destiné aux visiteurs (introduction et partie 2) est publié sur la vitrine à `/confidentialite`. Les notes de maintenance restent dans le dépôt. Maintenir le document et la page en accord lors de chaque mise à jour ; le test E2E de parité compare l’intégralité de ce texte au HTML SSR publié.
