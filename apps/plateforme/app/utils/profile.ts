import type { SupabaseClient } from '@supabase/supabase-js'
import { computed, ref, shallowRef, watch, type DeepReadonly } from 'vue'
import { validateProfileCompletion, type ProfileCompletionField, type ProfileCompletionInput, type UserRole } from '../../../../layers/mongulu/app/types/profile'
import type { LinkedInDetails } from '../../shared/types/linkedin-review'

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

function isProfileConstraintError(code?: string): boolean {
  // 23514 : contrainte ou référentiel ; 22P02 / 22001 : valeur mal formée ou trop longue.
  return code === '23514' || code === '22P02' || code === '22001'
}

function saveErrorCode(error: { code?: string, message?: string }): ProfileSaveErrorCode {
  if (error.code === 'P0001' && error.message === 'profile_already_completed') return 'already_completed'
  if (error.code === 'P0002') return 'not_found'
  return isProfileConstraintError(error.code) ? 'invalid' : 'unavailable'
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

export interface ProfileEditDraft {
  displayName: string
  headline: string
  companyOrSchool: string
  yearsOfExperience: string
  linkedinUrl: string
  skills: string[]
}

type ProfileEditPayload = Partial<Pick<ProfileRecord,
  'display_name' | 'headline' | 'company_or_school' | 'years_of_experience' | 'linkedin_url' | 'skills'>>

export function profileEditDraft(profile: DeepReadonly<ProfileRecord>): ProfileEditDraft {
  return {
    displayName: profile.display_name ?? '',
    headline: profile.headline ?? '',
    companyOrSchool: profile.company_or_school ?? '',
    yearsOfExperience: profile.years_of_experience?.toString() ?? '',
    linkedinUrl: profile.linkedin_url ?? '',
    skills: [...(profile.skills ?? [])],
  }
}

export function isLinkedInProfile(profile: DeepReadonly<ProfileRecord>): boolean {
  return profile.linkedin_details != null || profile.linkedin_skills != null
}

export function profileNeedsTechCatalog(profile: DeepReadonly<ProfileRecord> | null): boolean {
  if (!profile) return false
  if (!isLinkedInProfile(profile)) return true
  return profile.linkedin_skills == null && Boolean(profile.skills?.length)
}

function changedCatalogSkills(profile: DeepReadonly<ProfileRecord>, selected: string[], catalog?: ReadonlySet<string>): string[] | undefined {
  if (!catalog || isLinkedInProfile(profile)) return

  const previous = new Set(profile.skills ?? [])
  // Le catalogue ne contient que les slugs actifs. Les autres restent associés au profil.
  const retired = [...previous].filter(slug => !catalog.has(slug))
  const next = new Set([...selected, ...retired])
  if (next.size !== previous.size || [...next].some(slug => !previous.has(slug))) return [...next]
}

const profileTextColumns = {
  displayName: 'display_name',
  headline: 'headline',
  companyOrSchool: 'company_or_school',
  linkedinUrl: 'linkedin_url',
} as const

type ProfileTextField = keyof typeof profileTextColumns
const optionalLinkedInFields: readonly ProfileTextField[] = ['headline', 'companyOrSchool']
const profileEditFields: readonly ProfileCompletionField[] = ['displayName', 'headline', 'companyOrSchool', 'yearsOfExperience', 'linkedinUrl', 'skills']

function changedProfileText(profile: DeepReadonly<ProfileRecord>, values: Record<ProfileTextField, string>) {
  const payload: ProfileEditPayload = {}
  const fields: ProfileCompletionField[] = []
  // Valider les modifications sans imposer les règles actuelles à une valeur historique intacte.
  for (const field of Object.keys(profileTextColumns) as ProfileTextField[]) {
    const column = profileTextColumns[field]
    const value = values[field]
    if (value === (profile[column]?.trim() ?? '')) continue
    payload[column] = value || null
    if (value || profile.linkedin_details == null || !optionalLinkedInFields.includes(field)) fields.push(field)
  }
  return { payload, fields }
}

function parseExperienceYears(input: string): number | null {
  const years = input.trim()
  if (!years) return null
  return /^\d+$/.test(years) ? Number(years) : Number.NaN
}

export function prepareProfileEdit(profile: DeepReadonly<ProfileRecord>, draft: ProfileEditDraft, catalog?: ReadonlySet<string>) {
  const text = {
    displayName: draft.displayName.trim(),
    headline: draft.headline.trim(),
    companyOrSchool: draft.companyOrSchool.trim(),
    linkedinUrl: draft.linkedinUrl.trim(),
  }
  const { payload, fields } = changedProfileText(profile, text)
  const yearsOfExperience = parseExperienceYears(draft.yearsOfExperience)
  if (yearsOfExperience !== (profile.years_of_experience ?? null)) {
    payload.years_of_experience = yearsOfExperience
    if (profile.linkedin_details == null || yearsOfExperience !== null) fields.push('yearsOfExperience')
  }
  const skills = changedCatalogSkills(profile, draft.skills, catalog)
  if (skills) {
    payload.skills = skills
    fields.push('skills')
  }

  const errors = validateProfileCompletion({
    role: profile.role, ...text, yearsOfExperience, skills: skills ?? [],
  }, {
    fields: profileEditFields.filter(field => fields.includes(field)),
    knownSkills: catalog && new Set([...catalog, ...(profile.skills ?? [])]),
  })
  return { payload, errors }
}

export const profileEditMessages = {
  invalid: 'Certaines informations ont été refusées. Vérifiez les champs puis réessayez.',
  not_found: 'Votre profil est introuvable. Rechargez la page pour vérifier votre compte.',
  unavailable: 'L’enregistrement a échoué. Vos modifications sont conservées. Réessayez.',
}

type ProfileEditResult = { ok: true, profile: ProfileRecord | null } | { ok: false, code: keyof typeof profileEditMessages }

export async function saveProfileEdit(
  client: SupabaseClient | null,
  userId: string,
  profile: DeepReadonly<ProfileRecord>,
  draft: ProfileEditDraft,
  catalog?: ReadonlySet<string>,
): Promise<ProfileEditResult> {
  if (!client) return { ok: false, code: 'unavailable' }
  if (!userId || profile.id !== userId || !profile.is_onboarded) return { ok: false, code: 'not_found' }

  const { payload, errors } = prepareProfileEdit(profile, draft, catalog)
  if (Object.keys(errors).length) return { ok: false, code: 'invalid' }
  if (!Object.keys(payload).length) return { ok: true, profile: null }

  try {
    const { data, error } = await client.from('profiles').update(payload)
      .eq('id', userId).eq('is_onboarded', true).select(PROFILE_COLUMNS).maybeSingle()
    if (error) return { ok: false, code: isProfileConstraintError(error.code) ? 'invalid' : 'unavailable' }
    if (data?.id !== userId || !data.is_onboarded) return { ok: false, code: 'not_found' }
    return { ok: true, profile: data as ProfileRecord }
  }
  catch {
    return { ok: false, code: 'unavailable' }
  }
}

type ProfileEditSession = {
  state: {
    user: { id: string } | null
    profile: DeepReadonly<ProfileRecord> | null
    signingOut: boolean
  }
  setProfile: (profile: ProfileRecord) => void
}

export function createProfileEditor(client: SupabaseClient | null, session: ProfileEditSession) {
  const profile = computed(() => {
    const current = session.state.profile
    return current?.is_onboarded && current.id === session.state.user?.id ? current : null
  })
  const editing = shallowRef<{ profile: DeepReadonly<ProfileRecord> } | null>(null)
  const editingProfile = computed(() => editing.value?.profile ?? null)
  const saving = ref(false)
  const saveError = ref('')
  const notice = ref('')
  const busy = computed(() => saving.value || session.state.signingOut)
  let attached = true

  function reset() {
    editing.value = null
    saving.value = false
    saveError.value = ''
    notice.value = ''
  }

  const stopWatching = watch(() => session.state.user?.id, reset, { flush: 'sync' })

  function start() {
    if (!profile.value || busy.value) return false
    editing.value = { profile: profile.value }
    notice.value = ''
    return true
  }

  function cancel() {
    if (saving.value) return false
    reset()
    return true
  }

  function dispose() {
    attached = false
    stopWatching()
  }

  function applySavedProfile(result: ProfileEditResult, previous: DeepReadonly<ProfileRecord>) {
    if (!result.ok || !result.profile) return
    // Sur une autre page, une réponse tardive ne doit pas remplacer un profil plus récent.
    if (attached || session.state.profile === previous) session.setProfile(result.profile)
  }

  function finish(result: ProfileEditResult) {
    saving.value = false
    if (!result.ok) {
      saveError.value = profileEditMessages[result.code]
      return false
    }
    reset()
    notice.value = result.profile ? 'Votre profil a été mis à jour.' : 'Aucune modification à enregistrer.'
    return true
  }

  async function submit(draft: ProfileEditDraft, catalog?: ReadonlySet<string>) {
    const original = editing.value
    const previous = profile.value
    if (!original || !previous || busy.value) return false

    saving.value = true
    saveError.value = ''
    const result = await saveProfileEdit(client, previous.id, original.profile, draft, catalog)
    if (editing.value !== original || profile.value?.id !== previous.id) return false

    applySavedProfile(result, previous)
    return attached && finish(result)
  }

  return { profile, editingProfile, saving, saveError, notice, start, cancel, submit, dispose }
}

export function profileExperienceLabel(profile: Pick<ProfileRecord, 'years_of_experience'>): string {
  const years = profile.years_of_experience
  if (years == null) return 'Non renseignée'
  if (years === 0) return 'Moins d’un an'
  return years === 1 ? '1 an' : `${years} ans`
}

export function profileLinkedInHref(value: string | null): string | undefined {
  if (!value || !URL.canParse(value)) return
  const url = new URL(value)
  const onLinkedIn = url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com')
  if (onLinkedIn && url.protocol === 'https:' && !url.username && !url.password && !url.port) return url.href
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
