<script setup lang="ts">
const props = defineProps<{ steps: readonly { id: string, title: string }[], current: string }>()
const currentIndex = computed(() => props.steps.findIndex(step => step.id === props.current))
</script>

<template>
  <nav aria-label="Progression de la création du profil">
    <p class="mb-3 text-center text-sm font-semibold text-muted">
      Étape {{ currentIndex + 1 }} sur {{ steps.length }} — {{ steps[currentIndex]?.title }}
    </p>
    <ol
      class="m-0 grid list-none p-0"
      :style="{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }"
    >
      <li
        v-for="(step, index) in steps"
        :key="step.id"
        class="flex flex-col items-center gap-1 text-center text-xs sm:text-sm"
        :aria-current="index === currentIndex ? 'step' : undefined"
      >
        <span
          class="flex size-8 items-center justify-center rounded-full border-2 font-semibold"
          :class="index < currentIndex
            ? 'border-forest-500 bg-forest-500 text-white'
            : index === currentIndex ? 'border-forest-500 bg-white text-forest-700' : 'border-(--ui-border) bg-white text-muted'"
          aria-hidden="true"
        >
          <UIcon
            v-if="index < currentIndex"
            name="i-lucide-check"
          />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span :class="index === currentIndex ? 'font-semibold text-forest-700' : 'text-muted'">
          {{ step.title }}<span
            v-if="index < currentIndex"
            class="sr-only"
          > (terminée)</span>
        </span>
      </li>
    </ol>
  </nav>
</template>
