BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA extensions TO anon, authenticated;
SET search_path = public, extensions;
SELECT plan(16);

INSERT INTO public.tech_skills (slug, label, category, is_active) VALUES
  ('retired-tool', 'Outil retiré', 'outils', false);
INSERT INTO auth.users (id, email) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'skills@example.invalid');
-- Un profil qui contenait déjà une technologie avant son retrait du référentiel.
ALTER TABLE public.profiles DISABLE TRIGGER tr_profiles_skills_in_catalog;
UPDATE public.profiles SET skills = ARRAY['retired-tool'] WHERE id = 'c0000000-0000-0000-0000-000000000001';
ALTER TABLE public.profiles ENABLE TRIGGER tr_profiles_skills_in_catalog;

SELECT is((SELECT count(*) FROM public.tech_skills WHERE is_active), 39::bigint, 'Les 39 technologies du référentiel initial sont chargées');
SELECT is((SELECT label FROM public.tech_skills WHERE slug = 'vuejs'), 'Vue.js', 'Le libellé est distinct du slug');
SELECT throws_ok($$INSERT INTO public.tech_skills (slug, label, category) VALUES ('Vue JS', 'Vue', 'frontend')$$, '23514', NULL, 'Slug invalide refusé');
SELECT throws_ok($$INSERT INTO public.tech_skills (slug, label, category) VALUES ('ok', 'Ok', 'inconnue')$$, '23514', NULL, 'Catégorie inconnue refusée');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c0000000-0000-0000-0000-000000000001', true);
SELECT ok((SELECT count(*) FROM public.tech_skills) >= 15, 'Un utilisateur connecté lit le référentiel');
SELECT is((SELECT count(*)::integer FROM public.tech_skills WHERE slug = 'retired-tool'), 0, 'Les technologies retirées sont masquées');
SELECT throws_ok($$INSERT INTO public.tech_skills (slug, label, category) VALUES ('pirate', 'Pirate', 'outils')$$, '42501', NULL, 'Ajout client interdit');
SELECT throws_ok($$UPDATE public.tech_skills SET label = 'Pirate' WHERE slug = 'vuejs'$$, '42501', NULL, 'Modification cliente interdite');
SELECT throws_ok($$DELETE FROM public.tech_skills WHERE slug = 'vuejs'$$, '42501', NULL, 'Suppression cliente interdite');

SELECT lives_ok($$UPDATE public.profiles SET skills = ARRAY['retired-tool', 'typescript'] WHERE id = (SELECT auth.uid())$$, 'Une technologie retirée déjà présente est conservée');
SELECT throws_ok($$UPDATE public.profiles SET skills = ARRAY['typescript', 'cobol-inconnu'] WHERE id = (SELECT auth.uid())$$, '23514', 'unknown_skill', 'Technologie hors référentiel refusée');
SELECT throws_ok($$UPDATE public.profiles SET skills = ARRAY['typescript'] WHERE id = (SELECT auth.uid()); UPDATE public.profiles SET skills = ARRAY['typescript', 'retired-tool'] WHERE id = (SELECT auth.uid())$$, '23514', 'unknown_skill', 'Une technologie retirée ne peut pas être ajoutée');
SELECT lives_ok($$UPDATE public.profiles SET skills = '{}' WHERE id = (SELECT auth.uid())$$, 'Stack vide acceptée');
SELECT is((SELECT skills FROM public.profiles WHERE id = (SELECT auth.uid())), '{}'::text[], 'Stack vide persistée');
RESET ROLE;

SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT * FROM public.tech_skills$$, '42501', NULL, 'Lecture anonyme interdite');
RESET ROLE;
SELECT ok(NOT has_function_privilege('authenticated', 'private.assert_skills_in_catalog()', 'EXECUTE'), 'Fonction de contrôle inaccessible aux clients');

SELECT * FROM finish();
ROLLBACK;
