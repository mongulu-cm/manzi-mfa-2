import type { SupabaseClient } from '@supabase/supabase-js'
import { isJobOfferId, isJobOfferType, jobOfferPayload, publishJobOffer, type JobOfferInput } from './job-offers'

export interface JobOfferDraft {
  input: JobOfferInput
  attemptId: string
  submitted?: string
}

const draftKey = (authorId: string) => `manzi:job-offer-draft:${authorId}`

export function jobOfferDraftStorage(): Storage | undefined {
  try {
    return globalThis.sessionStorage
  }
  catch { return undefined }
}

export function hasJobOfferDraft(input: JobOfferInput | undefined): boolean {
  return Object.values(input ?? {}).some(value => Boolean(value))
}

function parseJobOfferInput(input: JobOfferInput | undefined): JobOfferInput | null {
  if (!input || typeof input !== 'object') return null
  const { type, title, company, location, description, applyUrl, applyEmail } = input
  if (type !== null && !isJobOfferType(type)) return null
  if ([title, company, location, description, applyUrl, applyEmail].some(field => typeof field !== 'string')) return null
  return { type, title, company, location, description, applyUrl, applyEmail }
}

function parseJobOfferDraft(value: unknown): JobOfferDraft | null {
  if (!value || typeof value !== 'object') return null
  const { input: rawInput, attemptId, submitted } = value as Partial<JobOfferDraft>
  const input = parseJobOfferInput(rawInput)
  if (!input || !isJobOfferId(attemptId)) return null
  return {
    input,
    attemptId,
    ...(typeof submitted === 'string' ? { submitted } : {}),
  }
}

export function readJobOfferDraft(storage: Storage | undefined, authorId: string): JobOfferDraft | null {
  try {
    const value = storage?.getItem(draftKey(authorId))
    return value ? parseJobOfferDraft(JSON.parse(value)) : null
  }
  catch { return null }
}

export function writeJobOfferDraft(storage: Storage | undefined, authorId: string, draft: JobOfferDraft) {
  try {
    const { input, attemptId, submitted } = draft
    storage?.setItem(draftKey(authorId), JSON.stringify({ input, attemptId, submitted }))
  }
  catch { /* Le formulaire reste utilisable si le stockage est indisponible. */ }
}

const serializedPayload = (input: JobOfferInput) => JSON.stringify(jobOfferPayload(input))

export function prepareJobOfferDraft(draft: JobOfferDraft) {
  const submitted = serializedPayload(draft.input)
  // Deux onglets ouverts avant le premier envoi choisissent chacun leur identifiant de publication.
  const attemptId = draft.submitted === undefined ? crypto.randomUUID() : draft.attemptId
  return { ...draft, attemptId, submitted }
}

export function clearJobOfferDraft(storage: Storage | undefined, authorId: string, attemptId: string, submitted?: string) {
  const stored = readJobOfferDraft(storage, authorId)
  if (stored?.attemptId !== attemptId) return
  // Une réponse reçue après le départ de la page ne doit pas effacer une version modifiée.
  if (submitted !== undefined && serializedPayload(stored.input) !== submitted) return
  try {
    storage?.removeItem(draftKey(authorId))
  }
  catch { /* Stockage indisponible. */ }
}

export async function publishJobOfferDraft(
  client: SupabaseClient | null,
  storage: Storage | undefined,
  authorId: string,
  draft: ReturnType<typeof prepareJobOfferDraft>,
) {
  // Un nouvel envoi des mêmes valeurs garde son identifiant après rechargement.
  writeJobOfferDraft(storage, authorId, draft)
  const { attemptId, input, submitted } = draft
  const result = await publishJobOffer(client, input, { id: attemptId, authorId })
  if (result.ok) clearJobOfferDraft(storage, authorId, attemptId, submitted)
  return result
}
