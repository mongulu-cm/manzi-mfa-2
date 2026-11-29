BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(7);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('d1000000-0000-0000-0000-000000000001', 'import@example.invalid', '{"name":"Test LinkedIn"}');

SELECT ok(NOT has_table_privilege('authenticated', 'public.linkedin_profile_imports', 'SELECT'), 'Brut invisible au navigateur');
SELECT ok(NOT has_function_privilege('authenticated', 'public.claim_linkedin_profile_import(uuid)', 'EXECUTE'), 'Réservation réservée au serveur');
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.complete_linkedin_profile(uuid,timestamptz,text,text,text,text,integer,jsonb,text[],jsonb)', 'EXECUTE'),
  'Écriture de l’import réservée au serveur'
);

SET LOCAL ROLE service_role;
SELECT set_config('test.linkedin_attempt', public.claim_linkedin_profile_import('d1000000-0000-0000-0000-000000000001')::text, true);
RESET ROLE;
SELECT isnt(current_setting('test.linkedin_attempt', true), NULL, 'Le serveur réserve le premier import');
SELECT is(public.claim_linkedin_profile_import('d1000000-0000-0000-0000-000000000001'), NULL, 'Une deuxième réservation est refusée');

SET LOCAL ROLE service_role;
DO $$
BEGIN
  PERFORM public.complete_linkedin_profile(
    'd1000000-0000-0000-0000-000000000001', current_setting('test.linkedin_attempt')::timestamptz,
    'mentor', 'https://www.linkedin.com/in/exemple', 'Développeur', 'Entreprise', 2,
    '{"company":"Entreprise","school":null,"experienceMonths":30,"experience":[],"education":[]}',
    ARRAY['Technologie non répertoriée'], '[{"headline":"Développeur","original":true}]'
  );
END;
$$;
RESET ROLE;
SELECT is(
  (SELECT raw_payload FROM public.linkedin_profile_imports WHERE profile_id = 'd1000000-0000-0000-0000-000000000001'),
  '[{"headline":"Développeur","original":true}]'::jsonb,
  'Résultat brut conservé'
);
SELECT is(
  (SELECT linkedin_skills FROM public.profiles WHERE id = 'd1000000-0000-0000-0000-000000000001' AND is_onboarded),
  ARRAY['Technologie non répertoriée'],
  'Le profil sert les compétences importées'
);
SELECT * FROM finish();
ROLLBACK;
