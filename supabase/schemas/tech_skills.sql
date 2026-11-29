-- Référentiel des technologies proposées dans le profil (F-003).
-- profiles.skills contient des slugs de cette table ; les libellés restent ici.
CREATE TABLE public.tech_skills (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9][a-z0-9.+#-]{0,49}$'),
  label text NOT NULL CHECK (label ~ '[^[:space:]]' AND char_length(btrim(label)) <= 50),
  category text NOT NULL CHECK (category IN ('langage', 'frontend', 'backend', 'mobile', 'donnees', 'cloud-devops', 'outils')),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

ALTER TABLE public.tech_skills ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tech_skills FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.tech_skills TO authenticated;
GRANT ALL ON TABLE public.tech_skills TO service_role;

CREATE POLICY tech_skills_read_active ON public.tech_skills
  FOR SELECT TO authenticated
  USING (is_active);

-- Une contrainte CHECK ne peut pas lire une autre table : un trigger valide les slugs.
-- Seuls les slugs ajoutés sont contrôlés, pour qu'un retrait du référentiel
-- ne bloque pas la modification d'un profil qui le contenait déjà.
CREATE FUNCTION private.assert_skills_in_catalog()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION private.assert_skills_in_catalog() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER tr_profiles_skills_in_catalog
  BEFORE INSERT OR UPDATE OF skills ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.assert_skills_in_catalog();
