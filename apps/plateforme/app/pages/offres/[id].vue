<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { isJobOfferAuthor, jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'
import { deleteOwnJobOffer, jobOfferDeleteMessages, type JobOfferDeleteErrorCode } from '../../utils/job-offers'

definePageMeta({ middleware: 'auth' })
useSessionGuard()

const route = useRoute()
const id = computed(() => String(route.params.id))
const { offer, status, load } = useJobOffer()
const auth = useAuth()
const toast = useToast()
// Seul l'auteur peut supprimer son offre (décision de Franck, 2026-12-09) ; la RLS décide.
const canDelete = computed(() => isJobOfferAuthor(offer.value, auth.state.user?.id))
const deleting = ref(false)
const deleteError = ref<string | null>(null)

useSeoMeta({
  title: () => (offer.value ? `${offer.value.title} — ${jobOfferTypeLabel(offer.value.type)} — Manzi-mfa` : 'Offre — Manzi-mfa'),
})
watch(id, value => void load(value), { immediate: true })

function reportDeleteFailure(code: JobOfferDeleteErrorCode) {
  // Seuls le code et l'action sont remontés : aucun contenu d'offre.
  Sentry.captureMessage('job_offer_delete_failed', { level: 'warning', tags: { code, action: 'delete' } })
  deleteError.value = jobOfferDeleteMessages[code]
  // Offre déjà supprimée ou droit retiré : l'état affiché est rafraîchi.
  if (code === 'forbidden') void load(id.value)
}

async function deleteOffer(current: JobOffer) {
  deleting.value = true
  deleteError.value = null
  const result = await deleteOwnJobOffer(useNuxtApp().$supabase ?? null, current.id)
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
