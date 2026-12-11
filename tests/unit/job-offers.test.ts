import { describe, expect, it, vi } from 'vitest'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import {
  canPublishJobOffers,
  emptyJobOffer,
  jobOfferMessages,
  jobOfferPayload,
  publishJobOffer,
  deleteOwnJobOffer,
  validateJobOffer,
  type JobOfferInput,
} from '../../apps/plateforme/app/utils/job-offers'

const valid: JobOfferInput = {
  type: 'alternance',
  title: 'Développeur·se Vue.js',
  company: 'Mongulu',
  location: 'Douala ou à distance',
  description: 'Rejoindre une équipe produit pour construire la plateforme de mentorat.',
  applyUrl: 'https://example.com/jobs/1',
  applyEmail: '',
}

const attempt = { id: 'o1', authorId: 'u1' }
const persistedOffer = { ...jobOfferPayload(valid), id: attempt.id, author_id: attempt.authorId, status: 'active' }

function sessionFor(id: string, token: string): Session {
  return {
    access_token: token,
    refresh_token: 'test-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: { id, app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '2026-01-01T00:00:00Z' },
  }
}

function clientReturning(result: { data?: unknown, error?: { code?: string } | null } | Error) {
  const single = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve({ data: null, error: null, ...result })))
  const setHeader = vi.fn(() => ({ single }))
  const insert = vi.fn(() => ({ select: () => ({ setHeader }) }))
  const from = vi.fn(() => ({ insert }))
  const session = sessionFor(attempt.authorId, 'test-author-token')
  const getSession = vi.fn(async (): Promise<{ data: { session: Session }, error: null }> => ({ data: { session }, error: null }))
  return { client: { from, auth: { getSession } } as unknown as SupabaseClient, from, insert, getSession, setHeader }
}

describe('validateJobOffer', () => {
  it('accepte une offre complète avec un lien ou un e-mail', () => {
    expect(validateJobOffer(valid)).toEqual({})
    expect(validateJobOffer({ ...valid, applyUrl: '', applyEmail: 'jobs@example.com' })).toEqual({})
    expect(validateJobOffer({ ...valid, type: 'emploi', applyEmail: ' rh@example.cm ' })).toEqual({})
  })

  it('signale chaque champ requis d’une offre vide, sans reprendre les valeurs', () => {
    expect(validateJobOffer(emptyJobOffer())).toEqual({
      type: jobOfferMessages.type,
      title: jobOfferMessages.title,
      company: jobOfferMessages.company,
      location: jobOfferMessages.location,
      description: jobOfferMessages.description,
      applyEmail: jobOfferMessages.applyChannel,
    })
  })

  it.each([
    ['type', 'cdi'],
    ['title', 'ab'],
    ['title', 'a'.repeat(121)],
    ['company', ' X '],
    ['location', 'a'.repeat(121)],
    ['description', 'Trop court'],
    ['description', 'a'.repeat(5001)],
    ['applyUrl', 'http://example.com'],
    ['applyUrl', 'https://user@example.com'],
    ['applyUrl', 'https://?'],
    ['applyUrl', 'https://localhost'],
    ['applyUrl', `https://example.com/${'é'.repeat(490)}`],
    ['applyEmail', 'pas-un-email'],
  ] as const)('refuse %s = %j', (field, value) => {
    expect(Object.keys(validateJobOffer({ ...valid, [field]: value }))).toEqual([field])
  })

  it('accepte un lien avec port, chemin, requête et ancre', () => {
    expect(validateJobOffer({ ...valid, applyUrl: 'https://jobs.example.com:8443/offre?id=42#postuler' })).toEqual({})
  })

  it('refuse les caractères de contrôle mais garde les retours à la ligne', () => {
    expect(validateJobOffer({ ...valid, title: 'Dev\u0007 Vue' })).toEqual({ title: jobOfferMessages.controlCharacters })
    expect(validateJobOffer({ ...valid, description: `${valid.description}\n\n\tProfil : autonome.` })).toEqual({})
  })

  it('construit les messages à partir des bornes', () => {
    expect(jobOfferMessages.description).toBe('Décrivez l’offre (30 à 5\u202f000 caractères).')
  })

  it('compte les caractères Unicode et ignore les espaces de bord', () => {
    expect(validateJobOffer({ ...valid, title: `  ${'👋'.repeat(120)}  ` })).toEqual({})
  })
})

describe('canPublishJobOffers', () => {
  it.each([
    [{ is_onboarded: true, is_active: true, can_publish_jobs: true }, true],
    [{ is_onboarded: true, is_active: false, can_publish_jobs: true }, false],
    [{ is_onboarded: false, is_active: true, can_publish_jobs: true }, false],
    [{ is_onboarded: true, is_active: true, can_publish_jobs: false }, false],
    [{ is_onboarded: true }, false],
    [null, false],
  ] as const)('%j → %s', (profile, expected) => {
    expect(canPublishJobOffers(profile)).toBe(expected)
  })
})

