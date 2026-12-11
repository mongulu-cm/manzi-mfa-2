import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { clearJobOfferDraft, hasJobOfferDraft, jobOfferDraftStorage, prepareJobOfferDraft, publishJobOfferDraft, readJobOfferDraft, writeJobOfferDraft } from '../../apps/plateforme/app/utils/job-draft'
import { emptyJobOffer, type jobOfferPayload } from '../../apps/plateforme/app/utils/job-offers'

function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() { return items.size },
    clear: () => items.clear(),
    getItem: key => items.get(key) ?? null,
    key: index => [...items.keys()][index] ?? null,
    removeItem: (key) => { items.delete(key) },
    setItem: (key, value) => { items.set(key, value) },
  }
}

const stage = {
  attemptId: '8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11',
  input: { ...emptyJobOffer(), title: 'Stage DevOps' },
}

describe('brouillon d’offre en session', () => {
  it('utilise le stockage de session quand le navigateur l’autorise', () => {
    const storage = memoryStorage()
    vi.stubGlobal('sessionStorage', storage)
    try {
      expect(jobOfferDraftStorage()).toBe(storage)
      Object.defineProperty(globalThis, 'sessionStorage', {
        configurable: true,
        get() { throw new Error('stockage indisponible') },
      })
      expect(jobOfferDraftStorage()).toBeUndefined()
    }
    finally { vi.unstubAllGlobals() }
  })

  it('rétablit la saisie et l’identifiant de tentative du bon compte', () => {
    const storage = memoryStorage()
    writeJobOfferDraft(storage, 'auteur', stage)
    expect(readJobOfferDraft(storage, 'autre')).toBeNull()
    const resumed = readJobOfferDraft(storage, 'auteur')
    expect(resumed).toEqual(stage)
    expect(hasJobOfferDraft(resumed!.input)).toBe(true)
    expect(hasJobOfferDraft(emptyJobOffer())).toBe(false)
    expect(hasJobOfferDraft(undefined)).toBe(false)
  })

  it('nettoie le brouillon de la tentative aboutie et préserve une saisie plus récente', () => {
    const storage = memoryStorage()
    const replacement = { ...stage, attemptId: '2c9b6a1e-0d5f-4f3a-9b7e-3a1c2d4e5f60' }
    writeJobOfferDraft(storage, 'auteur', replacement)
    writeJobOfferDraft(storage, 'autre', stage)
    clearJobOfferDraft(storage, 'auteur', stage.attemptId)
    expect(readJobOfferDraft(storage, 'auteur')).toEqual(replacement)
    clearJobOfferDraft(storage, 'auteur', replacement.attemptId)
    expect(readJobOfferDraft(storage, 'auteur')).toBeNull()
    expect(readJobOfferDraft(storage, 'autre')).toEqual(stage)
  })

  it('génère un identifiant de publication au premier envoi dans chaque onglet', () => {
    const copied = { ...stage, input: { ...stage.input, title: 'Stage systèmes' } }
    const first = prepareJobOfferDraft(stage)
    const second = prepareJobOfferDraft(copied)
    expect(first.attemptId).not.toBe(stage.attemptId)
    expect(second.attemptId).not.toBe(first.attemptId)
  })

  it('préserve une révision rouverte même si la tentative précédente aboutit', async () => {
    const storage = memoryStorage()
    const original = prepareJobOfferDraft({
      ...stage,
      input: {
        ...stage.input,
        type: 'stage',
        company: 'Entreprise Exemple',
        location: 'Douala',
        description: 'Automatisation des déploiements et supervision.',
        applyEmail: 'stages@example.test',
      },
    })
    let complete!: () => void
    const response = new Promise<void>((resolve) => {
      complete = resolve
    })
    const client = {
      auth: { getSession: async () => ({ data: { session: { user: { id: 'auteur' }, access_token: 'session-auteur' } }, error: null }) },
      from: () => ({
        insert: (payload: ReturnType<typeof jobOfferPayload> & { id: string }) => ({
          select: () => ({
            setHeader: () => ({
              single: async () => {
                await response
                return { data: { ...payload, author_id: 'auteur' }, error: null }
              },
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient

    await expect(publishJobOfferDraft(null, storage, 'auteur', original)).resolves.toEqual({ ok: false, code: 'unavailable' })
    const inFlight = publishJobOfferDraft(client, storage, 'auteur', original)
    const reopened = readJobOfferDraft(storage, 'auteur')!
    expect(prepareJobOfferDraft(reopened)).toEqual(original)
    const withWhitespace = { ...reopened, input: { ...reopened.input, title: ` ${reopened.input.title} ` } }
    expect(prepareJobOfferDraft(withWhitespace).attemptId).toBe(original.attemptId)

    const edited = { ...reopened, input: { ...reopened.input, title: 'Stage systèmes' } }
    writeJobOfferDraft(storage, 'auteur', edited)
    complete()
    await expect(inFlight).resolves.toMatchObject({ ok: true, offer: { id: original.attemptId } })
    expect(readJobOfferDraft(storage, 'auteur')).toEqual(edited)

    const revision = prepareJobOfferDraft(edited)
    expect(revision.attemptId).toBe(original.attemptId)
    expect(revision.submitted).not.toBe(original.submitted)
  })

  it('écarte un brouillon incomplet ou illisible', () => {
    const storage = memoryStorage()
    storage.setItem('manzi:job-offer-draft:auteur', 'brouillon illisible')
    expect(readJobOfferDraft(storage, 'auteur')).toBeNull()
    storage.setItem('manzi:job-offer-draft:auteur', JSON.stringify({ ...stage, input: { title: 42 } }))
    expect(readJobOfferDraft(storage, 'auteur')).toBeNull()
    expect(readJobOfferDraft(undefined, 'auteur')).toBeNull()
  })
})
