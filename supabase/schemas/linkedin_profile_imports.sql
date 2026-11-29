CREATE TABLE public.linkedin_profile_imports (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_attempt_at timestamptz NOT NULL,
  raw_payload jsonb CHECK (jsonb_typeof(raw_payload) = 'array')
);

ALTER TABLE public.linkedin_profile_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.linkedin_profile_imports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.linkedin_profile_imports TO service_role;

-- Réserve un import avant l'appel facturé. Deux requêtes simultanées ne lancent pas deux acteurs.
CREATE FUNCTION public.claim_linkedin_profile_import(p_profile_id uuid)
RETURNS timestamptz
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO public.linkedin_profile_imports AS attempts (profile_id, last_attempt_at)
  SELECT id, clock_timestamp() FROM public.profiles
  WHERE id = p_profile_id AND NOT is_onboarded
  ON CONFLICT (profile_id) DO UPDATE SET last_attempt_at = EXCLUDED.last_attempt_at
  WHERE attempts.raw_payload IS NULL
    AND attempts.last_attempt_at < clock_timestamp() - interval '90 seconds'
  RETURNING last_attempt_at;
$$;

REVOKE ALL ON FUNCTION public.claim_linkedin_profile_import(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_linkedin_profile_import(uuid) TO service_role;

CREATE FUNCTION public.complete_linkedin_profile(
  p_profile_id uuid, p_attempt_at timestamptz, p_role text, p_url text,
  p_headline text, p_organization text, p_years integer, p_details jsonb,
  p_skills text[], p_raw jsonb
)
RETURNS public.profiles
LANGUAGE plpgsql
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.complete_linkedin_profile(uuid, timestamptz, text, text, text, text, integer, jsonb, text[], jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_linkedin_profile(uuid, timestamptz, text, text, text, text, integer, jsonb, text[], jsonb)
  TO service_role;
