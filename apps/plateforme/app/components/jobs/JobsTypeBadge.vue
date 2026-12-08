<script setup lang="ts">
import type { JobOfferType } from '../../utils/job-offers'
import { jobOfferTypeLabel } from '../../utils/job-board'

defineProps<{ type: JobOfferType }>()
</script>

<template>
  <!-- Status Badge de DESIGN.md : Sage Glass et vert foncé (contraste ≈ 8:1). -->
  <span class="inline-flex items-center rounded-2xl bg-[#E6F0D6] px-3 py-1 text-xs font-semibold text-[#3D4D1A]">
    {{ jobOfferTypeLabel(type) }}
  </span>
</template>
