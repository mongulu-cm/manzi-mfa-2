import type { SupabaseClient } from '@supabase/supabase-js'

// F-010 — publication d'une offre communautaire. Bornes alignées sur supabase/schemas/job_offers.sql.
export const JOB_OFFER_TYPES = [
  { value: 'emploi', label: 'Emploi', description: 'CDI, CDD ou mission' },
  { value: 'stage', label: 'Stage', description: 'Convention de stage' },
  { value: 'alternance', label: 'Alternance', description: 'Apprentissage ou professionnalisation' },
] as const

export type JobOfferType = typeof JOB_OFFER_TYPES[number]['value']
export type JobOfferStatus = 'active' | 'closed' | 'withdrawn'

export interface JobOfferInput {
  type: JobOfferType | null
  title: string
  company: string
  location: string
  description: string
  applyUrl: string
  applyEmail: string
}

export interface JobOfferRecord {
  id: string
  author_id: string
  type: JobOfferType
  title: string
  company: string
  location: string
  description: string
  apply_url: string | null
  apply_email: string | null
  status: JobOfferStatus
  created_at: string
  updated_at: string
}

export type JobOfferField = keyof JobOfferInput
export type JobOfferErrors = Partial<Record<JobOfferField, string>>

export const emptyJobOffer = (): JobOfferInput => ({
  type: null, title: '', company: '', location: '', description: '', applyUrl: '', applyEmail: '',
})

export const JOB_OFFER_LIMITS = {
  title: [3, 120],
  company: [2, 120],
  location: [2, 120],
  description: [30, 5000],
  applyUrl: [0, 500],
  applyEmail: [0, 254],
} as const satisfies Partial<Record<JobOfferField, readonly [number, number]>>

export const jobOfferMessages = {
  type: 'Choisissez le type d’offre.',
  title: 'Indiquez l’intitulé du poste (3 à 120 caractères).',
  company: 'Indiquez l’entreprise (2 à 120 caractères).',
  location: 'Indiquez le lieu (2 à 120 caractères).',
  description: 'Décrivez l’offre (30 à 5 000 caractères).',
  applyUrl: 'Saisissez un lien commençant par https://',
  applyEmail: 'Saisissez une adresse e-mail valide.',
  applyChannel: 'Indiquez un lien ou une adresse e-mail de candidature.',
} as const

// Mêmes expressions que les contraintes SQL.
const APPLY_URL_RE = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#]\S*)?$/i
const APPLY_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i
const TYPES: readonly string[] = JOB_OFFER_TYPES.map(type => type.value)

const length = (value: string) => Array.from(value.trim()).length
const within = (value: string, [min, max]: readonly [number, number]) => length(value) >= min && length(value) <= max

/** Publicateur autorisé : mêmes conditions que private.can_publish_job_offers(). */
export function canPublishJobOffers(profile: { is_onboarded: boolean, is_active?: boolean, can_publish_jobs?: boolean } | null | undefined): boolean {
  return Boolean(profile?.is_onboarded && profile.is_active && profile.can_publish_jobs)
}

/** Erreurs par champ ; les valeurs saisies ne sont jamais reprises dans les messages. */
export function validateJobOffer(input: JobOfferInput): JobOfferErrors {
  const errors: JobOfferErrors = {}
  if (input.type === null || !TYPES.includes(input.type)) errors.type = jobOfferMessages.type
  for (const field of ['title', 'company', 'location', 'description'] as const) {
    if (!within(input[field], JOB_OFFER_LIMITS[field])) errors[field] = jobOfferMessages[field]
  }
  const url = input.applyUrl.trim()
  const email = input.applyEmail.trim()
  if (url && (!within(url, JOB_OFFER_LIMITS.applyUrl) || !APPLY_URL_RE.test(url) || !URL.canParse(url))) errors.applyUrl = jobOfferMessages.applyUrl
  if (email && (!within(email, JOB_OFFER_LIMITS.applyEmail) || !APPLY_EMAIL_RE.test(email))) errors.applyEmail = jobOfferMessages.applyEmail
  // Règle croisée portée par le dernier champ : quitter le lien vide ne déclenche pas d'erreur.
  if (!url && !email) errors.applyEmail = jobOfferMessages.applyChannel
  return errors
}

export type JobOfferPublishErrorCode = 'invalid' | 'forbidden' | 'unavailable'

export const jobOfferPublishMessages: Record<JobOfferPublishErrorCode, string> = {
  invalid: 'Certaines informations ont été refusées. Vérifiez-les puis réessayez.',
  forbidden: 'Votre compte n’est pas autorisé à publier des offres. Contactez l’équipe Mongulu pour en faire la demande.',
  unavailable: 'L’offre n’a pas été publiée. Vos informations sont conservées : vérifiez votre connexion et réessayez.',
}

function publishErrorCode(error: { code?: string }): JobOfferPublishErrorCode {
  // 42501 : RLS ou droits ; 23514 / 22P02 / 22001 : contrainte, valeur mal formée ou trop longue.
  if (error.code === '42501') return 'forbidden'
  if (error.code === '23514' || error.code === '22P02' || error.code === '22001') return 'invalid'
  return 'unavailable'
}

export type JobOfferPublishResult = { ok: true, offer: JobOfferRecord } | { ok: false, code: JobOfferPublishErrorCode }

/** Publication sans exception ; l'auteur et l'état sont fixés par la base. */
export async function publishJobOffer(client: SupabaseClient | null, input: JobOfferInput): Promise<JobOfferPublishResult> {
  if (Object.keys(validateJobOffer(input)).length > 0) return { ok: false, code: 'invalid' }
  if (!client) return { ok: false, code: 'unavailable' }
  try {
    const { data, error } = await client.from('job_offers').insert({
      type: input.type,
      title: input.title.trim(),
      company: input.company.trim(),
      location: input.location.trim(),
      description: input.description.trim(),
      apply_url: input.applyUrl.trim() || null,
      apply_email: input.applyEmail.trim() || null,
    }).select().single()
    if (error) return { ok: false, code: publishErrorCode(error) }
    if (!data) return { ok: false, code: 'unavailable' }
    return { ok: true, offer: data as JobOfferRecord }
  }
  catch {
    return { ok: false, code: 'unavailable' }
  }
}
