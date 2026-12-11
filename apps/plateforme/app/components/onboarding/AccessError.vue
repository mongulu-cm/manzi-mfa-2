<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{ message: string, retrying: boolean, loginTo?: RouteLocationRaw }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="space-y-3">
    <UAlert
      role="alert"
      color="error"
      variant="soft"
      :title="message"
    />
    <div class="flex flex-wrap gap-3">
      <UButton
        type="button"
        label="Réessayer"
        size="lg"
        :loading="retrying"
        @click="$emit('retry')"
      />
      <UButton
        v-if="loginTo"
        :to="loginTo"
        label="Se reconnecter"
        color="neutral"
        variant="outline"
        size="lg"
      />
    </div>
  </div>
</template>
