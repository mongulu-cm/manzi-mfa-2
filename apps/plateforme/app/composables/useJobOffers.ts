import * as Sentry from '@sentry/nuxt'
import { loadJobOffer, loadJobOffers, type JobOffer, type JobOfferDetail } from '../utils/job-board'
import type { JobOfferType } from '../utils/job-offers'

type Status = 'loading' | 'ready' | 'error'

/** Liste des offres actives (F-009) ; état local à la page, sans cache partagé. */
export function useJobOffers() {
  const offers = ref<JobOffer[]>([])
  const status = ref<Status>('loading')
  let requestId = 0

  async function load(type: JobOfferType | null) {
    const current = ++requestId
    status.value = 'loading'
    try {
      const result = await loadJobOffers(useNuxtApp().$supabase, type)
      // Une réponse arrivée après un changement de filtre est ignorée.
      if (current !== requestId) return
      offers.value = result
      status.value = 'ready'
    }
    catch {
      if (current !== requestId) return
      status.value = 'error'
      Sentry.captureMessage('job_offers_unavailable', { level: 'warning' })
    }
  }

  return { offers, status, load }
}

/** Détail d'une offre active ; null si elle n'est plus disponible. */
export function useJobOffer() {
  const offer = ref<JobOfferDetail | null>(null)
  const status = ref<Status>('loading')
  let requestId = 0

  async function load(id: string) {
    const current = ++requestId
    status.value = 'loading'
    try {
      const result = await loadJobOffer(useNuxtApp().$supabase, id)
      // Une réponse pour une offre précédente est ignorée.
      if (current !== requestId) return
      offer.value = result
      status.value = 'ready'
    }
    catch {
      if (current !== requestId) return
      status.value = 'error'
      Sentry.captureMessage('job_offer_unavailable', { level: 'warning' })
    }
  }

  return { offer, status, load }
}
