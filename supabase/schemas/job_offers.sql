-- F-010 — Offres communautaires (emploi, stage, alternance).
-- Politique retenue : tout profil complet et actif publie (profiles.can_publish_jobs, vrai par défaut,
-- qu'un administrateur peut retirer en base). Une offre est soumise « en attente » (pending) et n'apparaît
-- sur le Job Board qu'après validation par un mentor, qui ne valide pas ses propres offres.
-- Seul un mentor supprime une offre (refus d'une offre en attente ou retrait d'une offre publiée).

-- Le texte libre ne doit contenir ni caractère de contrôle (hormis tabulation et retours à la ligne)
-- ni espaces de bord, et respecter ses bornes.
CREATE FUNCTION private.valid_job_text(value text, min_length integer, max_length integer)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
RETURN value IS NOT NULL
  AND value = btrim(value, E' \t\n\r\v\f')
  AND char_length(value) BETWEEN min_length AND max_length
  AND value !~ E'[\\x01-\\x08\\x0b\\x0c\\x0e-\\x1f\\x7f]';
REVOKE ALL ON FUNCTION private.valid_job_text(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.valid_job_text(text, integer, integer) TO authenticated, service_role;

CREATE TABLE public.job_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- L'auteur est toujours l'utilisateur connecté : la colonne n'est pas modifiable par le client.
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('emploi', 'stage', 'alternance')),
  title text NOT NULL CHECK (private.valid_job_text(title, 3, 120)),
  company text NOT NULL CHECK (private.valid_job_text(company, 2, 120)),
  location text NOT NULL CHECK (private.valid_job_text(location, 2, 120)),
  description text NOT NULL CHECK (private.valid_job_text(description, 30, 5000)),
  apply_url text CHECK (apply_url IS NULL OR (char_length(apply_url) <= 500 AND apply_url ~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$')),
  apply_email text CHECK (apply_email IS NULL OR (char_length(apply_email) <= 254 AND apply_email ~* '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'closed', 'withdrawn')),
  -- Mentor ayant validé l'offre et date de validation, fixés par la base.
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Une offre doit indiquer comment candidater.
  CONSTRAINT job_offers_apply_channel CHECK (num_nonnulls(apply_url, apply_email) >= 1)
);

CREATE INDEX idx_job_offers_active ON public.job_offers (created_at DESC) WHERE status = 'active';
CREATE INDEX idx_job_offers_author ON public.job_offers (author_id);
CREATE INDEX idx_job_offers_pending ON public.job_offers (created_at) WHERE status = 'pending';
CREATE INDEX idx_job_offers_reviewed_by ON public.job_offers (reviewed_by);

ALTER TABLE public.job_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_offers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.job_offers TO authenticated;
-- Ni author_id, ni status, ni les dates : la base les fixe à la publication.
-- L'identifiant peut venir du client pour rendre une nouvelle tentative idempotente.
GRANT INSERT (id, type, title, company, location, description, apply_url, apply_email) ON TABLE public.job_offers TO authenticated;
-- Validation (pending → active) et suppression : réservées aux mentors par la RLS ci-dessous.
GRANT UPDATE (status) ON TABLE public.job_offers TO authenticated;
GRANT DELETE ON TABLE public.job_offers TO authenticated;
GRANT ALL ON TABLE public.job_offers TO service_role;

-- Publicateur autorisé : profil complet, actif et dont le droit de publier n’a pas été retiré.
-- SECURITY INVOKER : la RLS de profiles ne laisse lire que la ligne de l'utilisateur connecté.
CREATE FUNCTION private.can_publish_job_offers()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid()) AND p.can_publish_jobs AND p.is_active AND p.is_onboarded
  );
$$;
REVOKE ALL ON FUNCTION private.can_publish_job_offers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.can_publish_job_offers() TO authenticated, service_role;

-- Modérateur : mentor au profil complet et actif.
CREATE FUNCTION private.can_review_job_offers()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'mentor' AND p.is_active AND p.is_onboarded
  );
$$;
REVOKE ALL ON FUNCTION private.can_review_job_offers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.can_review_job_offers() TO authenticated, service_role;

CREATE POLICY job_offers_insert_authorized ON public.job_offers
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND status = 'pending'
    AND (SELECT private.can_publish_job_offers())
  );

-- Lecture du Job Board (F-009) : policy dédiée, pour pouvoir ajouter plus tard une lecture anonyme.
CREATE POLICY job_offers_read_active ON public.job_offers
  FOR SELECT TO authenticated
  USING (status = 'active');

-- L'auteur retrouve ses offres, y compris fermées ou retirées (F-011).
CREATE POLICY job_offers_read_own ON public.job_offers
  FOR SELECT TO authenticated
  USING (author_id = (SELECT auth.uid()));

-- Les mentors voient la file des offres à valider.
CREATE POLICY job_offers_read_pending_for_reviewers ON public.job_offers
  FOR SELECT TO authenticated
  USING (status = 'pending' AND (SELECT private.can_review_job_offers()));

-- Validation : un mentor passe une offre en attente d'un autre membre à « active ».
CREATE POLICY job_offers_review ON public.job_offers
  FOR UPDATE TO authenticated
  USING (status = 'pending' AND author_id <> (SELECT auth.uid()) AND (SELECT private.can_review_job_offers()))
  WITH CHECK (status = 'active' AND author_id <> (SELECT auth.uid()) AND (SELECT private.can_review_job_offers()));

-- Suppression : un mentor supprime une offre qu'il voit (en attente, active ou la sienne).
CREATE POLICY job_offers_delete_by_reviewer ON public.job_offers
  FOR DELETE TO authenticated
  USING ((SELECT private.can_review_job_offers()));

-- Trace de validation : le mentor et la date sont fixés par la base, pas par le client.
CREATE FUNCTION private.stamp_job_offer_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'active' THEN
    NEW.reviewed_by := (SELECT auth.uid());
    NEW.reviewed_at := now();
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.stamp_job_offer_review() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER tr_job_offers_stamp_review
  BEFORE UPDATE OF status ON public.job_offers
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp_job_offer_review();

CREATE TRIGGER tr_job_offers_set_updated_at
  BEFORE UPDATE ON public.job_offers
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();
