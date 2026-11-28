import type { ProfileCompletionField, ProfileCompletionInput } from '../../../../layers/mongulu/app/types/profile'

export const ONBOARDING_STEPS = [
  { id: 'role', title: 'Votre rôle', fields: ['role'] },
  { id: 'identite', title: 'Identité', fields: ['displayName'] },
  { id: 'parcours', title: 'Parcours', fields: ['headline', 'yearsOfExperience', 'companyOrSchool', 'linkedinUrl'] },
  { id: 'expertise', title: 'Expertise', fields: ['skills'] },
] as const satisfies readonly { id: string, title: string, fields: readonly ProfileCompletionField[] }[]

export type OnboardingStep = typeof ONBOARDING_STEPS[number]['id']

export interface ProfileDraft {
  step: OnboardingStep
  input: ProfileCompletionInput
}

const DRAFT_PREFIX = 'manzi:profile-draft:'

export function parseStep(value: unknown): OnboardingStep {
  return ONBOARDING_STEPS.find(step => step.id === value)?.id ?? 'role'
}

export function stepIndex(step: OnboardingStep): number {
  return ONBOARDING_STEPS.findIndex(candidate => candidate.id === step)
}

export function emptyDraft(prefill: { displayName?: string | null } = {}): ProfileDraft {
  return {
    step: 'role',
    input: {
      role: null,
      displayName: prefill.displayName?.trim() ?? '',
      headline: '',
      companyOrSchool: '',
      yearsOfExperience: null,
      linkedinUrl: '',
      skills: [],
    },
  }
}

const isString = (value: unknown): value is string => typeof value === 'string'

// Le brouillon relu peut avoir été modifié : chaque champ est revérifié avant usage.
function parseDraft(value: unknown): ProfileDraft | null {
  if (typeof value !== 'object' || value === null) return null
  const { step, input } = value as { step?: unknown, input?: Record<string, unknown> }
  if (typeof input !== 'object' || input === null) return null
  const { role, displayName, headline, companyOrSchool, yearsOfExperience, linkedinUrl, skills } = input
  if (![null, 'mentor', 'mentee'].includes(role as string | null)) return null
  if (![displayName, headline, companyOrSchool, linkedinUrl].every(isString)) return null
  if (yearsOfExperience !== null && typeof yearsOfExperience !== 'number') return null
  if (!Array.isArray(skills) || !skills.every(isString)) return null
  return {
    step: parseStep(step),
    input: {
      role: role as ProfileCompletionInput['role'],
      displayName: displayName as string,
      headline: headline as string,
      companyOrSchool: companyOrSchool as string,
      yearsOfExperience,
      linkedinUrl: linkedinUrl as string,
      skills: skills as string[],
    },
  }
}

// sessionStorage peut être indisponible (navigation privée, stockage bloqué) :
// le parcours fonctionne alors sans reprise après rechargement.
export function readDraft(storage: Storage | undefined, userId: string): ProfileDraft | null {
  try {
    const raw = storage?.getItem(DRAFT_PREFIX + userId)
    return raw ? parseDraft(JSON.parse(raw)) : null
  }
  catch { return null }
}

export function writeDraft(storage: Storage | undefined, userId: string, draft: ProfileDraft): void {
  try {
    storage?.setItem(DRAFT_PREFIX + userId, JSON.stringify(draft))
  }
  catch { /* Brouillon conservé en mémoire seulement. */ }
}

export function clearProfileDrafts(storage: Storage | undefined): void {
  try {
    if (!storage) return
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    for (const key of keys) {
      if (key?.startsWith(DRAFT_PREFIX)) storage.removeItem(key)
    }
  }
  catch { /* Rien à nettoyer si le stockage est inaccessible. */ }
}

/**
 * Redirection imposée par l'état du profil. Sans profil chargé (erreur), la page
 * affiche l'erreur et propose de réessayer : aucune redirection.
 */
export function onboardingRedirect(path: string, profile: { is_onboarded: boolean } | null): string | undefined {
  if (!profile) return
  if (!profile.is_onboarded && path !== '/onboarding') return '/onboarding'
  if (profile.is_onboarded && path === '/onboarding') return '/'
}
