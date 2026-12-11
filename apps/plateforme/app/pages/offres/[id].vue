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
const backToManagement = computed(() => fromManagement.value && (!offer.value || own.value))
const backPath = computed(() => backToManagement.value ? '/mes-offres' : '/offres')
const backTo = computed(() => backPath.value === '/offres' && catalogType.value
  ? { path: backPath.value, query: { type: catalogType.value } }
  : backPath.value)
const deleting = ref(false)
const removed = ref(false)
const deletionTarget = computed(() => canDelete.value && !deleting.value && !removed.value ? offer.value : null)
const deleteError = ref<string | null>(null)
let active = true

useSeoMeta({
  title: () => (offer.value ? `${offer.value.title} — ${jobOfferTypeLabel(offer.value.type)} — Manzi-mfa` : 'Offre — Manzi-mfa'),
})
watch([id, detailAuthor], ([offerId, author]) => {
  deleteError.value = null
  removed.value = false
  void load(offerId, author)
}, { immediate: true })

watchEffect(() => {
  if (own.value) ownedRoute.value = route.fullPath
  else if (ownedRoute.value === route.fullPath) ownedRoute.value = null
})

onScopeDispose(() => {
  active = false
  if (ownedRoute.value === route.fullPath) ownedRoute.value = null
})

function restoreListFocus(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return
  listFocus.value = { path: backPath.value, offerId: id.value }
}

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
  removed.value = true
  listFocus.value = { path: backPath.value }
  toast.add({ title: 'Offre supprimée.', color: 'success' })
  await navigateTo(backTo.value, { replace: true })
}

async function remove() {
  const current = deletionTarget.value
  if (!current) return
  deleting.value = true
  deleteError.value = null
  try {
    const result = await deleteOwnJobOffer($supabase, current.id)
    if (active && id.value === current.id) await completeDeletion(result)
  }
  finally {
    deleting.value = false
  }
}
</script>

<template>
  <JobsOfferDetail
    :offer="offer"
    :status="status"
    :back-to="backTo"
    :own="backToManagement"
    @back="restoreListFocus"
    @retry="load(id, detailAuthor)"
  >
    <template
      v-if="canDelete && offer && !removed"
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
