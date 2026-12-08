SET local check_function_bodies = off;

DROP POLICY "job_offers_insert_authorized" ON "public"."job_offers";

ALTER TABLE "public"."job_offers"
  DROP CONSTRAINT "job_offers_status_check";

ALTER TABLE "public"."job_offers"
  ADD COLUMN "reviewed_by" uuid;

ALTER TABLE "public"."job_offers"
  ADD COLUMN "reviewed_at" timestamp WITH time zone;

ALTER TABLE "public"."job_offers"
  ALTER COLUMN "status" SET DEFAULT 'pending'::text;

CREATE OR REPLACE FUNCTION private.can_review_job_offers()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'mentor' AND p.is_active AND p.is_onboarded
  );
$function$;

CREATE OR REPLACE FUNCTION private.stamp_job_offer_review()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'active' THEN
    NEW.reviewed_by := (SELECT auth.uid());
    NEW.reviewed_at := now();
  END IF;
  RETURN NEW;
END;
$function$;

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'closed'::text, 'withdrawn'::text])));

CREATE INDEX idx_job_offers_pending ON public.job_offers USING btree (created_at)
  WHERE (status = 'pending'::text);

CREATE INDEX idx_job_offers_reviewed_by ON public.job_offers USING btree (reviewed_by);

CREATE TRIGGER tr_job_offers_stamp_review
  BEFORE UPDATE OF status ON public.job_offers
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp_job_offer_review();

CREATE POLICY "job_offers_delete_by_reviewer" ON "public"."job_offers"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.can_review_job_offers() AS can_review_job_offers));

CREATE POLICY "job_offers_insert_authorized" ON "public"."job_offers"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((author_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND ( SELECT private.can_publish_job_offers() AS can_publish_job_offers)));

CREATE POLICY "job_offers_read_pending_for_reviewers" ON "public"."job_offers"
  FOR SELECT
  TO "authenticated"
  USING (((status = 'pending'::text) AND ( SELECT private.can_review_job_offers() AS can_review_job_offers)));

CREATE POLICY "job_offers_review" ON "public"."job_offers"
  FOR UPDATE
  TO "authenticated"
  USING (((status = 'pending'::text) AND (author_id <> ( SELECT auth.uid() AS uid)) AND ( SELECT private.can_review_job_offers() AS can_review_job_offers)))
  WITH CHECK (((status = 'active'::text) AND (author_id <> ( SELECT auth.uid() AS uid)) AND ( SELECT private.can_review_job_offers() AS can_review_job_offers)));

REVOKE ALL ON FUNCTION "private"."can_review_job_offers"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."can_review_job_offers"() TO "authenticated";

REVOKE ALL ON FUNCTION "private"."can_review_job_offers"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."can_review_job_offers"() TO "postgres";

GRANT EXECUTE ON FUNCTION "private"."can_review_job_offers"() TO "service_role";

REVOKE ALL ON FUNCTION "private"."stamp_job_offer_review"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."stamp_job_offer_review"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "private"."stamp_job_offer_review"() TO "postgres";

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

REVOKE ALL ("status") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT UPDATE ("status") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("title") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("title") ON TABLE "public"."job_offers" TO "authenticated";

REVOKE ALL ("type") ON TABLE "public"."job_offers" FROM "authenticated";

GRANT INSERT ("type") ON TABLE "public"."job_offers" TO "authenticated";

GRANT DELETE, SELECT ON TABLE "public"."job_offers" TO "authenticated";
