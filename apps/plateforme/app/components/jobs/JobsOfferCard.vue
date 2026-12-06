<script setup lang="ts">
import { formatPublishedAt, jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'

const props = defineProps<{
  offer: Pick<JobOffer, 'id' | 'type' | 'title' | 'company' | 'location' | 'created_at'>
}>()

const published = computed(() => formatPublishedAt(props.offer.created_at))
</script>

<template>
  <article class="relative flex h-full flex-col gap-3 rounded-2xl border border-[#D9D9D9] bg-white p-5 transition focus-within:border-[#C8DBA8] hover:border-[#C8DBA8]">
    <UBadge
      :label="jobOfferTypeLabel(offer.type)"
      color="primary"
      variant="solid"
      class="self-start"
    />
    <h2 class="m-0 font-display text-xl font-bold break-words text-default">
      <!-- Le lien couvre toute la carte via ::after ; la cible tactile dépasse 44 px. -->
      <NuxtLink
        :to="`/offres/${offer.id}`"
        class="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary"
      >
        {{ offer.title }}
      </NuxtLink>
    </h2>
    <p class="m-0 font-semibold break-words">
      {{ offer.company }}
    </p>
    <p class="m-0 flex items-center gap-2 break-words text-muted">
      <UIcon
        name="i-lucide-map-pin"
        aria-hidden="true"
        class="shrink-0"
      />
      {{ offer.location }}
    </p>
    <p
      v-if="published"
      class="m-0 mt-auto text-sm text-muted"
    >
      {{ published }}
    </p>
  </article>
</template>
