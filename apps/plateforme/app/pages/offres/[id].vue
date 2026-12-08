<script setup lang="ts">
import { jobOfferTypeLabel } from '../../utils/job-board'

definePageMeta({ middleware: 'auth' })
useSessionGuard()

const route = useRoute()
const id = computed(() => String(route.params.id))
const { offer, status, load } = useJobOffer()

useSeoMeta({
  title: () => (offer.value ? `${offer.value.title} — ${jobOfferTypeLabel(offer.value.type)} — Manzi-mfa` : 'Offre — Manzi-mfa'),
})
watch(id, value => void load(value), { immediate: true })
</script>

<template>
  <JobsOfferDetail
    :offer="offer"
    :status="status"
    @retry="load(id)"
  />
</template>
