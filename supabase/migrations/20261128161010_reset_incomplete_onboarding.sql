-- Prépare la contrainte profiles_onboarded_complete (F-003) : un profil marqué
-- complet sans ses champs requis repasse en brouillon au lieu de bloquer la migration.
-- Son propriétaire sera renvoyé vers /onboarding à la prochaine connexion.
UPDATE public.profiles SET is_onboarded = false
WHERE is_onboarded AND (
  role IS NULL
  OR nullif(btrim(display_name), '') IS NULL
  OR nullif(btrim(headline), '') IS NULL
  OR nullif(btrim(company_or_school), '') IS NULL
  OR years_of_experience IS NULL
);

-- Les noms LinkedIn de plus de 80 caractères sont tronqués avant la borne de longueur.
UPDATE public.profiles SET display_name = left(display_name, 80)
WHERE char_length(display_name) > 80;
