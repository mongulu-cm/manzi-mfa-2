<script setup lang="ts">
import { parseTypeFilter } from '../../utils/job-board'
import type { JobOfferType } from '../../utils/job-offers'

// Job Board réservé aux membres connectés au lancement (décision produit F-009).
definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Offres — Manzi-mfa' })
// Sans session (déconnexion dans un autre onglet), retour à /login.
useSessionGuard()

const route = useRoute()
const type = computed(() => parseTypeFilter(route.query.type))
const { offers, status, load } = useJobOffers()

watch(type, value => void load(value), { immediate: true })

function selectType(value: JobOfferType | null) {
  void navigateTo({ query: value ? { type: value } : {} }, { replace: true })
}
</script>

<template>
  <JobsOfferList
    :offers="offers"
    :status="status"
    :type="type"
    @update:type="selectType"
    @retry="load(type)"
  />
</template>
