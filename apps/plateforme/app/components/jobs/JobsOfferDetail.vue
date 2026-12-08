<script setup lang="ts">
import { jobBoardMessages, type JobOffer } from '../../utils/job-board'
import JobsApplyCard from './JobsApplyCard.vue'
import JobsLoadState from './JobsLoadState.vue'
import JobsPublished from './JobsPublished.vue'
import JobsTypeBadge from './JobsTypeBadge.vue'

defineProps<{
  offer: JobOffer | null
  status: 'loading' | 'ready' | 'error'
}>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="max-w-3xl space-y-6">
    <ULink
      to="/offres"
      class="inline-flex min-h-11 items-center gap-2 text-primary underline"
    >
      <UIcon
        name="i-lucide-arrow-left"
        aria-hidden="true"
      />
      Retour aux offres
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
        <h1>Offre</h1>
      </template>
    </JobsLoadState>

    <div
      v-else-if="!offer"
      class="space-y-4"
    >
      <h1>Offre indisponible</h1>
      <p class="m-0">
        {{ jobBoardMessages.notFound }} Elle a peut-être été pourvue, fermée ou retirée.
      </p>
    </div>

    <article
      v-else
      aria-labelledby="job-offer-title"
      class="space-y-6"
    >
      <header class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <JobsTypeBadge :type="offer.type" />
          <JobsPublished
            :created-at="offer.created_at"
            prefix="Publiée"
          />
        </div>
        <h1
          id="job-offer-title"
          class="m-0 break-words text-primary"
        >
          {{ offer.title }}
        </h1>
        <ul class="m-0 list-none space-y-2 p-0">
          <li class="flex items-center gap-2 break-words">
            <UIcon
              name="i-lucide-building-2"
              aria-hidden="true"
              class="shrink-0 text-muted"
            />
            <span><span class="sr-only">Entreprise : </span>{{ offer.company }}</span>
          </li>
          <li class="flex items-center gap-2 break-words">
            <UIcon
              name="i-lucide-map-pin"
              aria-hidden="true"
              class="shrink-0 text-muted"
            />
            <span><span class="sr-only">Lieu : </span>{{ offer.location }}</span>
          </li>
        </ul>
      </header>

      <section
        aria-labelledby="job-offer-description"
        class="space-y-3 rounded-2xl border border-[#D9D9D9] bg-white p-5"
      >
        <h2
          id="job-offer-description"
          class="m-0 font-display text-xl font-bold"
        >
          À propos du poste
        </h2>
        <p class="m-0 break-words whitespace-pre-line">
          {{ offer.description }}
        </p>
      </section>

      <JobsApplyCard :offer="offer" />
      <slot name="actions" />
    </article>
  </div>
</template>
