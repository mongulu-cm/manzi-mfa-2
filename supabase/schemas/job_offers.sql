-- F-010 — Offres communautaires (emploi, stage, alternance).
-- Politique retenue : tout profil complet et actif publie (profiles.can_publish_jobs, vrai par défaut,
-- qu'un administrateur peut retirer en base). Une offre valide est active dès sa publication, sans validation
-- (décision du 2026-12-09) ; seul son auteur la supprime.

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
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Une offre doit indiquer comment candidater.
  CONSTRAINT job_offers_apply_channel CHECK (num_nonnulls(apply_url, apply_email) >= 1)
);

CREATE INDEX idx_job_offers_active ON public.job_offers (created_at DESC) WHERE status = 'active';
CREATE INDEX idx_job_offers_author ON public.job_offers (author_id);

ALTER TABLE public.job_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_offers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.job_offers TO authenticated;
-- Ni author_id, ni status, ni les dates : la base les fixe à la publication.
-- L'identifiant peut venir du client pour rendre une nouvelle tentative idempotente.
GRANT INSERT (id, type, title, company, location, description, apply_url, apply_email) ON TABLE public.job_offers TO authenticated;
-- Suppression : réservée à l'auteur par la RLS ci-dessous. Aucune modification cliente avant F-011.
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

CREATE POLICY job_offers_insert_authorized ON public.job_offers
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND status = 'active'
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

-- L'auteur supprime ses propres offres ; personne d'autre côté client.
CREATE POLICY job_offers_delete_own ON public.job_offers
  FOR DELETE TO authenticated
  USING (author_id = (SELECT auth.uid()));

CREATE TRIGGER tr_job_offers_set_updated_at
  BEFORE UPDATE ON public.job_offers
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();
