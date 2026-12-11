<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { jobBoardMessages, jobOfferReportLink, jobOfferStatusLabels, type JobOffer } from '../../utils/job-board'
import type { JobOfferStatus } from '../../utils/job-offers'
import JobsApplyCard from './JobsApplyCard.vue'
import JobsLoadState from './JobsLoadState.vue'
import JobsPublished from './JobsPublished.vue'
import JobsTypeBadge from './JobsTypeBadge.vue'

withDefaults(defineProps<{
  offer: (JobOffer & { status?: JobOfferStatus }) | null
  status: 'loading' | 'ready' | 'error'
  backTo?: RouteLocationRaw
  own?: boolean
}>(), { backTo: '/offres' })
const emit = defineEmits<{ back: [event: MouseEvent], retry: [] }>()
</script>

<template>
  <div class="max-w-3xl space-y-6">
    <ULink
      :to="backTo"
      class="inline-flex min-h-11 items-center gap-2 text-primary underline"
      @click.exact="emit('back', $event)"
    >
      <UIcon
        name="i-lucide-arrow-left"
        aria-hidden="true"
      />
      {{ own ? 'Retour à mes offres' : 'Retour aux offres' }}
    </ULink>

    <JobsLoadState
      v-if="status !== 'ready'"
      :status="status"
      loading-label="Chargement de l’offre…"
      :error-message="jobBoardMessages.detail"
      :skeletons="['h-10 w-3/4', 'h-40']"
      loading-class="space-y-4"
      @retry="emit('retry')"
    >
      <template #title>
        <h1
          id="page-title"
          tabindex="-1"
          class="m-0"
        >
          Offre
        </h1>
      </template>
    </JobsLoadState>

    <div
      v-else-if="!offer"
      class="space-y-4"
    >
      <h1
        id="page-title"
        tabindex="-1"
        class="m-0"
      >
        Offre indisponible
      </h1>
      <p class="m-0 text-pretty">
        {{ jobBoardMessages.notFound }} Elle a peut-être été pourvue, fermée ou retirée.
      </p>
    </div>

    <article
      v-else
      aria-labelledby="page-title"
      class="space-y-6"
    >
      <header class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <JobsTypeBadge :type="offer.type" />
          <UBadge
            v-if="own && offer.status && offer.status !== 'active'"
            :label="jobOfferStatusLabels[offer.status]"
            color="neutral"
            variant="outline"
            class="rounded-full"
          />
          <JobsPublished
            :created-at="offer.created_at"
            prefix="Publiée"
          />
        </div>
        <h1
          id="page-title"
          tabindex="-1"
          class="m-0 wrap-anywhere"
        >
          {{ offer.title }}
        </h1>
        <ul class="m-0 list-none space-y-2 p-0">
          <li class="flex items-center gap-2">
            <UIcon
              name="i-lucide-building-2"
              aria-hidden="true"
              class="shrink-0 text-muted"
            />
            <span class="min-w-0 wrap-anywhere"><span class="sr-only">Entreprise : </span>{{ offer.company }}</span>
          </li>
          <li class="flex items-center gap-2">
            <UIcon
              name="i-lucide-map-pin"
              aria-hidden="true"
              class="shrink-0 text-muted"
            />
            <span class="min-w-0 wrap-anywhere"><span class="sr-only">Lieu : </span>{{ offer.location }}</span>
          </li>
        </ul>
      </header>

      <section
        aria-labelledby="job-offer-description"
        class="space-y-3 rounded-2xl border border-(--mongulu-divider) bg-white p-4"
      >
        <h2
          id="job-offer-description"
          class="m-0 font-display text-xl font-bold"
        >
          À propos du poste
        </h2>
        <p class="m-0 wrap-anywhere whitespace-pre-line">
          {{ offer.description }}
        </p>
      </section>

      <JobsApplyCard
        v-if="!offer.status || offer.status === 'active'"
        :offer="offer"
      />
      <ULink
        :to="jobOfferReportLink(offer)"
        class="inline-flex min-h-11 items-center gap-2 text-primary underline"
      >
        <UIcon
          name="i-lucide-flag"
          aria-hidden="true"
        />
        Signaler cette offre
      </ULink>
      <slot name="actions" />
    </article>
  </div>
</template>
