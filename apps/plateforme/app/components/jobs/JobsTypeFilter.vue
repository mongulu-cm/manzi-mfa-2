<script setup lang="ts">
import { JOB_OFFER_TYPES, type JobOfferType } from '../../utils/job-offers'

defineProps<{ type: JobOfferType | null }>()
const emit = defineEmits<{ 'update:type': [JobOfferType | null] }>()

const filters: { value: JobOfferType | null, label: string }[] = [
  { value: null, label: 'Toutes' },
  ...JOB_OFFER_TYPES.map(({ value, label }) => ({ value, label })),
]
</script>

<template>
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
</template>
