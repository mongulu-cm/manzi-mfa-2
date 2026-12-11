<script setup lang="ts">
// Le layout gère la session et le chargement du profil. Ce contrôle reflète les droits en base.
const props = defineProps<{ allowed: boolean, deniedTitle: string }>()
const denied = useTemplateRef('denied')

watch(() => props.allowed, (allowed) => {
  if (!allowed) denied.value?.querySelector<HTMLElement>('[role="alert"]')?.focus()
}, { flush: 'post' })
</script>

<template>
  <div
    v-if="!allowed"
    ref="denied"
    class="space-y-4"
  >
    <UAlert
      role="alert"
      tabindex="-1"
      color="neutral"
      variant="soft"
      icon="i-lucide-lock"
      :title="deniedTitle"
    />
    <slot name="denied-actions" />
  </div>
  <slot v-else />
</template>
