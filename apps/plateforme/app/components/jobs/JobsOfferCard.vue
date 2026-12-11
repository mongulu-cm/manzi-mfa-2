<script setup lang="ts">
import { jobOfferLink, jobOfferStatusLabels, type JobOffer } from '../../utils/job-board'
import type { JobOfferStatus, JobOfferType } from '../../utils/job-offers'
import JobsPublished from './JobsPublished.vue'
import JobsTypeBadge from './JobsTypeBadge.vue'

withDefaults(defineProps<{
  offer: Pick<JobOffer, 'id' | 'type' | 'title' | 'company' | 'location' | 'created_at'> & { status?: JobOfferStatus }
  type?: JobOfferType | null
  own?: boolean
}>(), { type: null, own: false })
</script>

<template>
  <article
    :aria-labelledby="`job-offer-${offer.id}`"
    class="flex h-full min-w-0 flex-col gap-3 rounded-2xl border border-(--mongulu-divider) bg-white p-4 transition focus-within:border-primary hover:border-primary"
  >
    <div class="flex flex-wrap items-center gap-3">
      <JobsTypeBadge :type="offer.type" />
      <UBadge
        v-if="own && offer.status"
        :label="jobOfferStatusLabels[offer.status]"
        color="neutral"
        variant="outline"
        class="rounded-full"
      />
      <JobsPublished :created-at="offer.created_at" />
    </div>
    <h2
      :id="`job-offer-${offer.id}`"
      class="m-0 font-display text-xl font-bold wrap-anywhere text-default"
    >
      {{ offer.title }}
    </h2>
    <p class="m-0 flex items-center gap-2">
      <UIcon
        name="i-lucide-building-2"
        aria-hidden="true"
        class="shrink-0 text-muted"
      />
      <span class="min-w-0 wrap-anywhere"><span class="sr-only">Entreprise : </span>{{ offer.company }}</span>
    </p>
    <p class="m-0 flex items-center gap-2">
      <UIcon
        name="i-lucide-map-pin"
        aria-hidden="true"
        class="shrink-0 text-muted"
      />
      <span class="min-w-0 wrap-anywhere"><span class="sr-only">Lieu : </span>{{ offer.location }}</span>
    </p>
    <UButton
      :id="`job-offer-link-${offer.id}`"
      :to="jobOfferLink(offer.id, type, own)"
      label="Voir l’offre"
      :aria-label="`Voir l’offre : ${offer.title}`"
      block
      size="lg"
      class="mt-auto min-h-11 rounded-full"
    />
  </article>
</template>
