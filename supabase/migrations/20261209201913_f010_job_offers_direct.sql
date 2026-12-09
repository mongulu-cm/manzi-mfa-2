SET local check_function_bodies = off;

REVOKE ALL ("status") ON TABLE "public"."job_offers" FROM "authenticated";

DROP POLICY "job_offers_delete_by_reviewer" ON "public"."job_offers";

DROP POLICY "job_offers_insert_authorized" ON "public"."job_offers";

DROP POLICY "job_offers_read_pending_for_reviewers" ON "public"."job_offers";

DROP POLICY "job_offers_review" ON "public"."job_offers";

DROP TRIGGER "tr_job_offers_stamp_review" ON "public"."job_offers";

DROP INDEX "public"."idx_job_offers_pending";

DROP INDEX "public"."idx_job_offers_reviewed_by";

ALTER TABLE "public"."job_offers"
  DROP CONSTRAINT "job_offers_reviewed_by_fkey";

ALTER TABLE "public"."job_offers"
  DROP CONSTRAINT "job_offers_status_check";

DROP FUNCTION "private"."can_review_job_offers"();

DROP FUNCTION "private"."stamp_job_offer_review"();

ALTER TABLE "public"."job_offers"
  DROP COLUMN "reviewed_at";

ALTER TABLE "public"."job_offers"
  DROP COLUMN "reviewed_by";

ALTER TABLE "public"."job_offers"
  ALTER COLUMN "status" SET DEFAULT 'active'::text;

-- Publication directe (décision du 2026-12-09) : les offres encore en attente sont publiées.
UPDATE "public"."job_offers" SET "status" = 'active' WHERE "status" = 'pending';

ALTER TABLE "public"."job_offers"
  ADD CONSTRAINT "job_offers_status_check" CHECK ((status = ANY (ARRAY['active'::text, 'closed'::text, 'withdrawn'::text])));

CREATE POLICY "job_offers_delete_own" ON "public"."job_offers"
  FOR DELETE
  TO "authenticated"
  USING ((author_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "job_offers_insert_authorized" ON "public"."job_offers"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((author_id = ( SELECT auth.uid() AS uid)) AND (status = 'active'::text) AND ( SELECT private.can_publish_job_offers() AS can_publish_job_offers)));
