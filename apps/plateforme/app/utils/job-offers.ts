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

export const jobOfferBounds = ([min, max]: readonly [number, number]) =>
  `${min.toLocaleString('fr-FR')} à ${max.toLocaleString('fr-FR')} caractères`

export const jobOfferMessages = {
  type: 'Choisissez le type d’offre.',
  title: `Indiquez le titre du poste (${jobOfferBounds(JOB_OFFER_LIMITS.title)}).`,
  company: `Indiquez l’entreprise (${jobOfferBounds(JOB_OFFER_LIMITS.company)}).`,
  location: `Indiquez la ville ou le pays (${jobOfferBounds(JOB_OFFER_LIMITS.location)}).`,
  description: `Décrivez l’offre (${jobOfferBounds(JOB_OFFER_LIMITS.description)}).`,
  controlCharacters: 'Retirez les caractères invisibles copiés avec le texte.',
  applyUrl: 'Saisissez un lien commençant par https://',
  applyEmail: 'Saisissez une adresse e-mail valide.',
  applyChannel: 'Indiquez un lien ou une adresse e-mail de candidature.',
} as const

// Mêmes expressions que les contraintes SQL.
const APPLY_URL_RE = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#]\S*)?$/i
/** Format de `apply_email`, identique à la contrainte SQL de F-010 ; partagé avec le Job Board (F-009). */
export const APPLY_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i

// Caractères de contrôle refusés en base, hormis tabulation et retours à la ligne.
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

export const jobOfferTextLength = (value: string) => Array.from(value.trim()).length

function within(value: string, [min, max]: readonly [number, number]) {
  const length = jobOfferTextLength(value)
  return length >= min && length <= max
}

export function isJobOfferType(value: unknown): value is JobOfferType {
  return JOB_OFFER_TYPES.some(type => type.value === value)
}

export function isJobOfferId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

/** Publicateur autorisé : mêmes conditions que private.can_publish_job_offers(). */
export function canPublishJobOffers(profile: { is_onboarded: boolean, is_active?: boolean, can_publish_jobs?: boolean } | null | undefined): boolean {
  return Boolean(profile?.is_onboarded && profile.is_active && profile.can_publish_jobs)
}

/** Erreurs par champ ; les valeurs saisies ne sont jamais reprises dans les messages. */
export function validateJobOffer(input: JobOfferInput): JobOfferErrors {
  const errors: JobOfferErrors = {}
  if (!isJobOfferType(input.type)) errors.type = jobOfferMessages.type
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

export type JobOfferPublishErrorCode = 'invalid' | 'forbidden' | 'unavailable' | 'already_published'

export const jobOfferPublishMessages: Record<JobOfferPublishErrorCode, string> = {
  invalid: 'Certaines informations ont été refusées. Vérifiez-les puis réessayez.',
  forbidden: 'Votre compte n’est pas autorisé à publier des offres.',
  unavailable: 'La publication n’a pas pu être confirmée. Votre saisie est conservée. Vérifiez votre connexion puis réessayez.',
  already_published: 'Une version précédente est déjà publiée. Votre brouillon est conservé. Retrouvez l’offre dans Mes offres.',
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

/** La tentative de publication correspond aux valeurs enregistrées en base. */
export function jobOfferPayload(input: JobOfferInput) {
  return {
    type: input.type,
    title: input.title.trim(),
    company: input.company.trim(),
    location: input.location.trim(),
    description: input.description.trim(),
    apply_url: input.applyUrl.trim() || null,
    apply_email: input.applyEmail.trim() || null,
  }
}

type JobOfferPayload = ReturnType<typeof jobOfferPayload>

async function authorizationForAuthor(client: SupabaseClient, authorId: string): Promise<string | null> {
  const { data: { session }, error } = await client.auth.getSession()
  if (error || session?.user.id !== authorId || !session.access_token) return null
  return `Bearer ${session.access_token}`
}

function acceptedOffer(offer: JobOfferRecord | null, attempt: JobOfferAttempt, payload: JobOfferPayload): JobOfferPublishResult {
  if (offer?.id !== attempt.id || offer.author_id !== attempt.authorId) return { ok: false, code: 'unavailable' }
  // Le même identifiant peut avoir abouti avant la reprise d’un brouillon dont la saisie a changé.
  const sameVersion = Object.entries(payload).every(([field, value]) => offer[field as keyof JobOfferPayload] === value)
  return sameVersion ? { ok: true, offer } : { ok: false, code: 'already_published' }
}

async function findOwnOffer(client: SupabaseClient, attempt: JobOfferAttempt, authorization: string, payload: JobOfferPayload): Promise<JobOfferPublishResult> {
  const { data, error } = await client.from('job_offers').select().eq('id', attempt.id).eq('author_id', attempt.authorId)
    .setHeader('Authorization', authorization).maybeSingle()
  return error ? { ok: false, code: 'unavailable' } : acceptedOffer(data as JobOfferRecord | null, attempt, payload)
}

/**
 * Publication sans exception ; l'auteur et l'état sont fixés par la base.
 * L'identifiant vient du client : réessayer après une réponse perdue ne crée pas de doublon.
 */
export async function publishJobOffer(client: SupabaseClient | null, input: JobOfferInput, attempt: JobOfferAttempt): Promise<JobOfferPublishResult> {
  if (Object.keys(validateJobOffer(input)).length > 0) return { ok: false, code: 'invalid' }
  if (!client) return { ok: false, code: 'unavailable' }
  try {
    const payload = jobOfferPayload(input)
    const authorization = await authorizationForAuthor(client, attempt.authorId)
    if (!authorization) return { ok: false, code: 'unavailable' }
    // L’en-tête lie l’insertion et sa vérification au compte qui a lancé cette tentative.
    const { data, error } = await client.from('job_offers').insert({
      id: attempt.id,
      ...payload,
    }).select().setHeader('Authorization', authorization).single()
    // 23505 : l'offre de cet identifiant existe déjà, publiée par une tentative précédente.
    if (error?.code === '23505') return await findOwnOffer(client, attempt, authorization, payload)
    if (error) return { ok: false, code: publishErrorCode(error) }
    return acceptedOffer(data as JobOfferRecord | null, attempt, payload)
  }
  catch {
    return { ok: false, code: 'unavailable' }
  }
}

// Suppression : la RLS (job_offers_delete_own) la réserve à l'auteur de l'offre.
export type JobOfferDeleteErrorCode = 'forbidden' | 'unavailable'
export type JobOfferDeleteResult = { ok: true } | { ok: false, code: JobOfferDeleteErrorCode }

export const jobOfferDeleteMessages: Record<JobOfferDeleteErrorCode, string> = {
  forbidden: 'Cette offre ne peut pas être supprimée : seul son auteur peut le faire, ou elle a déjà été supprimée.',
  unavailable: 'L’offre n’a pas été supprimée. Vérifiez votre connexion et réessayez.',
}

/** Supprime une offre de l'utilisateur connecté ; aucune ligne touchée : offre d'un autre ou déjà supprimée. */
export async function deleteOwnJobOffer(client: SupabaseClient | null, id: string): Promise<JobOfferDeleteResult> {
  if (!client) return { ok: false, code: 'unavailable' }
  try {
    const { data, error } = await client.from('job_offers').delete().eq('id', id).select('id')
    if (error) return { ok: false, code: error.code === '42501' ? 'forbidden' : 'unavailable' }
    return data?.length ? { ok: true } : { ok: false, code: 'forbidden' }
  }
  catch {
    return { ok: false, code: 'unavailable' }
  }
}
