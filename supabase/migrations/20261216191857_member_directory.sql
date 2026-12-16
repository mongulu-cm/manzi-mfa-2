SET local check_function_bodies = off;

CREATE TABLE "public"."mentor_selections" (
  "mentee_id"  uuid                     NOT NULL,
  "mentor_id"  uuid                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "mentor_selections_check" CHECK ((mentee_id <> mentor_id)),
  CONSTRAINT "mentor_selections_pkey" PRIMARY KEY (mentee_id, mentor_id)
);

ALTER TABLE "public"."mentor_selections"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."mentor_selections" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION private.keep_profile_role()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF current_user = 'authenticated' AND OLD.is_onboarded
     AND (NEW.role IS DISTINCT FROM OLD.role OR NOT NEW.is_onboarded) THEN
    RAISE EXCEPTION 'profile_role_locked' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$function$;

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
  WHERE EXISTS (SELECT 1 FROM public.profiles AS viewer
    WHERE viewer.id = (SELECT auth.uid()) AND viewer.is_active AND viewer.is_onboarded)
    AND p.role = 'mentor' AND p.is_active = true AND p.is_onboarded = true;
$function$;

CREATE OR REPLACE FUNCTION public.search_members (
  p_query text DEFAULT ''::text,
  p_role  text DEFAULT NULL::text
)
  RETURNS TABLE (
    id                  uuid,
    role                text,
    display_name        text,
    avatar_url          text,
    headline            text,
    company_or_school   text,
    years_of_experience integer,
    skills              text[],
    bio                 text,
    selected            boolean
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."search_members"(text, text) FROM PUBLIC, "service_role", "anon";

CREATE OR REPLACE FUNCTION public.select_mentor (
  p_mentor_id uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

REVOKE ALL ON FUNCTION "public"."select_mentor"(uuid) FROM PUBLIC, "service_role", "anon";

ALTER TABLE "public"."mentor_selections"
  ADD CONSTRAINT "mentor_selections_mentee_id_fkey" FOREIGN KEY (mentee_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."mentor_selections"
  ADD CONSTRAINT "mentor_selections_mentor_id_fkey" FOREIGN KEY (mentor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

CREATE INDEX mentor_selections_mentor_idx ON public.mentor_selections USING btree (mentor_id);

CREATE TRIGGER tr_profiles_keep_role
  BEFORE UPDATE OF ROLE, is_onboarded ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.keep_profile_role();

REVOKE ALL ON FUNCTION "private"."keep_profile_role"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."keep_profile_role"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."keep_profile_role"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_members"(text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."search_members"(text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_members"(text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."select_mentor"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."select_mentor"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."select_mentor"(uuid) TO "postgres";

REVOKE ALL ON TABLE "public"."mentor_selections" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."mentor_selections" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."mentor_selections" TO "service_role";
