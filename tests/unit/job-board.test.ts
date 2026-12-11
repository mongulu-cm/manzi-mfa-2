import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  JOB_BOARD_COLUMNS, JOB_OFFER_DETAIL_COLUMNS, OWN_JOB_OFFER_COLUMNS, applyActions, isJobOfferAuthor, jobOfferLink, jobOfferReportLink,
  publishedAgo, publishedDate, jobOfferTypeLabel, loadJobOffer, loadJobOffers, loadOwnJobOffers, parseTypeFilter,
  type JobOffer,
} from '../../apps/plateforme/app/utils/job-board'
import { isJobOfferType } from '../../apps/plateforme/app/utils/job-offers'

const ID = '8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11'
const AUTHOR_ID = 'a0000000-0000-0000-0000-000000000001'
const OTHER_AUTHOR_ID = 'a0000000-0000-0000-0000-000000000002'

/** Faux client : enregistre la chaîne d'appels et renvoie le résultat donné. */
function fakeClient(result: { data: unknown, error: unknown }) {
  const calls: [string, ...unknown[]][] = []
  const builder: Record<string, unknown> = {}
  for (const method of ['select', 'eq', 'or', 'order', 'maybeSingle']) {
    builder[method] = (...args: unknown[]) => {
      calls.push([method, ...args])
      return method === 'order' || method === 'maybeSingle' ? Promise.resolve(result) : builder
    }
  }
  const client = { from: (table: string) => {
    calls.push(['from', table])
    return builder
  } } as unknown as SupabaseClient
  return { client, calls }
}

describe('Job Board : types d’offre', () => {
  it('reconnaît les trois types et leurs libellés', () => {
    expect(isJobOfferType('stage')).toBe(true)
    expect(isJobOfferType('cdi')).toBe(false)
    expect(jobOfferTypeLabel('emploi')).toBe('Emploi')
    expect(jobOfferTypeLabel('stage')).toBe('Stage')
    expect(jobOfferTypeLabel('alternance')).toBe('Alternance')
  })

  it('lit le filtre de l’URL et ignore les valeurs inconnues', () => {
    expect(parseTypeFilter('alternance')).toBe('alternance')
    expect(parseTypeFilter(['stage', 'emploi'])).toBe('stage')
    expect(parseTypeFilter('autre')).toBeNull()
    expect(parseTypeFilter(undefined)).toBeNull()
  })

  it('préserve le filtre ou le retour vers Mes offres dans le lien vers le détail', () => {
    const path = `/offres/${ID}`
    expect(jobOfferLink(ID, null, false)).toEqual({ path, query: {} })
    expect(jobOfferLink(ID, 'stage', false)).toEqual({ path, query: { type: 'stage' } })
    expect(jobOfferLink(ID, null, true)).toEqual({ path, query: { depuis: 'mes-offres' } })
  })
})

describe('action de candidature', () => {
  it('propose les deux canaux quand le site HTTPS et l’e-mail sont valides', () => {
    expect(applyActions({ apply_url: 'https://jobs.example.test/123', apply_email: 'rh@example.test' })).toEqual([
      { href: 'https://jobs.example.test/123', external: true, label: 'jobs.example.test' },
      { href: 'mailto:rh@example.test', external: false, label: 'rh@example.test' },
    ])
  })

  it('se replie sur l’email si le lien est invalide ou non sûr', () => {
    const email = [{ href: 'mailto:rh@example.test', external: false, label: 'rh@example.test' }]
    expect(applyActions({ apply_url: 'http://jobs.example.test', apply_email: ' rh@example.test ' })).toEqual(email)
    expect(applyActions({ apply_url: 'https://user:pass@jobs.example.test', apply_email: 'rh@example.test' })).toEqual(email)
    expect(applyActions({ apply_url: 'javascript:alert(1)', apply_email: 'rh@example.test' })).toEqual(email)
    expect(applyActions({ apply_url: 'pas une url', apply_email: 'rh@example.test' })).toEqual(email)
  })

  it('ne propose rien sans donnée valide', () => {
    expect(applyActions({ apply_url: null, apply_email: null })).toEqual([])
    expect(applyActions({ apply_url: null, apply_email: 'rh@example.test?cc=autre@x.test' })).toEqual([])
    expect(applyActions({ apply_url: null, apply_email: 'rh@example.test?subject=x' })).toEqual([])
    expect(applyActions({ apply_url: null, apply_email: 'invalide' })).toEqual([])
  })

  it('accepte un % comme la base et l’encode dans le lien', () => {
    expect(applyActions({ apply_url: null, apply_email: 'rh%paris@example.test' }))
      .toEqual([{ href: 'mailto:rh%25paris@example.test', external: false, label: 'rh%paris@example.test' }])
  })
})

