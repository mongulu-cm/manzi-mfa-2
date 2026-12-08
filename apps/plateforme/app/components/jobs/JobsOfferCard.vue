<script setup lang="ts">
import type { JobOffer } from '../../utils/job-board'
import JobsPublished from './JobsPublished.vue'
import JobsTypeBadge from './JobsTypeBadge.vue'

defineProps<{
  offer: Pick<JobOffer, 'id' | 'type' | 'title' | 'company' | 'location' | 'created_at'>
}>()
</script>

<template>
  <article
    :aria-labelledby="`job-offer-${offer.id}`"
    class="flex h-full flex-col gap-3 rounded-2xl border border-[#D9D9D9] bg-white p-5 transition focus-within:border-[#C8DBA8] hover:border-[#C8DBA8]"
  >
    <div class="flex flex-wrap items-center gap-3">
      <JobsTypeBadge :type="offer.type" />
      <JobsPublished :created-at="offer.created_at" />
    </div>
    <h2
      :id="`job-offer-${offer.id}`"
      class="m-0 font-display text-xl font-bold break-words text-default"
    >
      {{ offer.title }}
    </h2>
    <p class="m-0 flex items-center gap-2 break-words">
      <UIcon
        name="i-lucide-building-2"
        aria-hidden="true"
        class="shrink-0 text-muted"
      />
      <span><span class="sr-only">Entreprise : </span>{{ offer.company }}</span>
    </p>
    <p class="m-0 flex items-center gap-2 break-words">
      <UIcon
        name="i-lucide-map-pin"
        aria-hidden="true"
        class="shrink-0 text-muted"
      />
      <span><span class="sr-only">Lieu : </span>{{ offer.location }}</span>
    </p>
    <UButton
      :to="`/offres/${offer.id}`"
      label="Voir l’offre"
      :aria-label="`Voir l’offre : ${offer.title}`"
      block
      class="mt-auto min-h-11 rounded-full"
    />
  </article>
</template>
