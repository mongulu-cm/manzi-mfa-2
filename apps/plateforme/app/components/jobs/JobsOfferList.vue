<script setup lang="ts">
import { JOB_OFFER_TYPES, type JobOfferType } from '../../utils/job-offers'
import { jobBoardMessages, jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'
import JobsOfferCard from './JobsOfferCard.vue'

defineProps<{
  offers: readonly JobOffer[]
  status: 'loading' | 'ready' | 'error'
  type: JobOfferType | null
}>()
const emit = defineEmits<{ 'update:type': [JobOfferType | null], 'retry': [] }>()

const filters: { value: JobOfferType | null, label: string }[] = [
  { value: null, label: 'Toutes' },
  ...JOB_OFFER_TYPES.map(({ value, label }) => ({ value, label })),
]
</script>

<template>
  <section
    aria-labelledby="job-board-title"
    class="space-y-6"
  >
    <div class="space-y-2">
      <h1
        id="job-board-title"
        class="m-0"
      >
        Offres de la communauté
      </h1>
      <p class="m-0 text-muted">
        Emplois, stages et alternances partagés par les membres du Collectif Mongulu.
      </p>
    </div>

    <div
      role="group"
      aria-label="Filtrer par type d’offre"
      class="flex flex-wrap gap-2"
    >
      <UButton
        v-for="filter in filters"
        :key="filter.label"
        :label="filter.label"
        :aria-pressed="type === filter.value"
        :variant="type === filter.value ? 'solid' : 'outline'"
        :icon="type === filter.value ? 'i-lucide-check' : undefined"
        class="min-h-11"
        @click="emit('update:type', filter.value)"
      />
    </div>

    <div
      v-if="status === 'loading'"
      aria-busy="true"
      class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      <span
        role="status"
        class="sr-only"
      >Chargement des offres…</span>
      <USkeleton
        v-for="index in 3"
        :key="index"
        aria-hidden="true"
        class="h-44 rounded-2xl"
      />
    </div>

    <div
      v-else-if="status === 'error'"
      class="max-w-xl space-y-4"
    >
      <UAlert
        role="alert"
        color="error"
        variant="soft"
        :title="jobBoardMessages.list"
      />
      <UButton
        label="Réessayer"
        class="min-h-11"
        @click="emit('retry')"
      />
    </div>

    <div
      v-else-if="offers.length === 0"
      class="max-w-xl space-y-4"
    >
      <p
        v-if="type"
        class="m-0"
      >
        Aucune offre de type « {{ jobOfferTypeLabel(type) }} » pour le moment.
      </p>
      <p
        v-else
        class="m-0"
      >
        Aucune offre active pour le moment. Revenez bientôt.
      </p>
      <UButton
        v-if="type"
        label="Voir toutes les offres"
        variant="outline"
        class="min-h-11"
        @click="emit('update:type', null)"
      />
    </div>

    <ul
      v-else
      class="m-0 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3"
    >
      <li
        v-for="offer in offers"
        :key="offer.id"
      >
        <JobsOfferCard :offer="offer" />
      </li>
    </ul>
  </section>
</template>
