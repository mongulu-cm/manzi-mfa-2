<script setup lang="ts">
import type { JobOfferType } from '../../utils/job-offers'
import { jobBoardMessages, jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'
import JobsLoadState from './JobsLoadState.vue'
import JobsOfferCard from './JobsOfferCard.vue'
import JobsTypeFilter from './JobsTypeFilter.vue'

defineProps<{
  offers: readonly JobOffer[]
  status: 'loading' | 'ready' | 'error'
  type: JobOfferType | null
}>()
const emit = defineEmits<{ 'update:type': [JobOfferType | null], 'retry': [] }>()
const skeletons = Array.from({ length: 3 }, () => 'h-44 rounded-2xl')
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
        Opportunités Tech
      </h1>
      <p class="m-0 max-w-2xl text-lg text-muted">
        Propulsez votre carrière avec des offres partagées par la communauté Manzi-mfa, du stage à l’emploi senior.
      </p>
    </div>

    <JobsTypeFilter
      :type="type"
      @update:type="emit('update:type', $event)"
    />

    <JobsLoadState
      v-if="status !== 'ready'"
      :status="status"
      loading-label="Chargement des offres…"
      :error-message="jobBoardMessages.list"
      :skeletons="skeletons"
      loading-class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      @retry="emit('retry')"
    />

    <div
      v-else-if="offers.length === 0"
      class="max-w-xl space-y-4"
    >
      <p class="m-0">
        {{ type ? `Aucune offre de type « ${jobOfferTypeLabel(type)} » pour le moment.` : 'Aucune offre active pour le moment. Revenez bientôt.' }}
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
