<script setup lang="ts">
// États partagés liste et détail : chargement (squelettes) ou erreur avec nouvel essai.
defineProps<{
  status: 'loading' | 'error'
  loadingLabel: string
  errorMessage: string
  skeletons: string[]
  loadingClass?: string
}>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div
    v-if="status === 'loading'"
    aria-busy="true"
    :class="loadingClass"
  >
    <slot name="title" />
    <span
      role="status"
      class="sr-only"
    >{{ loadingLabel }}</span>
    <USkeleton
      v-for="(classes, index) in skeletons"
      :key="index"
      aria-hidden="true"
      :class="classes"
    />
  </div>
  <div
    v-else
    class="max-w-xl space-y-4"
  >
    <slot name="title" />
    <UAlert
      role="alert"
      color="error"
      variant="soft"
      :title="errorMessage"
    />
    <UButton
      label="Réessayer"
      class="min-h-11"
      @click="emit('retry')"
    />
  </div>
</template>