describe('signalement d’une offre', () => {
  it('préremplit le titre et la référence dans le corps du message', () => {
    const title = 'Développeur & data ?'
    const link = new URL(jobOfferReportLink({ id: ID, title }))
    expect(link.protocol).toBe('mailto:')
    expect(link.pathname).toBe('collectif@mongulu.cm')
    expect(link.searchParams.get('body')).toContain(title)
    expect(link.searchParams.get('body')).toContain(ID)
    expect(link.searchParams.size).toBe(2)
  })
})

describe('date de publication', () => {
  it('formate une date en français et ignore une date invalide', () => {
    // Heures locales : le calcul suit le minuit du fuseau du membre.
    const now = new Date(2026, 11, 8, 21, 0)
    expect(publishedAgo(new Date(2026, 11, 8, 0, 30).toISOString(), now)).toBe('aujourd’hui')
    expect(publishedAgo(new Date(2026, 11, 9, 1, 0).toISOString(), now)).toBe('aujourd’hui')
    expect(publishedAgo(new Date(2026, 11, 7, 23, 30).toISOString(), now)).toBe('hier')
    expect(publishedAgo(new Date(2026, 11, 6, 10).toISOString(), now)).toBe('il y a 2 jours')
    expect(publishedAgo(new Date(2026, 10, 8, 10).toISOString(), now)).toBe('il y a 30 jours')
    expect(publishedAgo(new Date(2026, 9, 1, 10).toISOString(), now)).toBe('le 1 octobre 2026')
    expect(publishedAgo('pas une date', now)).toBe('')
    expect(publishedAgo('2026-12-08T01:00:00Z').length).toBeGreaterThan(0)
    expect(publishedDate(new Date(2026, 11, 6, 10).toISOString())).toBe('6 décembre 2026')
    expect(publishedDate('pas une date')).toBe('')
  })
})

