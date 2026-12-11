export type UserRole = 'mentor' | 'mentee'

export interface Profile {
  id: string
  displayName: string | null
  avatarUrl: string | null
  role: UserRole | null
  headline: string | null
  companyOrSchool: string | null
  yearsOfExperience: number | null
  linkedinUrl: string | null
  skills: string[]
  bio: string | null
  resumeUrl: string | null
  isOnboarded: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface MentorPublicProfile {
  id: string
  displayName: string
  avatarUrl: string | null
  headline: string
  companyOrSchool: string
  yearsOfExperience: number
  skills: string[]
  bio: string | null
}

export interface ProfileUpdateInput {
  role?: UserRole
  headline?: string
  companyOrSchool?: string
  yearsOfExperience?: number
  linkedinUrl?: string | null
  skills?: string[]
  bio?: string | null
  resumeUrl?: string | null
  isOnboarded?: boolean
}

const ROLES: readonly string[] = ['mentor', 'mentee']
export const MAX_PROFILE_SKILLS = 30

// Aligné sur la contrainte SQL : ^https://([a-z0-9-]+\.)*linkedin\.com(/.*)?$ (insensible à la casse)
const LINKEDIN_URL_RE = /^https:\/\/([a-z0-9-]+\.)*linkedin\.com(\/.*)?$/i

function isLinkedinUrl(value: unknown): boolean {
  return typeof value === 'string' && LINKEDIN_URL_RE.test(value)
}

/** L’import accepte une fiche individuelle publique, y compris une URL régionale. */
export function linkedinProfileUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 500 || !URL.canParse(value.trim())) return null
  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || url.username || url.password || url.port
    || !/^(?:(?:www|[a-z]{2})\.)?linkedin\.com$/.test(url.hostname)) return null
  const slug = /^\/in\/([^/]+)\/?$/.exec(url.pathname)?.[1]
  if (!slug) return null
  try {
    const decoded = decodeURIComponent(slug)
    if (!/^[\p{L}\p{N}_-]{1,150}$/u.test(decoded)) return null
    return `https://www.linkedin.com/in/${encodeURIComponent(decoded)}`
  }
  catch {
    return null
  }
}

function isStringMax(value: unknown, max: number): boolean {
  return typeof value === 'string' && Array.from(value).length <= max
}

type FieldRule = [key: string, isValid: (value: unknown) => boolean, message: string, nullable?: boolean]

const isSkills = (s: unknown): boolean =>
  Array.isArray(s) && s.length <= MAX_PROFILE_SKILLS && s.every(x => typeof x === 'string' && x.trim() !== '' && Array.from(x).length <= 50)

export const isProfileExperienceYears = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 70

const FIELD_RULES: FieldRule[] = [
  ['role', v => ROLES.includes(v as string), 'role must be "mentor" or "mentee"'],
  ['yearsOfExperience', isProfileExperienceYears, 'yearsOfExperience must be an integer between 0 and 70'],
  ['linkedinUrl', isLinkedinUrl, 'linkedinUrl must be an https URL on linkedin.com', true],
  ['headline', v => isStringMax(v, 120), 'headline must be a string of at most 120 characters'],
  ['companyOrSchool', v => isStringMax(v, 120), 'companyOrSchool must be a string of at most 120 characters'],
  ['bio', v => isStringMax(v, 1000), 'bio must be a string of at most 1000 characters', true],
  ['resumeUrl', v => isStringMax(v, 500), 'resumeUrl must be a string of at most 500 characters or null', true],
  ['skills', isSkills, `skills must be an array of at most ${MAX_PROFILE_SKILLS} non-empty strings of at most 50 characters`],
  ['isOnboarded', v => typeof v === 'boolean', 'isOnboarded must be a boolean'],
]

export function validateProfileUpdateInput(input: unknown): { valid: boolean, errors: string[] } {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { valid: false, errors: ['input must be an object'] }
  }
  const data = input as Record<string, unknown>
  const errors = FIELD_RULES
    .filter(([key, isValid, , nullable]) => data[key] !== undefined && !(nullable && data[key] === null) && !isValid(data[key]))
    .map(([, , message]) => message)
  return { valid: errors.length === 0, errors }
}

// F-003 — création du profil : mêmes bornes que les contraintes SQL de public.profiles.
export interface ProfileCompletionInput {
  role: UserRole | null
  displayName: string
  headline: string
  companyOrSchool: string
  yearsOfExperience: number | null
  linkedinUrl: string
  skills: string[]
}

export type ProfileCompletionField = keyof ProfileCompletionInput
export type ProfileCompletionErrors = Partial<Record<ProfileCompletionField, string>>

export const profileCompletionMessages: Record<ProfileCompletionField, string> = {
  role: 'Choisissez votre rôle.',
  displayName: 'Indiquez votre nom (2 à 80 caractères).',
  headline: 'Indiquez votre métier (2 à 120 caractères).',
  companyOrSchool: 'Indiquez votre entreprise ou votre école (2 à 120 caractères).',
  yearsOfExperience: 'Indiquez un nombre d’années entre 0 et 70.',
  linkedinUrl: 'Saisissez une adresse LinkedIn commençant par https://',
  skills: 'Cette technologie ne fait pas partie de la liste.',
}

const hasLength = (value: string, min: number, max: number): boolean => {
  const length = Array.from(value.trim()).length
  return length >= min && length <= max
}

const COMPLETION_RULES: Record<ProfileCompletionField, (input: ProfileCompletionInput, knownSkills?: ReadonlySet<string>) => boolean> = {
  role: ({ role }) => role !== null && ROLES.includes(role),
  displayName: ({ displayName }) => hasLength(displayName, 2, 80),
  headline: ({ headline }) => hasLength(headline, 2, 120),
  companyOrSchool: ({ companyOrSchool }) => hasLength(companyOrSchool, 2, 120),
  yearsOfExperience: ({ yearsOfExperience }) => isProfileExperienceYears(yearsOfExperience),
  linkedinUrl: ({ linkedinUrl }) => linkedinUrl.trim() === '' || isLinkedinUrl(linkedinUrl.trim()),
  skills: ({ skills }, knownSkills) => skills.length <= MAX_PROFILE_SKILLS && (!knownSkills || skills.every(slug => knownSkills.has(slug))),
}

/**
 * Erreurs par champ, pour l'ensemble du profil ou pour les champs d'une étape.
 * Sans référentiel chargé, la base reste seule juge des technologies.
 */
export function validateProfileCompletion(
  input: ProfileCompletionInput,
  options: { fields?: readonly ProfileCompletionField[], knownSkills?: ReadonlySet<string> } = {},
): ProfileCompletionErrors {
  const fields = options.fields ?? (Object.keys(COMPLETION_RULES) as ProfileCompletionField[])
  const errors: ProfileCompletionErrors = {}
  for (const field of fields) {
    if (field === 'skills' && input.skills.length > MAX_PROFILE_SKILLS) errors.skills = `Sélectionnez au maximum ${MAX_PROFILE_SKILLS} technologies.`
    else if (!COMPLETION_RULES[field](input, options.knownSkills)) errors[field] = profileCompletionMessages[field]
  }
  return errors
}
