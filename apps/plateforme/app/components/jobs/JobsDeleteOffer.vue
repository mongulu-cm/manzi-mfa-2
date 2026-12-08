<script setup lang="ts">
// Suppression d'une offre publiée, réservée aux mentors (RLS de F-010), avec confirmation explicite.
const props = defineProps<{
  title: string
  busy?: boolean
  error?: string | null
}>()
const emit = defineEmits<{ delete: [] }>()

const confirming = ref(false)
const confirmLabel = computed(() => `Confirmer la suppression de « ${props.title} »`)

function confirm() {
  confirming.value = false
  emit('delete')
}
</script>

<template>
  <section
    aria-labelledby="job-offer-moderation"
    class="space-y-3 rounded-2xl border border-[#D9D9D9] bg-white p-5"
  >
    <h2
      id="job-offer-moderation"
      class="m-0 font-display text-xl font-bold"
    >
      Modération
    </h2>
    <p class="m-0 text-sm text-muted">
      En tant que mentor, vous pouvez retirer une offre du Job Board. La suppression est définitive.
    </p>
    <UAlert
      v-if="error"
      role="alert"
      color="error"
      variant="soft"
      :title="error"
    />
    <div
      v-if="confirming"
      role="group"
      :aria-label="confirmLabel"
      class="flex flex-col gap-3 sm:flex-row sm:items-center"
    >
      <p class="m-0 text-sm font-semibold">
        Supprimer définitivement cette offre ?
      </p>
      <UButton
        label="Oui, supprimer"
        color="error"
        class="min-h-11"
        @click="confirm"
      />
      <UButton
        label="Annuler"
        color="neutral"
        variant="outline"
        class="min-h-11"
        @click="confirming = false"
      />
    </div>
    <UButton
      v-else
      label="Supprimer l’offre"
      icon="i-lucide-trash-2"
      color="error"
      variant="outline"
      class="min-h-11"
      :loading="busy"
      :disabled="busy"
      @click="confirming = true"
    />
  </section>
</template>
