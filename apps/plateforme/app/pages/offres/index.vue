<script setup lang="ts">
import { parseTypeFilter } from '../../utils/job-board'
import type { JobOfferType } from '../../utils/job-offers'

// Job Board réservé aux membres connectés au lancement (décision produit F-009).
definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Offres — Manzi-mfa' })

const route = useRoute()
const type = computed(() => parseTypeFilter(route.query.type))
const { offers, status, load } = useJobOffers()
const listFocus = useJobListFocus()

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
    :focus="listFocus?.path === '/offres' ? listFocus : null"
    @update:type="selectType"
    @retry="load(type)"
    @focus-restored="listFocus = null"
  />
</template>
