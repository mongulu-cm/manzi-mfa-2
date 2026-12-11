<script setup lang="ts">
defineProps<{ headingId: string, title: string, description?: string }>()
</script>

<template>
  <header class="space-y-1">
    <h2
      :id="headingId"
      tabindex="-1"
      class="m-0 font-display text-2xl leading-tight font-bold text-balance text-default sm:text-3xl"
    >
      {{ title }}
    </h2>
    <p
      v-if="description"
      class="max-w-prose text-pretty text-muted"
    >
      {{ description }}
    </p>
  </header>
</template>
