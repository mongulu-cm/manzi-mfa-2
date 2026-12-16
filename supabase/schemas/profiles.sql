CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.valid_skill_labels(value text[], max_items integer, max_length integer)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT value IS NULL OR (
    cardinality(value) <= max_items
    AND (cardinality(value) = 0 OR array_ndims(value) = 1)
    AND NOT EXISTS (
      SELECT 1 FROM unnest(value) AS skill
      WHERE skill IS NULL OR btrim(skill, E' \t\n\r\v\f') = '' OR char_length(skill) > max_length
    )
  );
$$;
REVOKE ALL ON FUNCTION private.valid_skill_labels(text[], integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.valid_skill_labels(text[], integer, integer) TO authenticated, service_role;

CREATE FUNCTION private.valid_profile_skills(value text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
RETURN private.valid_skill_labels(value, 30, 50);
REVOKE ALL ON FUNCTION private.valid_profile_skills(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.valid_profile_skills(text[]) TO authenticated, service_role;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  role text CHECK (role IN ('mentor', 'mentee')),
  headline text CHECK (headline IS NULL OR char_length(headline) <= 120),
  company_or_school text CHECK (company_or_school IS NULL OR char_length(company_or_school) <= 120),
  years_of_experience integer CHECK (years_of_experience >= 0 AND years_of_experience <= 70),
  linkedin_url text CHECK (linkedin_url IS NULL OR linkedin_url ~* '^https://([a-z0-9-]+\.)*linkedin\.com(/.*)?$'),
  skills text[] DEFAULT '{}'::text[] CHECK (private.valid_profile_skills(skills)),
  linkedin_details jsonb CHECK (jsonb_typeof(linkedin_details) = 'object'),
  linkedin_skills text[] CHECK (private.valid_skill_labels(linkedin_skills, 200, 120)),
  bio text CHECK (bio IS NULL OR char_length(bio) <= 1000),
  resume_url text CHECK (resume_url IS NULL OR char_length(resume_url) <= 500),
  is_onboarded boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  -- Droit de publier des offres (F-010) : accordé à l'inscription, retiré par un administrateur, jamais modifié par le client.
  can_publish_jobs boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_display_name_check CHECK (display_name IS NULL OR char_length(display_name) <= 80),
  -- L’import termine le profil même si certaines données publiques manquent.
  CONSTRAINT profiles_onboarded_complete CHECK (
    NOT is_onboarded OR (
      role IS NOT NULL
      AND nullif(btrim(display_name), '') IS NOT NULL
      AND (
        linkedin_details IS NOT NULL OR (
          nullif(btrim(headline), '') IS NOT NULL
          AND nullif(btrim(company_or_school), '') IS NOT NULL
          AND years_of_experience IS NOT NULL
        )
      )
    )
  )
);

CREATE INDEX idx_profiles_active_mentors ON public.profiles (id)
  WHERE role = 'mentor' AND is_active = true AND is_onboarded = true;
CREATE INDEX idx_profiles_skills ON public.profiles USING GIN (skills);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (display_name, headline, company_or_school, years_of_experience, linkedin_url, skills, bio, resume_url, role, is_onboarded) ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

CREATE POLICY profiles_read_own ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- L'annuaire traverse la RLS uniquement pour cette projection publique figée.
-- La table brute reste lisible par son propriétaire seul.
CREATE FUNCTION public.list_active_mentors()
RETURNS TABLE (
  id uuid,
  display_name text,
  avatar_url text,
  headline text,
  company_or_school text,
  years_of_experience integer,
  skills text[],
  bio text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.display_name, p.avatar_url, p.headline,
    p.company_or_school, p.years_of_experience, coalesce(p.linkedin_skills, p.skills), p.bio
  FROM public.profiles AS p
  WHERE EXISTS (SELECT 1 FROM public.profiles AS viewer
    WHERE viewer.id = (SELECT auth.uid()) AND viewer.is_active AND viewer.is_onboarded)
    AND p.role = 'mentor' AND p.is_active = true AND p.is_onboarded = true;
$$;

REVOKE ALL ON FUNCTION public.list_active_mentors() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_active_mentors() TO authenticated, service_role;

-- Enregistre le profil complet en une seule instruction : tout ou rien (F-003).
-- SECURITY INVOKER : la RLS et les droits par colonne de l'utilisateur s'appliquent.
CREATE FUNCTION public.complete_profile(
  p_role text,
  p_display_name text,
  p_headline text,
  p_company_or_school text,
  p_years_of_experience integer,
  p_linkedin_url text DEFAULT NULL,
  p_skills text[] DEFAULT '{}'::text[]
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.complete_profile(text, text, text, text, integer, text, text[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_profile(text, text, text, text, integer, text, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION private.set_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
AS $function$
BEGIN
  NEW.updated_at = now();
  NEW.created_at = OLD.created_at;
  NEW.id = OLD.id;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.set_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER tr_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Auth crée le compte sans JWT utilisateur : NEW.id est la source de l’identité.
-- Aucune métadonnée LinkedIn ne participe aux autorisations.
CREATE FUNCTION private.create_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    CASE WHEN jsonb_typeof(NEW.raw_user_meta_data -> 'name') = 'string'
      THEN nullif(left(btrim(NEW.raw_user_meta_data ->> 'name', E' \t\n\r\v\f'), 80), '') END,
    CASE WHEN jsonb_typeof(NEW.raw_user_meta_data -> 'picture') = 'string'
      AND (NEW.raw_user_meta_data ->> 'picture') ~ '^https://[^/@[:space:]]+(/[^[:space:]]*)?$'
      THEN NEW.raw_user_meta_data ->> 'picture' END
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.create_profile() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.create_profile();

-- Le rôle détermine les droits de lecture. Empêcher aussi un retour au brouillon.
CREATE FUNCTION private.keep_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' AND OLD.is_onboarded
     AND (NEW.role IS DISTINCT FROM OLD.role OR NOT NEW.is_onboarded) THEN
    RAISE EXCEPTION 'profile_role_locked' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.keep_profile_role() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER tr_profiles_keep_role
  BEFORE UPDATE OF role, is_onboarded ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.keep_profile_role();

-- La paire identifie la relation pour les futurs échanges. Seul le mentoré
-- voit ses choix dans l'annuaire, même après rechargement.
CREATE TABLE public.mentor_selections (
  mentee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (mentee_id, mentor_id),
  CHECK (mentee_id <> mentor_id)
);
CREATE INDEX mentor_selections_mentor_idx ON public.mentor_selections (mentor_id);
ALTER TABLE public.mentor_selections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mentor_selections FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.mentor_selections TO service_role;

CREATE FUNCTION public.select_mentor(p_mentor_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  viewer_id uuid := (SELECT auth.uid());
BEGIN
  PERFORM 1 FROM public.profiles AS viewer, public.profiles AS mentor
  WHERE viewer.id = viewer_id AND viewer.role = 'mentee' AND viewer.is_active AND viewer.is_onboarded
    AND mentor.id = p_mentor_id AND mentor.role = 'mentor' AND mentor.is_active AND mentor.is_onboarded
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'selection_unavailable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO public.mentor_selections (mentee_id, mentor_id)
  VALUES (viewer_id, p_mentor_id)
  ON CONFLICT DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.select_mentor(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.select_mentor(uuid) TO authenticated;

-- Filtrer avant pagination. Aucune identité ou autorisation fournie par le client.
CREATE FUNCTION public.search_members(p_query text DEFAULT '', p_role text DEFAULT NULL)
RETURNS TABLE (
  id uuid, role text, display_name text, avatar_url text, headline text,
  company_or_school text, years_of_experience integer, skills text[], bio text, selected boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.role, p.display_name, p.avatar_url, p.headline,
    p.company_or_school, p.years_of_experience, tech.labels, p.bio,
    s.mentor_id IS NOT NULL
  FROM public.profiles AS viewer
  JOIN public.profiles AS p ON p.id <> viewer.id
    AND (p.role = 'mentor' OR (viewer.role = 'mentee' AND p.role = 'mentee'))
  LEFT JOIN public.mentor_selections AS s ON s.mentee_id = viewer.id AND s.mentor_id = p.id
  CROSS JOIN LATERAL (
    SELECT coalesce(p.linkedin_skills, ARRAY(
      SELECT coalesce(t.label, skill.slug) FROM unnest(p.skills) AS skill(slug)
      LEFT JOIN public.tech_skills AS t ON t.slug = skill.slug AND t.is_active
      ORDER BY 1
    )) AS labels
  ) AS tech
  WHERE viewer.id = (SELECT auth.uid()) AND viewer.is_active AND viewer.is_onboarded
    AND p.is_active AND p.is_onboarded
    AND (p_role IS NULL OR p.role = p_role)
    AND strpos(lower(concat_ws(' ', p.display_name, p.headline, p.company_or_school,
      array_to_string(tech.labels, ' '))), lower(btrim(p_query))) > 0
  ORDER BY p.role DESC, lower(p.display_name), p.id;
$$;
REVOKE ALL ON FUNCTION public.search_members(text, text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.search_members(text, text) TO authenticated;
