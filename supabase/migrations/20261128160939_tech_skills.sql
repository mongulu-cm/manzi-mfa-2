SET local check_function_bodies = off;

CREATE TABLE "public"."tech_skills" (
  "slug"       text    NOT NULL,
  "label"      text    NOT NULL,
  "category"   text    NOT NULL,
  "sort_order" integer NOT NULL DEFAULT 0,
  "is_active"  boolean NOT NULL DEFAULT true,
  CONSTRAINT "tech_skills_category_check"
    CHECK ((category = ANY (ARRAY['langage'::text, 'frontend'::text, 'backend'::text, 'mobile'::text, 'donnees'::text, 'cloud-devops'::text, 'outils'::text]))),
  CONSTRAINT "tech_skills_label_check" CHECK (((char_length(btrim(label)) >= 1) AND (char_length(btrim(label)) <= 50))),
  CONSTRAINT "tech_skills_pkey" PRIMARY KEY (slug),
  CONSTRAINT "tech_skills_slug_check" CHECK ((slug ~ '^[a-z0-9][a-z0-9.+#-]{0,49}$'::text))
);

ALTER TABLE "public"."tech_skills"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."tech_skills" FROM "anon";

CREATE OR REPLACE FUNCTION private.assert_skills_in_catalog()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF EXISTS (
    SELECT 1 FROM unnest(coalesce(NEW.skills, '{}'::text[])) AS skill
    WHERE (TG_OP = 'INSERT' OR NOT skill = ANY (coalesce(OLD.skills, '{}'::text[])))
      AND NOT EXISTS (
        SELECT 1 FROM public.tech_skills AS t WHERE t.slug = skill AND t.is_active
      )
  ) THEN
    RAISE EXCEPTION 'unknown_skill' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER tr_profiles_skills_in_catalog
  BEFORE INSERT OR UPDATE OF skills ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.assert_skills_in_catalog();

CREATE POLICY "tech_skills_read_active" ON "public"."tech_skills"
  FOR SELECT
  TO "authenticated"
  USING (is_active);

REVOKE ALL ON FUNCTION "private"."assert_skills_in_catalog"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."assert_skills_in_catalog"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."assert_skills_in_catalog"() TO "postgres";

REVOKE ALL ON TABLE "public"."tech_skills" FROM "authenticated";

GRANT SELECT ON TABLE "public"."tech_skills" TO "authenticated";

REVOKE ALL ON TABLE "public"."tech_skills" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tech_skills" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tech_skills" TO "service_role";
