import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  canPublishJobOffers,
  emptyJobOffer,
  jobOfferMessages,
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
    const offer = { id: 'o1', title: valid.title, status: 'active' }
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
    const offer = { id: 'o1', title: valid.title, status: 'active' }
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
