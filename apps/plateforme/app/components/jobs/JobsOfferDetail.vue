<script setup lang="ts">
import { formatPublishedAt, jobBoardMessages, jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'
import JobsApplyCard from './JobsApplyCard.vue'
import JobsLoadState from './JobsLoadState.vue'

const props = defineProps<{
  offer: JobOffer | null
  status: 'loading' | 'ready' | 'error'
}>()
const emit = defineEmits<{ retry: [] }>()

const published = computed(() => (props.offer ? formatPublishedAt(props.offer.created_at) : ''))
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
      Toutes les offres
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
      <template #error-title>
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
      <header class="space-y-3">
        <UBadge
          :label="jobOfferTypeLabel(offer.type)"
          color="primary"
          variant="solid"
        />
        <h1
          id="job-offer-title"
          class="m-0 break-words"
        >
          {{ offer.title }}
        </h1>
        <p class="m-0 text-lg font-semibold break-words">
          {{ offer.company }}
        </p>
        <p class="m-0 flex items-center gap-2 break-words">
          <UIcon
            name="i-lucide-map-pin"
            aria-hidden="true"
            class="shrink-0"
          />
          <span><span class="sr-only">Lieu : </span>{{ offer.location }}</span>
        </p>
        <p
          v-if="published"
          class="m-0 text-sm text-muted"
        >
          {{ published }}
        </p>
      </header>

      <section aria-labelledby="job-offer-description">
        <h2
          id="job-offer-description"
          class="font-display text-xl font-bold"
        >
          Description
        </h2>
        <p class="m-0 break-words whitespace-pre-line">
          {{ offer.description }}
        </p>
      </section>

      <JobsApplyCard :offer="offer" />
    </article>
  </div>
</template>
