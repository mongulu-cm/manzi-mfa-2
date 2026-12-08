import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const loadJobOffer = vi.fn()
const loadJobOffers = vi.fn()
const captureMessage = vi.fn()
vi.mock('@sentry/nuxt', () => ({ captureMessage }))
vi.mock('../../apps/plateforme/app/utils/job-board', () => ({ loadJobOffer, loadJobOffers }))

const { useJobOffer, useJobOffers } = await import('../../apps/plateforme/app/composables/useJobOffers')

/** Promesse résolue ou rejetée à la main, pour ordonner les réponses. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('useNuxtApp', () => ({ $supabase: {} }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('useJobOffer', () => {
  it('ignore une réponse arrivée après une nouvelle demande', async () => {
    const a = deferred<unknown>()
    const b = deferred<unknown>()
    loadJobOffer.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const { offer, status, load } = useJobOffer()
    const first = load('A')
    const second = load('B')
    b.resolve({ id: 'B' })
    await second
    a.resolve({ id: 'A' })
    await first
    expect(offer.value).toEqual({ id: 'B' })
    expect(status.value).toBe('ready')
  })

  it('ignore une erreur arrivée après une nouvelle demande', async () => {
    const a = deferred<unknown>()
    const b = deferred<unknown>()
    loadJobOffer.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const { offer, status, load } = useJobOffer()
    const first = load('A')
    const second = load('B')
    b.resolve({ id: 'B' })
    await second
    a.reject(new Error('lent'))
    await first
    expect(offer.value).toEqual({ id: 'B' })
    expect(status.value).toBe('ready')
    expect(captureMessage).not.toHaveBeenCalled()
  })

  it('signale une erreur de la demande en cours, avec le code seulement', async () => {
    loadJobOffer.mockRejectedValueOnce(new Error('private-detail'))
    const { status, load } = useJobOffer()
    await load('A')
    expect(status.value).toBe('error')
    expect(captureMessage).toHaveBeenCalledWith('job_offer_unavailable', { level: 'warning' })
  })
})

describe('useJobOffers', () => {
  it('garde la liste du dernier filtre demandé', async () => {
    const all = deferred<unknown[]>()
    const stage = deferred<unknown[]>()
    loadJobOffers.mockReturnValueOnce(all.promise).mockReturnValueOnce(stage.promise)
    const { offers, status, load } = useJobOffers()
    const first = load(null)
    const second = load('stage')
    stage.resolve([{ id: 'S' }])
    await second
    all.reject(new Error('lent'))
    await first
    expect(offers.value).toEqual([{ id: 'S' }])
    expect(status.value).toBe('ready')
    expect(captureMessage).not.toHaveBeenCalled()
  })

  it('signale une erreur de la liste en cours', async () => {
    loadJobOffers.mockRejectedValueOnce(new Error('private-detail'))
    const { status, load } = useJobOffers()
    await load(null)
    expect(status.value).toBe('error')
    expect(captureMessage).toHaveBeenCalledWith('job_offers_unavailable', { level: 'warning' })
  })
})
