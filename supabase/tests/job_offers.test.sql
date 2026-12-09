BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA extensions TO anon, authenticated;
SET search_path = public, extensions;
SELECT plan(40);

-- Publicateur autorisé, membre dont le droit a été retiré, publicateur au profil incomplet et publicateur désactivé.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('e0000000-0000-0000-0000-000000000001', 'publisher@example.invalid', '{"name":"Awa Publicatrice"}'),
  ('e0000000-0000-0000-0000-000000000002', 'member@example.invalid', '{"name":"Membre"}'),
  ('e0000000-0000-0000-0000-000000000003', 'pending@example.invalid', '{"name":"Incomplet"}'),
  ('e0000000-0000-0000-0000-000000000004', 'inactive@example.invalid', '{"name":"Inactif"}'),
  ('e0000000-0000-0000-0000-000000000005', 'mentee@example.invalid', '{"name":"Mentorée"}');
UPDATE public.profiles SET role = 'mentor', headline = 'Recruteuse', company_or_school = 'Mongulu',
  years_of_experience = 10, is_onboarded = true
  WHERE id IN ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000004');
UPDATE public.profiles SET role = 'mentee', headline = 'Étudiante', company_or_school = 'Université de Douala',
  years_of_experience = 0, is_onboarded = true
  WHERE id = 'e0000000-0000-0000-0000-000000000005';
SELECT ok((SELECT bool_and(can_publish_jobs) FROM public.profiles WHERE id::text LIKE 'e0000000-%'), 'Un nouveau membre peut publier par défaut');
UPDATE public.profiles SET can_publish_jobs = false WHERE id = 'e0000000-0000-0000-0000-000000000002';
UPDATE public.profiles SET is_active = false WHERE id = 'e0000000-0000-0000-0000-000000000004';

CREATE TEMP TABLE offer_sql (name text PRIMARY KEY, body text) ON COMMIT DROP;
GRANT SELECT ON offer_sql TO authenticated;
INSERT INTO offer_sql VALUES ('valid', $$
  INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('alternance', 'Développeur·se Vue.js', 'Mongulu', 'Douala ou à distance',
    'Rejoindre une équipe produit pour construire la plateforme de mentorat.', 'https://example.com/jobs/1')
$$);

SELECT ok(NOT has_column_privilege('authenticated', 'public.profiles', 'can_publish_jobs', 'UPDATE'), 'Le droit de publier n’est pas modifiable par le client');
SELECT ok(NOT has_column_privilege('authenticated', 'public.job_offers', 'author_id', 'INSERT'), 'L’auteur n’est pas choisi par le client');
SELECT ok(NOT has_column_privilege('authenticated', 'public.job_offers', 'status', 'INSERT'), 'L’état n’est pas choisi par le client');
SELECT ok(NOT has_table_privilege('authenticated', 'public.job_offers', 'UPDATE'), 'Aucune modification cliente avant F-011');
SELECT ok(NOT has_column_privilege('authenticated', 'public.job_offers', 'status', 'UPDATE'), 'L’état n’est pas modifiable par le client');
SELECT ok(NOT has_table_privilege('anon', 'public.job_offers', 'SELECT'), 'Aucune lecture anonyme');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000001', true);
SELECT lives_ok((SELECT body FROM offer_sql WHERE name = 'valid'), 'Un publicateur autorisé publie une offre valide');
SELECT is((SELECT author_id FROM public.job_offers WHERE title = 'Développeur·se Vue.js'), 'e0000000-0000-0000-0000-000000000001'::uuid, 'L’offre est rattachée à son auteur');
SELECT is((SELECT status FROM public.job_offers WHERE title = 'Développeur·se Vue.js'), 'active', 'L’offre est active dès sa publication');
SELECT lives_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_email)
  VALUES ('stage', 'Stage data', 'Mongulu', 'Yaoundé', 'Stage de six mois en analyse de données produit.', 'jobs@example.com')$$, 'Une candidature par email suffit');

SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description)
  VALUES ('emploi', 'Sans canal', 'Mongulu', 'Douala', 'Une offre sans aucun moyen de candidater est refusée.')$$, '23514', NULL, 'Un moyen de candidature est obligatoire');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('cdi', 'Type inconnu', 'Mongulu', 'Douala', 'Le type doit être emploi, stage ou alternance.', 'https://example.com')$$, '23514', NULL, 'Type d’offre inconnu refusé');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', '  Titre  ', 'Mongulu', 'Douala', 'Les espaces de bord doivent être retirés avant envoi.', 'https://example.com')$$, '23514', NULL, 'Espaces de bord refusés');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', 'Titre court', 'Mongulu', 'Douala', 'Trop court', 'https://example.com')$$, '23514', NULL, 'Description trop courte refusée');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', 'Lien non sécurisé', 'Mongulu', 'Douala', 'Seules les adresses https sont acceptées ici.', 'http://example.com')$$, '23514', NULL, 'Lien non https refusé');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', E'Titre\x07', 'Mongulu', 'Douala', 'Un caractère de contrôle invisible est refusé.', 'https://example.com')$$, '23514', NULL, 'Caractère de contrôle refusé');
