SET local check_function_bodies = off;

CREATE TABLE "public"."job_offers" (
  "id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "type"        text                     NOT NULL,
  "title"       text                     NOT NULL,
  "company"     text                     NOT NULL,
  "location"    text                     NOT NULL,
  "description" text                     NOT NULL,
  "apply_url"   text,
  "apply_email" text,
  "status"      text                     NOT NULL DEFAULT 'active'::text,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "job_offers_apply_channel" CHECK ((num_nonnulls(apply_url, apply_email) >= 1)),
  CONSTRAINT "job_offers_apply_email_check"
    CHECK (((apply_email IS NULL) OR ((char_length(apply_email) <= 254) AND (apply_email ~* '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$'::text)))),
  CONSTRAINT "job_offers_apply_url_check"
    CHECK (((apply_url IS NULL) OR ((char_length(apply_url) <= 500) AND (apply_url ~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'::text)))),
  CONSTRAINT "job_offers_pkey" PRIMARY KEY (id),
  CONSTRAINT "job_offers_status_check" CHECK ((status = ANY (ARRAY['active'::text, 'closed'::text, 'withdrawn'::text]))),
  CONSTRAINT "job_offers_type_check" CHECK ((type = ANY (ARRAY['emploi'::text, 'stage'::text, 'alternance'::text]))),
  "author_id"   uuid                     NOT NULL DEFAULT auth.uid()
);

ALTER TABLE "public"."job_offers"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."job_offers" FROM "anon";

ALTER TABLE "public"."profiles"
  ADD COLUMN "can_publish_jobs" boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION private.can_publish_job_offers()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid()) AND p.can_publish_jobs AND p.is_active AND p.is_onboarded
  );
$function$;

CREATE OR REPLACE FUNCTION private.valid_job_text (
  value      text,
  min_length integer,
  max_length integer
)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
RETURN ((VALUE IS NOT NULL) AND (VALUE = btrim(VALUE, ' 	
'::text)) AND ((char_length(VALUE) >= min_length) AND (char_length(VALUE) <= max_length)) AND (VALUE !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]'::text));

CREATE INDEX idx_job_offers_active ON public.job_offers USING btree (created_at DESC)
  WHERE (status = 'active'::text);

CREATE TRIGGER tr_job_offers_set_updated_at
  BEFORE UPDATE ON public.job_offers
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE POLICY "job_offers_read_active" ON "public"."job_offers"
  FOR SELECT
  TO "authenticated"
  USING ((status = 'active'::text));

REVOKE ALL ON FUNCTION "private"."can_publish_job_offers"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."can_publish_job_offers"() TO "authenticated";

REVOKE ALL ON FUNCTION "private"."can_publish_job_offers"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."can_publish_job_offers"() TO "postgres";

GRANT EXECUTE ON FUNCTION "private"."can_publish_job_offers"() TO "service_role";

REVOKE ALL ON FUNCTION "private"."valid_job_text"(text, integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."valid_job_text"(text, integer, integer) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."valid_job_text"(text, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."valid_job_text"(text, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "private"."valid_job_text"(text, integer, integer) TO "service_role";

REVOKE ALL ON TABLE "public"."job_offers" FROM "authenticated";

REVOKE ALL ("apply_email") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("apply_email") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("apply_url") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("apply_url") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("company") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("company") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("description") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("description") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("id") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("id") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("location") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("location") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("title") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("title") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("type") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("type") ON TABLE "public"."job_offers" TO "authenticated";

GRANT SELECT ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ON TABLE "public"."job_offers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."job_offers" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."job_offers" TO "service_role";

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_author_id_fkey" FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

CREATE INDEX idx_job_offers_author ON public.job_offers USING btree (author_id);

CREATE POLICY "job_offers_insert_authorized" ON "public"."job_offers"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((author_id = ( SELECT auth.uid() AS uid)) AND (status = 'active'::text) AND ( SELECT private.can_publish_job_offers() AS can_publish_job_offers)));

CREATE POLICY "job_offers_read_own" ON "public"."job_offers"
  FOR SELECT
  TO "authenticated"
  USING ((author_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_company_check" CHECK (private.valid_job_text(company, 2, 120));

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_description_check" CHECK (private.valid_job_text(description, 30, 5000));

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_location_check" CHECK (private.valid_job_text(location, 2, 120));

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_title_check" CHECK (private.valid_job_text(title, 3, 120));
