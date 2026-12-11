<script setup lang="ts">
const props = defineProps<{ steps: readonly { id: string, title: string }[], current: string, showTotal: boolean }>()
const currentIndex = computed(() => props.steps.findIndex(step => step.id === props.current))
</script>

<template>
  <nav
    aria-label="Progression de la création du profil"
    class="space-y-2 border-b border-(--mongulu-divider) pb-3"
  >
    <p
      aria-hidden="true"
      class="text-sm font-semibold text-muted sm:sr-only"
    >
      Étape {{ currentIndex + 1 }}{{ showTotal ? ` sur ${steps.length}` : '' }} · {{ steps[currentIndex]?.title }}
    </p>
    <ol
      class="m-0 flex list-none gap-2 p-0 sm:gap-4"
    >
      <li
        v-for="(step, index) in steps"
        :key="step.id"
        class="flex min-w-0 flex-1 flex-col gap-2"
        :aria-current="index === currentIndex ? 'step' : undefined"
      >
        <span
          class="h-1 rounded-full"
          :class="index <= currentIndex ? 'bg-primary' : 'bg-accented'"
          aria-hidden="true"
        />
        <span
          class="sr-only min-w-0 text-sm sm:not-sr-only"
          :class="index === currentIndex ? 'font-semibold text-primary' : 'text-muted'"
        >
          <span aria-hidden="true">{{ index + 1 }}. </span>{{ step.title }}<span
            v-if="index < currentIndex"
            class="sr-only"
          > (terminée)</span>
        </span>
      </li>
    </ol>
  </nav>
</template>
