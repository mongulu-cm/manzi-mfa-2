SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.complete_profile (
  p_role                text,
  p_display_name        text,
  p_headline            text,
  p_company_or_school   text,
  p_years_of_experience integer,
  p_linkedin_url        text    DEFAULT NULL::text,
  p_skills              text[]  DEFAULT '{}'::text[]
)
  RETURNS public.profiles
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  uid uuid := (SELECT auth.uid());
  result public.profiles;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = uid) THEN
    RAISE EXCEPTION 'profile_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  -- La condition NOT is_onboarded est réévaluée après verrouillage de la ligne :
  -- deux appels concurrents ne peuvent pas compléter deux fois le profil.
  UPDATE public.profiles SET
    role = p_role,
    display_name = nullif(btrim(p_display_name), ''),
    headline = nullif(btrim(p_headline), ''),
    company_or_school = nullif(btrim(p_company_or_school), ''),
    years_of_experience = p_years_of_experience,
    linkedin_url = nullif(btrim(p_linkedin_url), ''),
    skills = coalesce((SELECT array_agg(DISTINCT s ORDER BY s) FROM unnest(p_skills) AS s), '{}'::text[]),
    is_onboarded = true
  WHERE id = uid AND NOT is_onboarded
  RETURNING * INTO result;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile_already_completed' USING ERRCODE = 'raise_exception';
  END IF;
  RETURN result;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."complete_profile"(text, text, text, text, integer, text, text[]) FROM PUBLIC, "service_role", "anon";

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_display_name_check" CHECK (((display_name IS NULL) OR (char_length(display_name) <= 80)));

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_onboarded_complete" CHECK (((NOT is_onboarded) OR ((role IS NOT NULL) AND (NULLIF(btrim(display_name), ''::text) IS
    NOT NULL) AND (NULLIF(btrim(headline), ''::text) IS NOT NULL) AND (NULLIF(btrim(company_or_school), ''::text) IS NOT NULL) AND (years_of_experience IS NOT NULL))));

GRANT EXECUTE ON FUNCTION "public"."complete_profile"(text, text, text, text, integer, text, text[]) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."complete_profile"(text, text, text, text, integer, text, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_profile"(text, text, text, text, integer, text, text[]) TO "postgres";
