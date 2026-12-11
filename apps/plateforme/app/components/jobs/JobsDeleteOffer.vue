<script setup lang="ts">
// Suppression d'une offre par son auteur (RLS de F-010), avec confirmation explicite.
const props = defineProps<{
  title: string
  busy?: boolean
  error?: string | null
}>()
const emit = defineEmits<{ delete: [] }>()

const confirming = ref(false)
const confirmLabel = computed(() => `Confirmer la suppression de « ${props.title} »`)
// Le focus suit l'élément affiché à la place de celui qui disparaît (clavier, lecteur d'écran).
const section = ref<HTMLElement | null>(null)

function focusIn(selector: string) {
  void nextTick(() => section.value?.querySelector<HTMLElement>(selector)?.focus())
}
function ask() {
  confirming.value = true
  focusIn('[data-focus="cancel"]')
}
function cancel() {
  confirming.value = false
  focusIn('[data-focus="trigger"]')
}
function confirm() {
  confirming.value = false
  emit('delete')
  focusIn('h2')
}
watch(() => props.error, (error) => {
  if (error) focusIn('[role="alert"]')
})
</script>

<template>
  <section
    ref="section"
    aria-labelledby="job-offer-owner"
    class="space-y-3 rounded-2xl border border-(--mongulu-divider) bg-white p-4"
  >
    <h2
      id="job-offer-owner"
      tabindex="-1"
      class="m-0 font-display text-xl font-bold"
    >
      Votre offre
    </h2>
    <p class="m-0 text-sm text-pretty text-muted">
      Vous pouvez supprimer définitivement cette offre.
    </p>
    <UAlert
      v-if="error"
      role="alert"
      tabindex="-1"
      color="error"
      variant="soft"
      :title="error"
    />
    <div
      v-if="confirming"
      role="group"
      :aria-label="confirmLabel"
      class="flex flex-col gap-3 sm:flex-row sm:flex-wrap"
      @keydown.esc.stop.prevent="cancel"
    >
      <p class="m-0 basis-full text-sm font-semibold">
        Supprimer définitivement cette offre ?
      </p>
      <UButton
        label="Annuler"
        data-focus="cancel"
        color="neutral"
        variant="outline"
        class="min-h-11"
        @click="cancel"
      />
      <UButton
        label="Oui, supprimer"
        color="error"
        class="min-h-11"
        @click="confirm"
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
      data-focus="trigger"
      @click="ask"
    />
  </section>
</template>
