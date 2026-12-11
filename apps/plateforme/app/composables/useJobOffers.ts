import type { SupabaseClient } from '@supabase/supabase-js'
import * as Sentry from '@sentry/nuxt'
import { loadJobOffer, loadJobOffers, loadOwnJobOffers } from '../utils/job-board'

type Status = 'loading' | 'ready' | 'error'

function useJobQuery<Args extends unknown[], Result>(
  query: (client: SupabaseClient | null, ...args: Args) => Promise<Result>,
  empty: Result,
  errorCode: string,
) {
  const { $supabase } = useNuxtApp()
  const data = shallowRef<Result>(empty)
  const status = ref<Status>('loading')
  let requestId = 0

  async function load(...args: Args) {
    const current = ++requestId
    status.value = 'loading'
    data.value = empty
    try {
      const result = await query($supabase, ...args)
      // Une réponse arrivée après un changement de filtre ou de compte est ignorée.
      if (current !== requestId) return
      data.value = result
      status.value = 'ready'
    }
    catch {
      if (current !== requestId) return
      status.value = 'error'
      Sentry.captureMessage(errorCode, { level: 'warning' })
    }
  }
  return { data, status, load }
}

/** Liste des offres actives, avec un état local à la page. */
export function useJobOffers() {
  const { data: offers, status, load } = useJobQuery(loadJobOffers, [], 'job_offers_unavailable')
  return { offers, status, load }
}

export function useOwnJobOffers() {
  const { data: offers, status, load } = useJobQuery(loadOwnJobOffers, [], 'own_job_offers_unavailable')
  return { offers, status, load }
}

export function useJobOffer() {
  const { data: offer, status, load } = useJobQuery(loadJobOffer, null, 'job_offer_unavailable')
  return { offer, status, load }
}

export function useJobListFocus() {
  return useState<{ path: '/offres' | '/mes-offres', offerId?: string } | null>('job-list-focus', () => null)
}

export function useOwnedJobOfferRoute() {
  return useState<string | null>('owned-job-offer-route', () => null)
}
