import type { SupabaseClient } from '@supabase/supabase-js'

// F-010 — publication d'une offre communautaire. Bornes alignées sur supabase/schemas/job_offers.sql.
export const JOB_OFFER_TYPES = [
  { value: 'emploi', label: 'Emploi', description: 'CDI, CDD ou mission' },
  { value: 'stage', label: 'Stage', description: 'Convention de stage' },
  { value: 'alternance', label: 'Alternance', description: 'Apprentissage ou professionnalisation' },
] as const

export type JobOfferType = typeof JOB_OFFER_TYPES[number]['value']
export type JobOfferStatus = 'pending' | 'active' | 'closed' | 'withdrawn'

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
  reviewed_by: string | null
  reviewed_at: string | null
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

const bounds = ([min, max]: readonly [number, number]) =>
  `${min.toLocaleString('fr-FR')} à ${max.toLocaleString('fr-FR')} caractères`

export const jobOfferMessages = {
  type: 'Choisissez le type d’offre.',
  title: `Indiquez le titre du poste (${bounds(JOB_OFFER_LIMITS.title)}).`,
  company: `Indiquez l’entreprise (${bounds(JOB_OFFER_LIMITS.company)}).`,
  location: `Indiquez la ville ou le pays (${bounds(JOB_OFFER_LIMITS.location)}).`,
  description: `Décrivez l’offre (${bounds(JOB_OFFER_LIMITS.description)}).`,
  controlCharacters: 'Retirez les caractères invisibles copiés avec le texte.',
  applyUrl: 'Saisissez un lien commençant par https://',
  applyEmail: 'Saisissez une adresse e-mail valide.',
  applyChannel: 'Indiquez un lien ou une adresse e-mail de candidature.',
} as const

// Mêmes expressions que les contraintes SQL.
const APPLY_URL_RE = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#]\S*)?$/i
/** Format de `apply_email`, identique à la contrainte SQL de F-010 ; partagé avec le Job Board (F-009). */
export const APPLY_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i
const TYPES: readonly string[] = JOB_OFFER_TYPES.map(type => type.value)

// Caractères de contrôle refusés en base, hormis tabulation et retours à la ligne.
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
const length = (value: string) => Array.from(value.trim()).length
const within = (value: string, [min, max]: readonly [number, number]) => length(value) >= min && length(value) <= max

/** Publicateur autorisé : mêmes conditions que private.can_publish_job_offers(). */
export function canPublishJobOffers(profile: { is_onboarded: boolean, is_active?: boolean, can_publish_jobs?: boolean } | null | undefined): boolean {
  return Boolean(profile?.is_onboarded && profile.is_active && profile.can_publish_jobs)
}

/** Modérateur : mêmes conditions que private.can_review_job_offers(). */
export function canReviewJobOffers(profile: { is_onboarded: boolean, is_active?: boolean, role?: string | null } | null | undefined): boolean {
  return Boolean(profile?.is_onboarded && profile.is_active && profile.role === 'mentor')
}

/** Erreurs par champ ; les valeurs saisies ne sont jamais reprises dans les messages. */
export function validateJobOffer(input: JobOfferInput): JobOfferErrors {
  const errors: JobOfferErrors = {}
  if (input.type === null || !TYPES.includes(input.type)) errors.type = jobOfferMessages.type
  for (const field of ['title', 'company', 'location', 'description'] as const) {
    if (!within(input[field], JOB_OFFER_LIMITS[field])) errors[field] = jobOfferMessages[field]
    else if (CONTROL_RE.test(input[field])) errors[field] = jobOfferMessages.controlCharacters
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

export interface JobOfferAttempt {
  /** Identifiant généré par le client, réutilisé à chaque tentative de la même offre. */
  id: string
  /** Utilisateur connecté : seule une offre de cet auteur vaut tentative réussie. */
  authorId: string
}

async function findOwnOffer(client: SupabaseClient, { id, authorId }: JobOfferAttempt): Promise<JobOfferPublishResult> {
  const { data, error } = await client.from('job_offers').select().eq('id', id).eq('author_id', authorId).maybeSingle()
  return !error && data ? { ok: true, offer: data as JobOfferRecord } : { ok: false, code: 'unavailable' }
}

/**
 * Publication sans exception ; l'auteur et l'état sont fixés par la base.
 * L'identifiant vient du client : réessayer après une réponse perdue ne crée pas de doublon.
 */
export async function publishJobOffer(client: SupabaseClient | null, input: JobOfferInput, attempt: JobOfferAttempt): Promise<JobOfferPublishResult> {
  if (Object.keys(validateJobOffer(input)).length > 0) return { ok: false, code: 'invalid' }
  if (!client) return { ok: false, code: 'unavailable' }
  try {
    const { data, error } = await client.from('job_offers').insert({
      id: attempt.id,
      type: input.type,
      title: input.title.trim(),
      company: input.company.trim(),
      location: input.location.trim(),
      description: input.description.trim(),
      apply_url: input.applyUrl.trim() || null,
      apply_email: input.applyEmail.trim() || null,
    }).select().single()
    // 23505 : l'offre de cet identifiant existe déjà, publiée par une tentative précédente.
    if (error?.code === '23505') return await findOwnOffer(client, attempt)
    if (error) return { ok: false, code: publishErrorCode(error) }
    if (!data) return { ok: false, code: 'unavailable' }
    return { ok: true, offer: data as JobOfferRecord }
  }
  catch {
    return { ok: false, code: 'unavailable' }
  }
}

// Validation par un mentor : une offre « pending » n'apparaît sur le Job Board qu'une fois « active ».
export type JobOfferReviewAction = 'approve' | 'delete'
export type JobOfferReviewErrorCode = 'forbidden' | 'unavailable'
export type JobOfferReviewResult = { ok: true } | { ok: false, code: JobOfferReviewErrorCode }

export const jobOfferReviewMessages: Record<JobOfferReviewErrorCode, string> = {
  forbidden: 'Cette offre ne peut plus être traitée : elle a peut-être déjà été validée ou supprimée par un autre mentor.',
  unavailable: 'L’action n’a pas abouti. Vérifiez votre connexion et réessayez.',
}

/** File d'attente du mentor, plus anciennes d'abord ; null si la lecture échoue. */
export async function listPendingJobOffers(client: SupabaseClient | null): Promise<JobOfferRecord[] | null> {
  if (!client) return null
  try {
    const { data, error } = await client.from('job_offers').select().eq('status', 'pending').order('created_at', { ascending: true })
    return error || !data ? null : data as JobOfferRecord[]
  }
  catch {
    return null
  }
}

/**
 * Valide ou supprime une offre ; la RLS seule décide.
 * Aucune ligne touchée : offre déjà traitée, propre offre du mentor ou droit retiré.
 */
export async function reviewJobOffer(client: SupabaseClient | null, id: string, action: JobOfferReviewAction): Promise<JobOfferReviewResult> {
  if (!client) return { ok: false, code: 'unavailable' }
  try {
    const table = client.from('job_offers')
    const query = action === 'approve'
      ? table.update({ status: 'active' }).eq('id', id).eq('status', 'pending')
      : table.delete().eq('id', id)
    const { data, error } = await query.select('id')
    if (error) return { ok: false, code: error.code === '42501' ? 'forbidden' : 'unavailable' }
    return data?.length ? { ok: true } : { ok: false, code: 'forbidden' }
  }
  catch {
    return { ok: false, code: 'unavailable' }
  }
}
