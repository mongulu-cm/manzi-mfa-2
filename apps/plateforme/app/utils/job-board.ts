import type { SupabaseClient } from '@supabase/supabase-js'
import { APPLY_EMAIL_RE, JOB_OFFER_TYPES, type JobOfferRecord, type JobOfferType } from './job-offers'

// F-009 — consultation du Job Board ; types et bornes partagés avec F-010 (job-offers.ts).

/** Colonnes lues par le Job Board ; l'auteur et l'état ne sont pas exposés à l'interface. */
export const JOB_BOARD_COLUMNS = 'id, type, title, company, location, description, apply_url, apply_email, created_at'

export type JobOffer = Pick<JobOfferRecord, 'id' | 'type' | 'title' | 'company' | 'location' | 'description' | 'apply_url' | 'apply_email' | 'created_at'>
// Le détail lit aussi l'auteur, jamais affiché : il sert seulement à proposer la suppression à l'auteur.
export const JOB_OFFER_DETAIL_COLUMNS = `${JOB_BOARD_COLUMNS}, author_id`
export type JobOfferDetail = JobOffer & Pick<JobOfferRecord, 'author_id'>

/** Seul l'auteur d'une offre peut la supprimer (décision de Franck, 2026-12-09) ; la RLS décide. */
export function isJobOfferAuthor(offer: JobOfferDetail | null, userId: string | null | undefined): boolean {
  return Boolean(offer && userId && offer.author_id === userId)
}

export interface ApplyAction {
  href: string
  external: boolean
  label: string
}

export function isJobOfferType(value: unknown): value is JobOfferType {
  return JOB_OFFER_TYPES.some(type => type.value === value)
}

export function jobOfferTypeLabel(type: JobOfferType): string {
  return JOB_OFFER_TYPES.find(entry => entry.value === type)!.label
}

/** Lit le filtre ?type= : toute valeur inconnue revient à « toutes les offres ». */
export function parseTypeFilter(value: unknown): JobOfferType | null {
  const first = Array.isArray(value) ? value[0] : value
  return isJobOfferType(first) ? first : null
}

/** Action de candidature sûre : lien HTTPS sans identifiants, sinon email ; null si aucune donnée valide. */
export function applyAction(offer: Pick<JobOffer, 'apply_url' | 'apply_email'>): ApplyAction | null {
  if (offer.apply_url) {
    try {
      const url = new URL(offer.apply_url)
      if (url.protocol === 'https:' && !url.username && !url.password) {
        return { href: url.href, external: true, label: url.hostname }
      }
    }
    catch { /* URL invalide : on tente l'email. */ }
  }
  const email = offer.apply_email?.trim()
  if (email && APPLY_EMAIL_RE.test(email)) return { href: `mailto:${email.replaceAll('%', '%25')}`, external: false, label: email }
  return null
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const DAY = 86_400_000
// Numéro du jour calendaire dans le fuseau du membre, pour que « hier » suive son minuit local.
const localDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY

/** Ancienneté de publication en minuscules : « aujourd’hui », « hier », « il y a 3 jours » ou « le 6 décembre 2026 » au-delà d’un mois. */
export function publishedAgo(value: string, now: Date = new Date()): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const days = localDay(now) - localDay(date)
  if (days <= 0) return 'aujourd’hui'
  if (days === 1) return 'hier'
  if (days <= 30) return `il y a ${days} jours`
  return `le ${dateFormat.format(date)}`
}

/** Date complète, pour l’attribut title et les technologies d’assistance. */
export function publishedDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date)
}

export const jobBoardMessages = {
  list: 'Les offres n’ont pas pu être chargées. Vérifiez votre connexion et réessayez.',
  detail: 'Cette offre n’a pas pu être chargée. Vérifiez votre connexion et réessayez.',
  notFound: 'Cette offre n’est plus disponible.',
}

/** Offres actives, les plus récentes d'abord ; la RLS de F-010 restreint aussi la lecture. */
export async function loadJobOffers(client: SupabaseClient | null, type: JobOfferType | null): Promise<JobOffer[]> {
  if (!client) throw new Error('job_offers_unavailable')
  let query = client.from('job_offers').select(JOB_BOARD_COLUMNS).eq('status', 'active')
  if (type) query = query.eq('type', type)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw new Error('job_offers_unavailable')
  return (data ?? []) as JobOffer[]
}

/** Une offre active, ou null si elle est introuvable, fermée ou retirée. */
export async function loadJobOffer(client: SupabaseClient | null, id: string): Promise<JobOfferDetail | null> {
  if (!client) throw new Error('job_offer_unavailable')
  // Un identifiant mal formé ne peut désigner aucune offre : inutile d'interroger la base.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null
  const { data, error } = await client.from('job_offers').select(JOB_OFFER_DETAIL_COLUMNS)
    .eq('id', id).eq('status', 'active').maybeSingle()
  if (error) throw new Error('job_offer_unavailable')
  return (data as JobOfferDetail | null) ?? null
}
