<script setup lang="ts">
import { JOB_OFFER_TYPES, type JobOfferType } from '../../utils/job-offers'

defineProps<{ type: JobOfferType | null }>()
const emit = defineEmits<{ 'update:type': [JobOfferType | null] }>()

const filters: { value: JobOfferType | null, label: string }[] = [
  { value: null, label: 'Toutes les offres' },
  ...JOB_OFFER_TYPES.map(({ value, label }) => ({ value, label })),
]
</script>

<template>
  <!-- Pilule segmentée de la maquette : un bloc arrondi, l’option active en vert plein. -->
  <div
    role="group"
    aria-label="Filtrer par type d’offre"
    class="grid max-w-xl grid-cols-2 gap-1 rounded-[28px] border border-[#D9D9D9] bg-[#E8E4D8] p-1 min-[420px]:grid-cols-4"
  >
    <UButton
      v-for="filter in filters"
      :key="filter.label"
      :label="filter.label"
      :aria-pressed="type === filter.value"
      :color="type === filter.value ? 'primary' : 'neutral'"
      :variant="type === filter.value ? 'solid' : 'ghost'"
      class="min-h-11 justify-center rounded-full px-2 text-center leading-tight whitespace-normal"
      @click="emit('update:type', filter.value)"
    />
  </div>
</template>
