<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'
import { canReviewJobOffers, jobOfferReviewMessages, reviewJobOffer, type JobOfferReviewErrorCode } from '../../utils/job-offers'

definePageMeta({ middleware: 'auth' })
useSessionGuard()

const route = useRoute()
const id = computed(() => String(route.params.id))
const { offer, status, load } = useJobOffer()
const auth = useAuth()
const toast = useToast()
// Les mentors (profil complet et actif) peuvent supprimer une offre (F-010).
const canDelete = computed(() => canReviewJobOffers(auth.state.profile))
const deleting = ref(false)
const deleteError = ref<string | null>(null)

useSeoMeta({
  title: () => (offer.value ? `${offer.value.title} — ${jobOfferTypeLabel(offer.value.type)} — Manzi-mfa` : 'Offre — Manzi-mfa'),
})
watch(id, value => void load(value), { immediate: true })

function reportDeleteFailure(code: JobOfferReviewErrorCode) {
  // Seuls le code et l'action sont remontés : aucun contenu d'offre.
  Sentry.captureMessage('job_offer_review_failed', { level: 'warning', tags: { code, action: 'delete' } })
  deleteError.value = jobOfferReviewMessages[code]
  // Offre déjà supprimée ou droit retiré : l'état affiché est rafraîchi, comme sur /offres/a-valider.
  if (code === 'forbidden') void load(id.value)
}

async function deleteOffer(current: JobOffer) {
  deleting.value = true
  deleteError.value = null
  const result = await reviewJobOffer(useNuxtApp().$supabase ?? null, current.id, 'delete')
  deleting.value = false
  if (!result.ok) return reportDeleteFailure(result.code)
  toast.add({ title: `« ${current.title} » a été supprimée.`, color: 'success' })
  await navigateTo('/offres', { replace: true })
}

function remove() {
  if (offer.value && !deleting.value) void deleteOffer(offer.value)
}
</script>

<template>
  <JobsOfferDetail
    :offer="offer"
    :status="status"
    @retry="load(id)"
  >
    <template
      v-if="canDelete && offer"
      #actions
    >
      <JobsDeleteOffer
        :title="offer.title"
        :busy="deleting"
        :error="deleteError"
        @delete="remove"
      />
    </template>
  </JobsOfferDetail>
</template>
