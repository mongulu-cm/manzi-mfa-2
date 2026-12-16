BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA extensions TO authenticated;
SET search_path = public, extensions;
SELECT plan(23);

INSERT INTO auth.users (id)
SELECT ('f0050000-0000-0000-0000-00000000000' || i)::uuid FROM generate_series(1, 6) AS i;
UPDATE public.profiles SET
  role = CASE WHEN right(id::text, 1) IN ('1', '2') THEN 'mentee' ELSE 'mentor' END,
  is_onboarded = right(id::text, 1) <> '5', is_active = right(id::text, 1) <> '6',
  display_name = 'Membre ' || right(id::text, 1), headline = 'Web', company_or_school = 'Douala',
  years_of_experience = 0, skills = ARRAY['vuejs']
WHERE id::text LIKE 'f0050000-%';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'f0050000-0000-0000-0000-000000000001', true);
SELECT results_eq($$SELECT display_name FROM public.search_members() WHERE id::text LIKE 'f0050000-%'$$,
  $$VALUES ('Membre 3'), ('Membre 4'), ('Membre 2')$$,
  'Un mentoré voit les mentors puis les autres mentorés, sans lui-même, brouillons ou inactifs');
SELECT is((SELECT count(*) FROM public.search_members('vUE.js', 'mentee') WHERE id::text LIKE 'f0050000-%'), 1::bigint, 'Recherche par libellé et rôle');
SELECT is_empty($$SELECT * FROM public.search_members('%') WHERE id::text LIKE 'f0050000-%'$$, 'Les caractères spéciaux sont littéraux');
SELECT ok((SELECT NOT (to_jsonb(m) ?| ARRAY['linkedin_url','resume_url','linkedin_details','email'])
  FROM public.search_members() m WHERE display_name = 'Membre 2'), 'Les données privées sont absentes');
SELECT throws_ok($$SELECT public.select_mentor('f0050000-0000-0000-0000-000000000002')$$, '42501', NULL, 'Un mentoré ne peut pas être choisi');
SELECT throws_ok($$SELECT public.select_mentor('f0050000-0000-0000-0000-000000000005')$$, '42501', NULL, 'Mentor incomplet refusé');
SELECT throws_ok($$SELECT public.select_mentor('f0050000-0000-0000-0000-000000000006')$$, '42501', NULL, 'Mentor inactif refusé');
SELECT lives_ok($$SELECT public.select_mentor('f0050000-0000-0000-0000-000000000003')$$, 'Un mentoré choisit un mentor');
SELECT lives_ok($$SELECT public.select_mentor('f0050000-0000-0000-0000-000000000003')$$, 'Le second appel est idempotent');
SELECT ok((SELECT selected FROM public.search_members() WHERE display_name = 'Membre 3'), 'Le choix est conservé');
SELECT throws_ok($$SELECT * FROM public.mentor_selections$$, '42501', NULL, 'Les relations ne sont pas directement lisibles');
SELECT throws_ok($$INSERT INTO public.mentor_selections (mentee_id, mentor_id) VALUES (auth.uid(), 'f0050000-0000-0000-0000-000000000002')$$, '42501', NULL, 'Aucune écriture directe');
SELECT set_config('request.jwt.claim.sub', 'f0050000-0000-0000-0000-000000000002', true);
SELECT is_empty($$SELECT * FROM public.search_members() WHERE selected$$, 'Le choix reste propre au mentoré');

SELECT set_config('request.jwt.claim.sub', 'f0050000-0000-0000-0000-000000000003', true);
SELECT results_eq($$SELECT display_name FROM public.search_members() WHERE id::text LIKE 'f0050000-%'$$,
  $$VALUES ('Membre 4')$$, 'Un mentor voit uniquement les autres mentors actifs et complets');
SELECT is_empty($$SELECT * FROM public.search_members('Douala', 'mentee')$$, 'Le filtre ne permet pas de voir les mentorés');
SELECT throws_ok($$SELECT public.select_mentor('f0050000-0000-0000-0000-000000000004')$$, '42501', NULL, 'Un mentor ne peut pas sélectionner');
SELECT throws_ok($$UPDATE public.profiles SET role = 'mentee' WHERE id = auth.uid()$$, '42501', NULL, 'Rôle verrouillé');
SELECT throws_ok($$UPDATE public.profiles SET is_onboarded = false WHERE id = auth.uid()$$, '42501', NULL, 'Pas de contournement par un brouillon');

SELECT set_config('request.jwt.claim.sub', 'f0050000-0000-0000-0000-000000000005', true);
SELECT is_empty($$SELECT * FROM public.search_members()$$, 'Profil incomplet refusé');
SELECT set_config('request.jwt.claim.sub', 'f0050000-0000-0000-0000-000000000006', true);
SELECT is_empty($$SELECT * FROM public.search_members()$$, 'Profil inactif refusé');
RESET ROLE;
SELECT ok(NOT has_function_privilege('anon', 'public.search_members(text,text)', 'EXECUTE'), 'Annuaire inaccessible aux visiteurs');
SELECT ok(NOT has_function_privilege('anon', 'public.select_mentor(uuid)', 'EXECUTE'), 'Sélection inaccessible aux visiteurs');
SELECT is((SELECT count(*) FROM public.mentor_selections WHERE mentee_id = 'f0050000-0000-0000-0000-000000000001'), 1::bigint, 'Une seule relation persistée');
SELECT * FROM finish();
ROLLBACK;
