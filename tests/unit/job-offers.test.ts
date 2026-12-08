import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  canPublishJobOffers,
  canReviewJobOffers,
  emptyJobOffer,
  jobOfferMessages,
  listPendingJobOffers,
  publishJobOffer,
  reviewJobOffer,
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

function clientReturning(result: { data?: unknown, error?: { code?: string } | null } | Error) {
  const single = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve({ data: null, error: null, ...result })))
  const insert = vi.fn(() => ({ select: () => ({ single }) }))
  const from = vi.fn(() => ({ insert }))
  return { client: { from } as unknown as SupabaseClient, from, insert }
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
    const offer = { id: 'o1', title: valid.title, status: 'pending' }
    const { client, from, insert } = clientReturning({ data: offer })
    const result = await publishJobOffer(client, { ...valid, title: `  ${valid.title} `, applyEmail: '  ' }, attempt)
    expect(result).toEqual({ ok: true, offer })
    expect(from).toHaveBeenCalledWith('job_offers')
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

  it.each([
    [{ error: { code: '42501' } }, 'forbidden'],
    [{ error: { code: '23514' } }, 'invalid'],
    [{ error: { code: '22001' } }, 'invalid'],
    [{ error: { code: 'PGRST301' } }, 'unavailable'],
    [{ data: null }, 'unavailable'],
    [new Error('network'), 'unavailable'],
  ] as const)('traduit l’échec %j en %s', async (response, code) => {
    const { client } = clientReturning(response as never)
    expect(await publishJobOffer(client, valid, attempt)).toEqual({ ok: false, code })
  })

  it('retrouve l’offre déjà publiée quand une nouvelle tentative réutilise son identifiant', async () => {
    const offer = { id: 'o1', title: valid.title, status: 'pending' }
    const maybeSingle = vi.fn(() => Promise.resolve({ data: offer, error: null }))
    const eqAuthor = vi.fn(() => ({ maybeSingle }))
    const eq = vi.fn(() => ({ eq: eqAuthor }))
    const single = vi.fn(() => Promise.resolve({ data: null, error: { code: '23505' } }))
    const from = vi.fn(() => ({ insert: () => ({ select: () => ({ single }) }), select: () => ({ eq }) }))
    const client = { from } as unknown as SupabaseClient
    expect(await publishJobOffer(client, valid, attempt)).toEqual({ ok: true, offer })
    expect(eq).toHaveBeenCalledWith('id', 'o1')
  })

  it('signale une plateforme sans client Supabase', async () => {
    expect(await publishJobOffer(null, valid, attempt)).toEqual({ ok: false, code: 'unavailable' })
  })
})

describe('canReviewJobOffers', () => {
  it('réserve la validation aux mentors au profil complet et actif', () => {
    expect(canReviewJobOffers({ is_onboarded: true, is_active: true, role: 'mentor' })).toBe(true)
    expect(canReviewJobOffers({ is_onboarded: true, is_active: true, role: 'mentee' })).toBe(false)
    expect(canReviewJobOffers({ is_onboarded: true, is_active: false, role: 'mentor' })).toBe(false)
    expect(canReviewJobOffers({ is_onboarded: false, is_active: true, role: 'mentor' })).toBe(false)
    expect(canReviewJobOffers(null)).toBe(false)
  })
})

describe('listPendingJobOffers', () => {
  function listing(result: { data?: unknown, error?: unknown } | Error) {
    const order = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve({ data: null, error: null, ...result })))
    const eq = vi.fn(() => ({ order }))
    const from = vi.fn(() => ({ select: () => ({ eq }) }))
    return { client: { from } as unknown as SupabaseClient, eq, order }
  }

  it('lit les offres en attente, plus anciennes d’abord', async () => {
    const { client, eq, order } = listing({ data: [{ id: 'o1' }] })
    expect(await listPendingJobOffers(client)).toEqual([{ id: 'o1' }])
    expect(eq).toHaveBeenCalledWith('status', 'pending')
    expect(order).toHaveBeenCalledWith('created_at', { ascending: true })
  })

  it('renvoie null en cas d’erreur, d’exception ou sans client', async () => {
    expect(await listPendingJobOffers(listing({ error: { code: '500' } }).client)).toBeNull()
    expect(await listPendingJobOffers(listing(new Error('réseau')).client)).toBeNull()
    expect(await listPendingJobOffers(null)).toBeNull()
  })
})

describe('reviewJobOffer', () => {
  function reviewing(result: { data?: unknown, error?: { code?: string } | null } | Error) {
    const select = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve({ data: null, error: null, ...result })))
    const chain = { eq: vi.fn(), select }
    chain.eq.mockReturnValue(chain)
    const update = vi.fn(() => chain)
    const remove = vi.fn(() => chain)
    const from = vi.fn(() => ({ update, delete: remove }))
    return { client: { from } as unknown as SupabaseClient, chain, update, remove }
  }

  it('valide une offre encore en attente', async () => {
    const { client, chain, update } = reviewing({ data: [{ id: 'o1' }] })
    expect(await reviewJobOffer(client, 'o1', 'approve')).toEqual({ ok: true })
    expect(update).toHaveBeenCalledWith({ status: 'active' })
    expect(chain.eq).toHaveBeenCalledWith('id', 'o1')
    expect(chain.eq).toHaveBeenCalledWith('status', 'pending')
  })

  it('supprime une offre', async () => {
    const { client, remove } = reviewing({ data: [{ id: 'o1' }] })
    expect(await reviewJobOffer(client, 'o1', 'delete')).toEqual({ ok: true })
    expect(remove).toHaveBeenCalled()
  })

  it('signale une offre déjà traitée ou non autorisée', async () => {
    expect(await reviewJobOffer(reviewing({ data: [] }).client, 'o1', 'approve')).toEqual({ ok: false, code: 'forbidden' })
    expect(await reviewJobOffer(reviewing({ error: { code: '42501' } }).client, 'o1', 'delete')).toEqual({ ok: false, code: 'forbidden' })
  })

  it('signale une panne sans exception', async () => {
    expect(await reviewJobOffer(reviewing({ error: { code: '500' } }).client, 'o1', 'approve')).toEqual({ ok: false, code: 'unavailable' })
    expect(await reviewJobOffer(reviewing(new Error('réseau')).client, 'o1', 'delete')).toEqual({ ok: false, code: 'unavailable' })
    expect(await reviewJobOffer(null, 'o1', 'delete')).toEqual({ ok: false, code: 'unavailable' })
  })
})
