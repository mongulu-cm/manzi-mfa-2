SET local check_function_bodies = off;

ALTER TABLE "public"."tech_skills"
  DROP CONSTRAINT "tech_skills_label_check";

CREATE OR REPLACE FUNCTION private.create_profile()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.valid_skill_labels (
  value      text[],
  max_items  integer,
  max_length integer
)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
  SELECT value IS NULL OR (
    cardinality(value) <= max_items
    AND (cardinality(value) = 0 OR array_ndims(value) = 1)
    AND NOT EXISTS (
      SELECT 1 FROM unnest(value) AS skill
      WHERE skill IS NULL OR btrim(skill, E' \t\n\r\v\f') = '' OR char_length(skill) > max_length
    )
  );
$function$;

CREATE OR REPLACE FUNCTION private.valid_profile_skills (
  value text[]
)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
RETURN private.valid_skill_labels(VALUE, 30, 50);

ALTER TABLE "public"."tech_skills"
  ADD CONSTRAINT "tech_skills_label_check" CHECK (((label ~ '[^[:space:]]'::text) AND (char_length(btrim(label)) <= 50)));

REVOKE ALL ON FUNCTION "private"."valid_skill_labels"(text[], integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."valid_skill_labels"(text[], integer, integer) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."valid_skill_labels"(text[], integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."valid_skill_labels"(text[], integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "private"."valid_skill_labels"(text[], integer, integer) TO "service_role";

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_linkedin_skills_check" CHECK (private.valid_skill_labels(linkedin_skills, 200, 120));
