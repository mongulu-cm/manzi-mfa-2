<script setup lang="ts">
import { jobOfferLink } from '../../utils/job-board'
import type { JobOfferRecord } from '../../utils/job-offers'

defineProps<{ offer: Pick<JobOfferRecord, 'id' | 'title'> }>()

onMounted(() => document.getElementById('job-offer-published')?.focus())
</script>

<template>
  <div class="space-y-4">
    <UAlert
      id="job-offer-published"
      role="status"
      tabindex="-1"
      color="primary"
      variant="soft"
      icon="i-lucide-circle-check"
      title="Votre offre est publiée."
      :description="`« ${offer.title} » est visible par les membres.`"
      :ui="{ title: 'text-default', description: 'wrap-anywhere text-default opacity-100' }"
    />
    <div class="flex flex-wrap gap-3">
      <UButton
        :to="jobOfferLink(offer.id, null, true)"
        label="Voir mon offre"
        trailing-icon="i-lucide-arrow-right"
        size="lg"
      />
      <UButton
        to="/mes-offres"
        label="Mes offres"
        color="neutral"
        variant="outline"
        size="lg"
      />
    </div>
  </div>
</template>
