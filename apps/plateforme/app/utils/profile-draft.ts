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
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

// Un contrôle par champ : le brouillon relu peut avoir été modifié hors de l'application.
const DRAFT_FIELDS: Record<keyof ProfileCompletionInput, (value: unknown) => boolean> = {
  role: value => [null, 'mentor', 'mentee'].includes(value as string | null),
  displayName: isString,
  headline: isString,
  companyOrSchool: isString,
  yearsOfExperience: value => value === null || typeof value === 'number',
  linkedinUrl: isString,
  skills: value => Array.isArray(value) && value.every(isString),
}

function parseDraft(value: unknown): ProfileDraft | null {
  const input = isObject(value) ? value.input : undefined
  if (!isObject(input)) return null
  const entries = Object.entries(DRAFT_FIELDS).map(([field, isValid]) => [field, input[field], isValid(input[field])] as const)
  if (!entries.every(([, , valid]) => valid)) return null
  // Seuls les champs connus sont repris : une clé ajoutée au stockage est ignorée.
  return {
    step: parseStep((value as Record<string, unknown>).step),
    input: Object.fromEntries(entries.map(([field, fieldValue]) => [field, fieldValue])) as unknown as ProfileCompletionInput,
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

/** Connexion et retour OAuth restent hors du parcours de création du profil. */
export function skipsOnboarding(path: string): boolean {
  return path === '/login' || path.startsWith('/auth/')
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