describe('publishJobOffer', () => {
  it('envoie des valeurs nettoyées sans auteur ni état', async () => {
    const { client, from, insert, setHeader } = clientReturning({ data: persistedOffer })
    const result = await publishJobOffer(client, { ...valid, title: `  ${valid.title} `, applyEmail: '  ' }, attempt)
    expect(result).toEqual({ ok: true, offer: persistedOffer })
    expect(from).toHaveBeenCalledWith('job_offers')
    expect(setHeader).toHaveBeenCalledWith('Authorization', 'Bearer test-author-token')
    expect(insert).toHaveBeenCalledWith({
      id: 'o1',
      type: 'alternance',
      title: valid.title,
      company: valid.company,
      location: valid.location,
      description: valid.description,
      apply_url: valid.applyUrl,
      apply_email: null,
    })
  })

  it('n’envoie rien quand l’offre est invalide', async () => {
    const { client, from } = clientReturning({ data: {} })
    expect(await publishJobOffer(client, { ...valid, title: '' }, attempt)).toEqual({ ok: false, code: 'invalid' })
    expect(from).not.toHaveBeenCalled()
  })

  it('n’envoie aucune offre si la session correspond à un autre membre', async () => {
    const { client, from, getSession } = clientReturning({ data: persistedOffer })
    getSession.mockResolvedValue({ data: { session: sessionFor('u2', 'test-other-token') }, error: null })
    expect(await publishJobOffer(client, valid, attempt)).toEqual({ ok: false, code: 'unavailable' })
    expect(from).not.toHaveBeenCalled()
  })

  it.each([
    [{ error: { code: '42501' } }, 'forbidden'],
    [{ error: { code: '23514' } }, 'invalid'],
    [{ error: { code: '22001' } }, 'invalid'],
    [{ error: { code: 'PGRST301' } }, 'unavailable'],
    [{ data: null }, 'unavailable'],
    [{ data: { ...persistedOffer, author_id: 'u2' } }, 'unavailable'],
    [new Error('network'), 'unavailable'],
  ] as const)('traduit l’échec %j en %s', async (response, code) => {
    const { client } = clientReturning(response as never)
    expect(await publishJobOffer(client, valid, attempt)).toEqual({ ok: false, code })
  })

  it.each([
    [persistedOffer, { ok: true, offer: persistedOffer }],
    [{ ...persistedOffer, title: 'Version précédente' }, { ok: false, code: 'already_published' }],
  ])('vérifie la version publiée après un changement de session %#', async (offer, expected) => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      init?.method === 'POST' ? Response.json({ code: '23505' }, { status: 409 }) : Response.json([offer]))
    const client = createClient('https://supabase.test.invalid', 'sb_publishable_fixture', {
      global: { fetch },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    vi.spyOn(client.auth, 'getSession')
      .mockResolvedValueOnce({ data: { session: sessionFor(attempt.authorId, 'test-author-token') }, error: null })
      .mockResolvedValue({ data: { session: sessionFor('u2', 'test-other-token') }, error: null })

    await expect(publishJobOffer(client, valid, attempt)).resolves.toEqual(expected)
    expect(fetch.mock.calls.map(([, init]) => [init?.method, new Headers(init?.headers).get('Authorization')])).toEqual([
      ['POST', 'Bearer test-author-token'],
      ['GET', 'Bearer test-author-token'],
    ])
    const lookup = new URL(String(fetch.mock.calls[1]![0]))
    expect(lookup.searchParams.get('id')).toBe('eq.o1')
    expect(lookup.searchParams.get('author_id')).toBe('eq.u1')
  })

  it('signale une plateforme sans client Supabase', async () => {
    expect(await publishJobOffer(null, valid, attempt)).toEqual({ ok: false, code: 'unavailable' })
  })
})

describe('deleteOwnJobOffer', () => {
  function deleting(result: { data?: unknown, error?: { code?: string } | null } | Error) {
    const select = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve({ data: null, error: null, ...result })))
    const eq = vi.fn(() => ({ select }))
    const remove = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ delete: remove }))
    return { client: { from } as unknown as SupabaseClient, eq, remove }
  }

  it('supprime l’offre demandée', async () => {
    const { client, eq, remove } = deleting({ data: [{ id: 'o1' }] })
    expect(await deleteOwnJobOffer(client, 'o1')).toEqual({ ok: true })
    expect(remove).toHaveBeenCalled()
    expect(eq).toHaveBeenCalledWith('id', 'o1')
  })

  it('signale une offre d’un autre auteur ou déjà supprimée', async () => {
    expect(await deleteOwnJobOffer(deleting({ data: [] }).client, 'o1')).toEqual({ ok: false, code: 'forbidden' })
    expect(await deleteOwnJobOffer(deleting({ error: { code: '42501' } }).client, 'o1')).toEqual({ ok: false, code: 'forbidden' })
  })

  it('signale une panne sans exception', async () => {
    expect(await deleteOwnJobOffer(deleting({ error: { code: '500' } }).client, 'o1')).toEqual({ ok: false, code: 'unavailable' })
    expect(await deleteOwnJobOffer(deleting(new Error('réseau')).client, 'o1')).toEqual({ ok: false, code: 'unavailable' })
    expect(await deleteOwnJobOffer(null, 'o1')).toEqual({ ok: false, code: 'unavailable' })
  })
})
