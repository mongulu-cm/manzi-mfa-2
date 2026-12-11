<script setup lang="ts">
import type { JobOfferType } from '../../utils/job-offers'
import { jobBoardMessages, jobOfferTypeLabel, type JobOffer, type OwnJobOffer } from '../../utils/job-board'
import JobsLoadState from './JobsLoadState.vue'
import JobsOfferCard from './JobsOfferCard.vue'
import JobsTypeFilter from './JobsTypeFilter.vue'

const props = withDefaults(defineProps<{
  offers: readonly (JobOffer | OwnJobOffer)[]
  status: 'loading' | 'ready' | 'error'
  type?: JobOfferType | null
  own?: boolean
  canPublish?: boolean
  focus?: { offerId?: string } | null
}>(), { type: null, focus: null })
const emit = defineEmits<{ 'update:type': [JobOfferType | null], 'retry': [], 'focus-restored': [] }>()
const title = useTemplateRef('title')
const skeletons = ['h-44 rounded-2xl', 'h-44 rounded-2xl']
const loadingLabel = computed(() => props.own ? 'Chargement de vos offres…' : 'Chargement des offres…')
const emptyLabel = computed(() => {
  if (props.own) return 'Vous n’avez encore publié aucune offre.'
  if (props.type) return `Aucune offre de type « ${jobOfferTypeLabel(props.type)} » pour le moment.`
  return 'Aucune offre active pour le moment. Revenez bientôt.'
})
const canRestoreFocus = computed(() => props.focus && (!props.focus.offerId || props.status !== 'loading'))
const focusTargetId = computed(() => props.focus?.offerId ? `job-offer-link-${props.focus.offerId}` : 'page-title')

function restoreFocus() {
  if (!canRestoreFocus.value) return
  const target = document.getElementById(focusTargetId.value) ?? title.value
  target?.focus()
  emit('focus-restored')
}

onMounted(restoreFocus)
watch(() => [props.focus, props.status], restoreFocus, { flush: 'post' })
</script>

<template>
  <section
    aria-labelledby="page-title"
    class="space-y-4 sm:space-y-6"
  >
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1
        id="page-title"
        ref="title"
        tabindex="-1"
        class="m-0"
      >
        {{ own ? 'Mes offres' : 'Offres' }}
      </h1>
      <UButton
        v-if="own && canPublish"
        to="/offres/publier"
        label="Publier une offre"
        icon="i-lucide-plus"
        size="lg"
      />
    </header>

    <JobsTypeFilter
      v-if="!own"
      :type="type"
      @update:type="emit('update:type', $event)"
    />

    <JobsLoadState
      v-if="status !== 'ready'"
      :status="status"
      :loading-label="loadingLabel"
      :error-message="own ? jobBoardMessages.own : jobBoardMessages.list"
      :skeletons="skeletons"
      loading-class="grid grid-cols-1 gap-5 sm:grid-cols-2"
      @retry="emit('retry')"
    />

    <div
      v-else-if="offers.length === 0"
      class="max-w-xl space-y-4"
    >
      <p class="m-0 text-pretty">
        {{ emptyLabel }}
      </p>
      <UButton
        v-if="!own && type"
        label="Voir toutes les offres"
        variant="outline"
        class="min-h-11"
        @click="emit('update:type', null)"
      />
    </div>

    <ul
      v-else
      class="m-0 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2"
    >
      <li
        v-for="offer in offers"
        :key="offer.id"
        class="min-w-0"
      >
        <JobsOfferCard
          :offer="offer"
          :type="type"
          :own="own"
        />
      </li>
    </ul>
  </section>
</template>
