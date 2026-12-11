<script setup lang="ts">
import { canPublishJobOffers } from '../utils/job-offers'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Mes offres — Manzi-mfa' })

const auth = useAuth()
const authorId = computed(() => auth.state.user?.id ?? null)
const allowed = computed(() => canPublishJobOffers(auth.state.profile))
const { offers, status, load } = useOwnJobOffers()
const listFocus = useJobListFocus()

watch(authorId, id => void load(id), { immediate: true })
</script>

<template>
  <JobsOfferList
    own
    :can-publish="allowed"
    :offers="offers"
    :status="status"
    :focus="listFocus?.path === '/mes-offres' ? listFocus : null"
    @retry="load(authorId)"
    @focus-restored="listFocus = null"
  />
</template>
