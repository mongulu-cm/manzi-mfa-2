<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { isJobOfferAuthor, jobOfferTypeLabel, parseTypeFilter } from '../../utils/job-board'
import { deleteOwnJobOffer, jobOfferDeleteMessages, type JobOfferDeleteErrorCode, type JobOfferDeleteResult } from '../../utils/job-offers'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const { $supabase } = useNuxtApp()
const id = computed(() => String(route.params.id))
const catalogType = computed(() => parseTypeFilter(route.query.type))
const { offer, status, load } = useJobOffer()
const auth = useAuth()
const fromManagement = computed(() => route.query.depuis === 'mes-offres')
const detailAuthor = computed(() => fromManagement.value ? auth.state.user?.id ?? null : undefined)
const toast = useToast()
const listFocus = useJobListFocus()
const ownedRoute = useOwnedJobOfferRoute()
const canDelete = computed(() => isJobOfferAuthor(offer.value, auth.state.user?.id))
const own = computed(() => fromManagement.value && canDelete.value)
const backTo = computed(() => own.value
  ? '/mes-offres'
  : { path: '/offres', query: catalogType.value ? { type: catalogType.value } : {} })
const deleting = ref(false)
const deletionTarget = computed(() => canDelete.value && !deleting.value ? offer.value : null)
const deleteError = ref<string | null>(null)
let removed = false
let active = true

useSeoMeta({
  title: () => (offer.value ? `${offer.value.title} — ${jobOfferTypeLabel(offer.value.type)} — Manzi-mfa` : 'Offre — Manzi-mfa'),
})
watch([id, detailAuthor], ([offerId, author]) => {
  deleteError.value = null
  void load(offerId, author)
}, { immediate: true })

watchEffect(() => {
  if (own.value) ownedRoute.value = route.fullPath
  else if (ownedRoute.value === route.fullPath) ownedRoute.value = null
})

onBeforeRouteLeave((to) => {
  listFocus.value = to.path === '/offres' || to.path === '/mes-offres'
    ? { path: to.path, offerId: removed ? undefined : id.value }
    : null
})
onScopeDispose(() => {
  active = false
  if (ownedRoute.value === route.fullPath) ownedRoute.value = null
})

function reportDeleteFailure(code: JobOfferDeleteErrorCode) {
  // Seuls le code et l'action sont remontés : aucun contenu d'offre.
  Sentry.captureMessage('job_offer_delete_failed', { level: 'warning', tags: { code, action: 'delete' } })
  deleteError.value = jobOfferDeleteMessages[code]
  // Offre déjà supprimée ou droit retiré : l'état affiché est rafraîchi.
  if (code === 'forbidden') {
    toast.add({ title: deleteError.value, color: 'error' })
    void load(id.value, detailAuthor.value)
  }
}

async function completeDeletion(result: JobOfferDeleteResult) {
  if (!result.ok) return reportDeleteFailure(result.code)
  removed = true
  toast.add({ title: 'Offre supprimée.', color: 'success' })
  await navigateTo('/mes-offres', { replace: true })
}

async function remove() {
  const current = deletionTarget.value
  if (!current) return
  deleting.value = true
  deleteError.value = null
  const result = await deleteOwnJobOffer($supabase, current.id)
  deleting.value = false
  if (active && id.value === current.id) await completeDeletion(result)
}
</script>

<template>
  <JobsOfferDetail
    :offer="offer"
    :status="status"
    :back-to="backTo"
    :own="own"
    @retry="load(id, detailAuthor)"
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
