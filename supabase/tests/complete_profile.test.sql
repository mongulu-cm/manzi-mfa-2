BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA extensions TO anon, authenticated;
SET search_path = public, extensions;
SELECT plan(26);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'mentor@example.invalid', '{"name":"Awa Mentor"}'),
  ('d0000000-0000-0000-0000-000000000002', 'other@example.invalid', '{"name":"Autre"}');
-- Utilisateur authentifié sans ligne de profil (cas dégradé).
INSERT INTO auth.users (id, email) VALUES ('d0000000-0000-0000-0000-000000000003', 'orphan@example.invalid');
DELETE FROM public.profiles WHERE id = 'd0000000-0000-0000-0000-000000000003';

-- Contrainte de complétude, indépendante de la fonction.
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = true WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Profil complet sans champs requis refusé');
UPDATE public.profiles SET role = 'mentee', headline = 'Étudiant', company_or_school = 'Université', years_of_experience = 0
  WHERE id = 'd0000000-0000-0000-0000-000000000002';
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = true, role = NULL WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Rôle manquant refusé');
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = true, display_name = '  ' WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Nom vide refusé');
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = true, headline = NULL WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Métier manquant refusé');
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = true, company_or_school = '' WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Entreprise ou école manquante refusée');
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = true, years_of_experience = NULL WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Expérience manquante refusée');
SELECT throws_ok($$UPDATE public.profiles SET display_name = repeat('a', 81) WHERE id = 'd0000000-0000-0000-0000-000000000002'$$, '23514', NULL, 'Nom > 80 caractères refusé');

-- Droits d'exécution.
SELECT ok(NOT has_function_privilege('anon', 'public.complete_profile(text, text, text, text, integer, text, text[])', 'EXECUTE'), 'Aucune exécution anonyme');
SELECT ok(has_function_privilege('authenticated', 'public.complete_profile(text, text, text, text, integer, text, text[])', 'EXECUTE'), 'Exécution authentifiée autorisée');
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT public.complete_profile('mentor', 'A', 'B', 'C', 1)$$, '42501', NULL, 'Appel anonyme refusé');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0000000-0000-0000-0000-000000000001', true);

-- Échecs : rien n'est écrit.
SELECT throws_ok($$SELECT public.complete_profile('mentor', 'Awa', '  ', 'Mongulu', 8)$$, '23514', NULL, 'Métier blanc refusé');
SELECT throws_ok($$SELECT public.complete_profile('chef', 'Awa', 'Architecte', 'Mongulu', 8)$$, '23514', NULL, 'Rôle inconnu refusé');
SELECT throws_ok($$SELECT public.complete_profile('mentor', 'Awa', 'Architecte', 'Mongulu', 8, 'https://example.com/awa')$$, '23514', NULL, 'URL LinkedIn invalide refusée');
SELECT throws_ok($$SELECT public.complete_profile('mentor', 'Awa', 'Architecte', 'Mongulu', 8, NULL, ARRAY['typescript', 'inconnu'])$$, '23514', 'unknown_skill', 'Technologie hors référentiel refusée');
SELECT is((SELECT is_onboarded FROM public.profiles WHERE id = (SELECT auth.uid())), false, 'Aucun profil partiel après les échecs');
SELECT is((SELECT headline FROM public.profiles WHERE id = (SELECT auth.uid())), NULL, 'Aucun champ écrit après les échecs');

-- Succès.
SELECT lives_ok($$SELECT public.complete_profile('mentor', '  Awa Ndiaye ', ' Architecte cloud ', 'Mongulu', 8, ' https://www.linkedin.com/in/awa ', ARRAY['vuejs', 'typescript', 'vuejs'])$$, 'Profil complet enregistré');
SELECT is((SELECT is_onboarded FROM public.profiles WHERE id = (SELECT auth.uid())), true, 'Profil marqué complet');
SELECT is((SELECT display_name FROM public.profiles WHERE id = (SELECT auth.uid())), 'Awa Ndiaye', 'Nom normalisé');
SELECT is((SELECT headline FROM public.profiles WHERE id = (SELECT auth.uid())), 'Architecte cloud', 'Métier normalisé');
SELECT is((SELECT linkedin_url FROM public.profiles WHERE id = (SELECT auth.uid())), 'https://www.linkedin.com/in/awa', 'LinkedIn normalisé');
SELECT is((SELECT skills FROM public.profiles WHERE id = (SELECT auth.uid())), ARRAY['typescript', 'vuejs'], 'Stack dédoublonnée et triée');
SELECT throws_ok($$SELECT public.complete_profile('mentee', 'Awa', 'Autre', 'Ailleurs', 1)$$, 'P0001', 'profile_already_completed', 'Second appel refusé');
RESET ROLE;
SELECT is((SELECT is_onboarded FROM public.profiles WHERE id = 'd0000000-0000-0000-0000-000000000002'), false, 'Le profil d''un autre utilisateur est intact');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0000000-0000-0000-0000-000000000003', true);
SELECT throws_ok($$SELECT public.complete_profile('mentee', 'Sans', 'Profil', 'Nulle part', 0)$$, 'P0002', 'profile_not_found', 'Absence de profil signalée');
SELECT set_config('request.jwt.claim.sub', 'd0000000-0000-0000-0000-000000000002', true);
SELECT lives_ok($$SELECT public.complete_profile('mentee', 'Autre', 'Étudiant', 'Université', 0)$$, 'Mentoré sans LinkedIn ni stack accepté');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