SELECT throws_ok($$INSERT INTO public.job_offers (id, type, title, company, location, description, apply_url)
  SELECT id, type, title, company, location, description, apply_url FROM public.job_offers WHERE title = 'Développeur·se Vue.js'$$, '23505', NULL, 'Une nouvelle tentative avec le même identifiant ne crée pas de doublon');
SELECT lives_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', 'vendeur v', 'Mongulu', 'Douala', E'Description avec retours à la ligne.\n\n\tProfil : autonome.', 'https://example.com')$$, 'Lettre v en bord et retours à la ligne acceptés');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', 'Lien sans hôte', 'Mongulu', 'Douala', 'Un lien doit désigner un hôte réel pour être utilisable.', 'https://?')$$, '23514', NULL, 'Lien sans hôte refusé');
SELECT lives_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', 'Lien avec requête', 'Mongulu', 'Douala', 'Un lien avec chemin et paramètres reste accepté.', 'https://jobs.example.com/offre?id=42#postuler')$$, 'Lien avec chemin et paramètres accepté');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_email)
  VALUES ('emploi', 'Email invalide', 'Mongulu', 'Douala', 'L’adresse email doit avoir un format valide.', 'pas-un-email')$$, '23514', NULL, 'Email invalide refusé');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url, author_id)
  VALUES ('emploi', 'Usurpation', 'Mongulu', 'Douala', 'Publier au nom d’un autre membre est interdit.', 'https://example.com', 'e0000000-0000-0000-0000-000000000002')$$, '42501', NULL, 'Publication au nom d’un autre refusée');
SELECT throws_ok($$UPDATE public.profiles SET can_publish_jobs = true WHERE id = (SELECT auth.uid())$$, '42501', NULL, 'Un membre ne s’accorde pas le droit de publier');

SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000002', true);
SELECT throws_ok((SELECT body FROM offer_sql WHERE name = 'valid'), '42501', NULL, 'Un membre dont le droit a été retiré ne publie pas');
SELECT is((SELECT count(*)::integer FROM public.job_offers), 4, 'Un membre lit les offres actives');
SELECT throws_ok($$UPDATE public.job_offers SET status = 'closed' WHERE title = 'vendeur v'$$, '42501', NULL, 'Un membre ne modifie pas l’offre d’un autre');

-- Seul l'auteur supprime une offre, mentor compris.
SELECT lives_ok($$DELETE FROM public.job_offers WHERE title = 'vendeur v'$$, 'La suppression de l’offre d’un autre n’échoue pas bruyamment');
SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000005', true);
SELECT is((SELECT count(*)::integer FROM public.job_offers), 4, 'Un mentoré lit les offres actives');
SELECT lives_ok($$DELETE FROM public.job_offers$$, 'La suppression par un autre membre n’échoue pas bruyamment');
SELECT is((SELECT count(*)::integer FROM public.job_offers), 4, 'Ni un mentor ni un autre membre ne supprime l’offre d’un autre');

SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000001', true);
SELECT lives_ok($$DELETE FROM public.job_offers WHERE title IN ('vendeur v', 'Lien avec requête')$$, 'L’auteur supprime ses offres');
SELECT is((SELECT count(*)::integer FROM public.job_offers), 2, 'Les offres supprimées par leur auteur ont disparu');

SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000003', true);
SELECT throws_ok((SELECT body FROM offer_sql WHERE name = 'valid'), '42501', NULL, 'Un profil incomplet ne publie pas');
SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000004', true);
SELECT throws_ok((SELECT body FROM offer_sql WHERE name = 'valid'), '42501', NULL, 'Un profil désactivé ne publie pas');
RESET ROLE;

-- Une offre fermée disparaît du Job Board mais reste visible par son auteur.
ALTER TABLE public.job_offers DISABLE TRIGGER tr_job_offers_set_updated_at;
UPDATE public.job_offers SET updated_at = '2000-01-01T00:00:00Z' WHERE title = 'Développeur·se Vue.js';
ALTER TABLE public.job_offers ENABLE TRIGGER tr_job_offers_set_updated_at;
UPDATE public.job_offers SET status = 'closed' WHERE title = 'Développeur·se Vue.js';
SELECT ok((SELECT updated_at > '2000-01-01T00:00:00Z' FROM public.job_offers WHERE title = 'Développeur·se Vue.js'), 'La date de mise à jour est renouvelée par le trigger');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000005', true);
SELECT is((SELECT count(*)::integer FROM public.job_offers), 1, 'Une offre fermée n’est plus lue par les autres');
SELECT set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000001', true);
SELECT is((SELECT count(*)::integer FROM public.job_offers), 2, 'L’auteur retrouve ses offres fermées');
RESET ROLE;

SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT * FROM public.job_offers$$, '42501', NULL, 'Lecture anonyme refusée');
SELECT throws_ok($$INSERT INTO public.job_offers (type, title, company, location, description, apply_url)
  VALUES ('emploi', 'Anonyme', 'Mongulu', 'Douala', 'Une publication anonyme est toujours refusée.', 'https://example.com')$$, '42501', NULL, 'Publication anonyme refusée');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