describe('chargement des offres', () => {
  const offer: JobOffer = {
    id: ID,
    type: 'stage',
    title: 'Stage DevOps',
    company: 'Entreprise Exemple',
    location: 'Douala',
    description: 'Automatisation des déploiements et supervision.',
    apply_url: null,
    apply_email: 'stages@example.test',
    created_at: '2026-12-08T00:00:00Z',
  }

  it('lit uniquement les offres actives, les plus récentes d’abord', async () => {
    const { client, calls } = fakeClient({ data: [offer], error: null })
    await expect(loadJobOffers(client, null)).resolves.toEqual([offer])
    expect(calls).toEqual([
      ['from', 'job_offers'],
      ['select', JOB_BOARD_COLUMNS],
      ['eq', 'status', 'active'],
      ['order', 'created_at', { ascending: false }],
    ])
  })

  it('filtre par type', async () => {
    const { client, calls } = fakeClient({ data: null, error: null })
    await expect(loadJobOffers(client, 'stage')).resolves.toEqual([])
    expect(calls).toContainEqual(['eq', 'type', 'stage'])
  })

  it('liste les annonces de l’auteur sans exclure les offres fermées ou retirées', async () => {
    const authorId = 'auteur'
    const closed = { ...offer, status: 'closed' }
    const { client, calls } = fakeClient({ data: [closed], error: null })
    await expect(loadOwnJobOffers(client, authorId)).resolves.toEqual([closed])
    expect(calls).toEqual([
      ['from', 'job_offers'],
      ['select', OWN_JOB_OFFER_COLUMNS],
      ['eq', 'author_id', authorId],
      ['order', 'created_at', { ascending: false }],
    ])
  })

  it('n’interroge pas les offres personnelles avant de connaître l’auteur', async () => {
    const { client, calls } = fakeClient({ data: [offer], error: null })
    await expect(loadOwnJobOffers(client, null)).resolves.toEqual([])
    await expect(loadJobOffer(client, ID, null)).resolves.toBeNull()
    expect(calls).toEqual([])
  })

  it('signale une erreur sans détail', async () => {
    await expect(loadJobOffers(null, null)).rejects.toThrow('job_offers_unavailable')
    const { client } = fakeClient({ data: null, error: { message: 'permission denied' } })
    await expect(loadJobOffers(client, null)).rejects.toThrow('job_offers_unavailable')
  })

  it('charge une offre active par identifiant', async () => {
    const { client, calls } = fakeClient({ data: offer, error: null })
    await expect(loadJobOffer(client, ID)).resolves.toEqual(offer)
    expect(calls).toContainEqual(['select', JOB_OFFER_DETAIL_COLUMNS])
    expect(calls).toContainEqual(['eq', 'id', ID])
    expect(calls).toContainEqual(['eq', 'status', 'active'])
  })

  it('charge une annonce inactive uniquement dans le détail de son auteur', async () => {
    const withdrawn = { ...offer, author_id: AUTHOR_ID, status: 'withdrawn' }
    const { client, calls } = fakeClient({ data: withdrawn, error: null })
    await expect(loadJobOffer(client, ID, AUTHOR_ID)).resolves.toEqual(withdrawn)
    expect(calls).toContainEqual(['or', `status.eq.active,author_id.eq.${AUTHOR_ID}`])
    expect(calls).not.toContainEqual(['eq', 'status', 'active'])
  })

  it('ouvre une offre active d’un autre membre depuis un lien de gestion copié', async () => {
    const active = { ...offer, author_id: OTHER_AUTHOR_ID, status: 'active' as const }
    const { client, calls } = fakeClient({ data: active, error: null })
    const result = await loadJobOffer(client, ID, AUTHOR_ID)
    expect(result).toEqual(active)
    expect(isJobOfferAuthor(result, AUTHOR_ID)).toBe(false)
    expect(calls).toContainEqual(['or', `status.eq.active,author_id.eq.${AUTHOR_ID}`])
  })

  it('reconnaît l’auteur de l’offre, et lui seul', () => {
    const detail = { ...offer, author_id: 'auteur', status: 'active' as const }
    expect(JOB_BOARD_COLUMNS).not.toContain('author_id')
    expect(JOB_OFFER_DETAIL_COLUMNS).toContain('author_id')
    expect(isJobOfferAuthor(detail, 'auteur')).toBe(true)
    expect(isJobOfferAuthor(detail, 'autre')).toBe(false)
    expect(isJobOfferAuthor(detail, null)).toBe(false)
    expect(isJobOfferAuthor(null, 'auteur')).toBe(false)
  })

  it('renvoie null pour une offre absente ou un identifiant mal formé', async () => {
    const { client } = fakeClient({ data: null, error: null })
    await expect(loadJobOffer(client, ID)).resolves.toBeNull()
    const { client: unused, calls } = fakeClient({ data: offer, error: null })
    await expect(loadJobOffer(unused, 'abc')).resolves.toBeNull()
    expect(calls).toEqual([])
  })

  it('signale une erreur de chargement du détail', async () => {
    await expect(loadJobOffer(null, ID)).rejects.toThrow('job_offer_unavailable')
    const { client } = fakeClient({ data: null, error: { message: 'boom' } })
    await expect(loadJobOffer(client, ID)).rejects.toThrow('job_offer_unavailable')
  })
})
