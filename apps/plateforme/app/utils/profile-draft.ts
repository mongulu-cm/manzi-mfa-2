import { validateProfileCompletion, type ProfileCompletionField, type ProfileCompletionInput } from '../../../../layers/mongulu/app/types/profile'
import { memberDestination, memberEntry, normalizedMemberPath } from './member-destination'

export const ONBOARDING_FIELDS = {
  role: ['role'],
  identite: ['displayName'],
  parcours: ['headline', 'yearsOfExperience', 'companyOrSchool', 'linkedinUrl'],
  expertise: ['skills'],
} as const satisfies Record<string, readonly ProfileCompletionField[]>

const CHOICE_STEPS = [
  { id: 'role', title: 'Rôle' },
  { id: 'methode', title: 'Méthode' },
] as const

const MANUAL_STEPS = [
  { id: 'identite', title: 'Identité' },
  { id: 'parcours', title: 'Parcours' },
  { id: 'expertise', title: 'Compétences' },
] as const

const LINKEDIN_STEPS = [
  { id: 'linkedin', title: 'Lien LinkedIn' },
  { id: 'relecture', title: 'Relecture' },
] as const

const ONBOARDING_STEPS = [...CHOICE_STEPS, ...MANUAL_STEPS, ...LINKEDIN_STEPS]
const STEPS_BY_METHOD = {
  manual: [...CHOICE_STEPS, ...MANUAL_STEPS],
  linkedin: [...CHOICE_STEPS, ...LINKEDIN_STEPS],
}

export type OnboardingStep = typeof ONBOARDING_STEPS[number]['id']
export type ManualStep = typeof MANUAL_STEPS[number]['id']
export type OnboardingMethod = keyof typeof STEPS_BY_METHOD

export interface ProfileDraft {
  step: OnboardingStep
  method: OnboardingMethod | null
  input: ProfileCompletionInput
}

const DRAFT_PREFIX = 'manzi:profile-draft:'

export function profileDraftStateKey(userId: string): string {
  return `profile-draft:${userId}`
}

export function profileDraftStorage(): Storage | undefined {
  try {
    return globalThis.sessionStorage
  }
  catch { return undefined }
}

export function parseStep(value: unknown): OnboardingStep {
  return ONBOARDING_STEPS.find(step => step.id === value)?.id ?? 'role'
}

export function onboardingSteps(method: OnboardingMethod | null) {
  return method ? STEPS_BY_METHOD[method] : CHOICE_STEPS
}

export function isManualStep(step: OnboardingStep): step is ManualStep {
  return MANUAL_STEPS.some(candidate => candidate.id === step)
}

function hasMissingPrerequisite(input: ProfileCompletionInput, step: OnboardingStep, hasReview: boolean): boolean {
  if (step === 'linkedin') return !hasReview
  if (step === 'role' || isManualStep(step)) {
    return Object.keys(validateProfileCompletion(input, { fields: ONBOARDING_FIELDS[step] })).length > 0
  }
  return false
}

/** Vérifie les prérequis lors d'un rechargement ou d'un retour via l'historique. */
export function reachableStep(draft: ProfileDraft, requested: unknown, hasReview: boolean): OnboardingStep {
  const requestedStep = requested === undefined ? draft.step : parseStep(requested)
  const steps = onboardingSteps(draft.method)
  const index = steps.findIndex(step => step.id === requestedStep)
  const prerequisites = steps.slice(0, index < 0 ? 1 : index)
  const blocked = prerequisites.find(step => hasMissingPrerequisite(draft.input, step.id, hasReview))
  return blocked?.id ?? steps[index]?.id ?? 'methode'
}

export function emptyDraft(prefill: { displayName?: string | null } = {}): ProfileDraft {
  return {
    step: 'role',
    method: null,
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
  yearsOfExperience: value => value === null || Number.isFinite(value),
  linkedinUrl: isString,
  skills: value => Array.isArray(value) && value.every(isString),
}

function parseDraftInput(input: unknown): ProfileCompletionInput | null {
  if (!isObject(input)) return null
  const entries = Object.entries(DRAFT_FIELDS).map(([field, isValid]) => [field, input[field], isValid(input[field])] as const)
  if (!entries.every(([, , valid]) => valid)) return null
  // Seuls les champs connus sont repris : une clé ajoutée au stockage est ignorée.
  return Object.fromEntries(entries.map(([field, fieldValue]) => [field, fieldValue])) as unknown as ProfileCompletionInput
}

function legacyMethod(manual: unknown, step: OnboardingStep): OnboardingMethod | null {
  return manual === true || step === 'parcours' || step === 'expertise' ? 'manual' : null
}

function parseMethod(value: Record<string, unknown>, step: OnboardingStep): OnboardingMethod | null {
  if (value.method === undefined) return legacyMethod(value.manual, step)
  return value.method === 'manual' || value.method === 'linkedin' ? value.method : null
}

function parseDraft(value: unknown): ProfileDraft | null {
  if (!isObject(value)) return null
  const input = parseDraftInput(value.input)
  if (!input) return null
  const step = parseStep(value.step)
  return {
    step: step === 'relecture' ? 'linkedin' : step,
    method: parseMethod(value, step),
    input,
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
    const storable = parseDraft(draft)
    if (storable) storage?.setItem(DRAFT_PREFIX + userId, JSON.stringify(storable))
  }
  catch { /* Brouillon conservé en mémoire seulement. */ }
}

export function clearProfileDraft(storage: Storage | undefined, userId: string): void {
  try {
    storage?.removeItem(DRAFT_PREFIX + userId)
  }
  catch { /* Le stockage de session est indisponible. */ }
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
  const normalized = normalizedMemberPath(path)
  return normalized === '/login' || normalized === '/auth' || normalized.startsWith('/auth/')
}

export function isOnboardingPath(path: string): boolean {
  return normalizedMemberPath(path) === '/onboarding'
}

/** Renvoie la destination finale ou l'entrée du parcours en conservant le retour valide. */
export function onboardingRedirect(
  path: string,
  profile: { is_onboarded: boolean } | null,
  options: { fullPath?: string, retour?: unknown } = {},
) {
  if (!profile) return
  if (isOnboardingPath(path)) return profile.is_onboarded ? memberDestination(options.retour) : undefined
  if (!profile.is_onboarded) return memberEntry('/onboarding', options.fullPath ?? path)
}
