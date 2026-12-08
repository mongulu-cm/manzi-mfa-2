import type { SupabaseClient } from '@supabase/supabase-js'
import type { ProfileCompletionInput, UserRole } from '../../../../layers/mongulu/app/types/profile'

export const SKILL_CATEGORIES = [
  ['langage', 'Langages'],
  ['frontend', 'Frontend'],
  ['backend', 'Backend'],
  ['mobile', 'Mobile'],
  ['donnees', 'Données'],
  ['cloud-devops', 'Cloud et DevOps'],
  ['outils', 'Outils'],
] as const

export type SkillCategory = typeof SKILL_CATEGORIES[number][0]

export interface TechSkill {
  slug: string
  label: string
  category: SkillCategory
}

/** Colonnes du profil lues par l'espace connecté ; resume_url et bio ne sont pas utiles ici. */
export const PROFILE_COLUMNS = 'id, display_name, avatar_url, created_at, role, headline, company_or_school, years_of_experience, linkedin_url, skills, linkedin_details, linkedin_skills, is_onboarded, is_active, can_publish_jobs'

export interface LinkedInDetails {
  company: string | null
  school: string | null
  experienceMonths: number | null
  experience: { title: string | null, company: string | null, start: string | null, end: string | null }[]
  education: { school: string | null, degree: string | null, field: string | null, start: string | null, end: string | null }[]
}

export interface ProfileRecord {
  id: string
  display_name: string | null
  avatar_url: string | null
  created_at: string
  role: UserRole | null
  headline: string | null
  company_or_school: string | null
  years_of_experience: number | null
  linkedin_url: string | null
  skills: string[] | null
  linkedin_details?: LinkedInDetails | null
  linkedin_skills?: string[] | null
  is_onboarded: boolean
  /** Droit de publier des offres (F-010), vrai par défaut ; absent des réponses antérieures. */
  can_publish_jobs?: boolean
  is_active?: boolean
}

export const profileMessages = {
  save: 'Votre profil n’a pas été enregistré. Vos réponses sont conservées : vérifiez votre connexion et réessayez.',
  invalid: 'Certaines réponses ont été refusées. Vérifiez-les puis réessayez.',
  alreadyCompleted: 'Votre profil est déjà enregistré.',
  notFound: 'Votre compte n’a pas de profil associé. Déconnectez-vous puis reconnectez-vous.',
  skills: 'La liste des technologies est indisponible. Vous pouvez réessayer ou continuer sans stack.',
}

export type ProfileSaveErrorCode = 'invalid' | 'already_completed' | 'not_found' | 'unavailable'

/** Erreur typée : son message ne contient jamais de valeur saisie ni de détail SQL. */
export class ProfileSaveError extends Error {
  constructor(readonly code: ProfileSaveErrorCode) {
    super(`profile_save_${code}`)
    this.name = 'ProfileSaveError'
  }
}

export function profileSaveMessage(code: ProfileSaveErrorCode): string {
  return {
    invalid: profileMessages.invalid,
    already_completed: profileMessages.alreadyCompleted,
    not_found: profileMessages.notFound,
    unavailable: profileMessages.save,
  }[code]
}

function saveErrorCode(error: { code?: string, message?: string }): ProfileSaveErrorCode {
  if (error.code === 'P0001' && error.message === 'profile_already_completed') return 'already_completed'
  if (error.code === 'P0002') return 'not_found'
  // 23514 : contrainte ou référentiel ; 22P02 / 22001 : valeur mal formée ou trop longue.
  if (error.code === '23514' || error.code === '22P02' || error.code === '22001') return 'invalid'
  return 'unavailable'
}

export async function completeProfile(client: SupabaseClient, input: ProfileCompletionInput): Promise<ProfileRecord> {
  let result
  try {
    result = await client.rpc('complete_profile', {
      p_role: input.role,
      p_display_name: input.displayName.trim(),
      p_headline: input.headline.trim(),
      p_company_or_school: input.companyOrSchool.trim(),
      p_years_of_experience: input.yearsOfExperience,
      p_linkedin_url: input.linkedinUrl.trim() || null,
      p_skills: input.skills,
    })
  }
  catch {
    throw new ProfileSaveError('unavailable')
  }
  if (result.error) throw new ProfileSaveError(saveErrorCode(result.error))
  if (!result.data) throw new ProfileSaveError('unavailable')
  return result.data as ProfileRecord
}

export type ProfileSaveResult = { ok: true, profile: ProfileRecord } | { ok: false, code: ProfileSaveErrorCode }

/** Enregistrement final sans exception : la page n'a qu'à lire le résultat. */
export async function saveProfile(client: SupabaseClient | null, input: ProfileCompletionInput): Promise<ProfileSaveResult> {
  try {
    if (!client) throw new ProfileSaveError('unavailable')
    return { ok: true, profile: await completeProfile(client, input) }
  }
  catch (error) {
    return { ok: false, code: error instanceof ProfileSaveError ? error.code : 'unavailable' }
  }
}

export async function loadTechSkills(client: SupabaseClient | null): Promise<TechSkill[]> {
  if (!client) throw new Error('tech_skills_unavailable')
  const { data, error } = await client.from('tech_skills')
    .select('slug, label, category').order('category').order('sort_order').order('label')
  if (error || !data) throw new Error('tech_skills_unavailable')
  return data as TechSkill[]
}

/** Regroupe les technologies dans l'ordre des catégories ; les catégories vides sont omises. */
export function groupSkills(skills: readonly TechSkill[]): { category: SkillCategory, label: string, skills: TechSkill[] }[] {
  return SKILL_CATEGORIES
    .map(([category, label]) => ({ category, label, skills: skills.filter(skill => skill.category === category) }))
    .filter(group => group.skills.length > 0)
}
