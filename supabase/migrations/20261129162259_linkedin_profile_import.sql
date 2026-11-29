SET local check_function_bodies = off;

ALTER TABLE "public"."profiles"
  DROP CONSTRAINT "profiles_onboarded_complete";

CREATE TABLE "public"."linkedin_profile_imports" (
  "profile_id"      uuid                     NOT NULL,
  "last_attempt_at" timestamp with time zone NOT NULL,
  "raw_payload"     jsonb,
  CONSTRAINT "linkedin_profile_imports_pkey" PRIMARY KEY (profile_id),
  CONSTRAINT "linkedin_profile_imports_raw_payload_check" CHECK ((jsonb_typeof(raw_payload) = 'array'::text))
);

ALTER TABLE "public"."linkedin_profile_imports"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."linkedin_profile_imports" FROM "anon", "authenticated";

ALTER TABLE "public"."profiles"
  ADD COLUMN "linkedin_details" jsonb;

ALTER TABLE "public"."profiles"
  ADD COLUMN "linkedin_skills" text[];

CREATE OR REPLACE FUNCTION public.claim_linkedin_profile_import (
  p_profile_id uuid
)
  RETURNS timestamp WITH time zone
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
  INSERT INTO public.linkedin_profile_imports AS attempts (profile_id, last_attempt_at)
  SELECT id, clock_timestamp() FROM public.profiles
  WHERE id = p_profile_id AND NOT is_onboarded
  ON CONFLICT (profile_id) DO UPDATE SET last_attempt_at = EXCLUDED.last_attempt_at
  WHERE attempts.raw_payload IS NULL
    AND attempts.last_attempt_at < clock_timestamp() - interval '90 seconds'
  RETURNING last_attempt_at;
$function$;

REVOKE ALL ON FUNCTION "public"."claim_linkedin_profile_import"(uuid) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.complete_linkedin_profile (
  p_profile_id   uuid,
  p_attempt_at   timestamp with time zone,
  p_role         text,
  p_url          text,
  p_headline     text,
  p_organization text,
  p_years        integer,
  p_details      jsonb,
  p_skills       text[],
  p_raw          jsonb
)
  RETURNS public.profiles
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  result public.profiles;
BEGIN
  UPDATE public.linkedin_profile_imports SET raw_payload = p_raw
  WHERE profile_id = p_profile_id AND last_attempt_at = p_attempt_at AND raw_payload IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'linkedin_import_expired';
  END IF;

  UPDATE public.profiles SET
    role = p_role,
    linkedin_url = p_url,
    headline = p_headline,
    company_or_school = p_organization,
    years_of_experience = p_years,
    linkedin_details = p_details,
    linkedin_skills = p_skills,
    is_onboarded = true
  WHERE id = p_profile_id AND NOT is_onboarded
  RETURNING * INTO result;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile_already_completed';
  END IF;
  RETURN result;
END;
$function$;

REVOKE ALL
  ON FUNCTION "public"."complete_linkedin_profile"(uuid, timestamp WITH time zone, text, text, text, text, integer, jsonb, text[], jsonb)
  FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_active_mentors()
  RETURNS TABLE (
    id                  uuid,
    display_name        text,
    avatar_url          text,
    headline            text,
    company_or_school   text,
    years_of_experience integer,
    skills              text[],
    bio                 text
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT p.id, p.display_name, p.avatar_url, p.headline,
    p.company_or_school, p.years_of_experience, coalesce(p.linkedin_skills, p.skills), p.bio
  FROM public.profiles AS p
  WHERE (SELECT auth.uid()) IS NOT NULL
    AND p.role = 'mentor' AND p.is_active = true AND p.is_onboarded = true;
$function$;

ALTER TABLE "public"."linkedin_profile_imports"
  ADD CONSTRAINT "linkedin_profile_imports_profile_id_fkey" FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_linkedin_details_check" CHECK ((jsonb_typeof(linkedin_details) = 'object'::text));

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_onboarded_complete" CHECK (((NOT is_onboarded) OR ((role IS NOT NULL) AND (NULLIF(btrim(display_name), ''::text) IS NOT NULL) AND ((linkedin_details IS
    NOT NULL) OR ((NULLIF(btrim(headline), ''::text) IS NOT NULL) AND (NULLIF(btrim(company_or_school), ''::text) IS NOT NULL) AND (years_of_experience IS NOT NULL))))));

REVOKE ALL ON FUNCTION "public"."claim_linkedin_profile_import"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_linkedin_profile_import"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_linkedin_profile_import"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."complete_linkedin_profile"(uuid, timestamp WITH time zone, text, text, text, text, integer, jsonb, text[], jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_linkedin_profile"(uuid, timestamp WITH time zone, text, text, text, text, integer, jsonb, text[], jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_linkedin_profile"(uuid, timestamp WITH time zone, text, text, text, text, integer, jsonb, text[], jsonb) TO "service_role";

REVOKE ALL ON TABLE "public"."linkedin_profile_imports" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."linkedin_profile_imports" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."linkedin_profile_imports" TO "service_role";
