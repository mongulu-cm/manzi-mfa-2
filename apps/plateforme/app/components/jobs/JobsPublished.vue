<script setup lang="ts">
import { publishedAgo, publishedDate } from '../../utils/job-board'

const props = defineProps<{ createdAt: string, prefix?: string }>()
const ago = computed(() => publishedAgo(props.createdAt))
// « Publiée il y a 2 jours » dans le détail, « Il y a 2 jours » sur la carte.
const label = computed(() => (props.prefix ? `${props.prefix} ${ago.value}` : ago.value.charAt(0).toUpperCase() + ago.value.slice(1)))
</script>

<template>
  <span
    v-if="ago"
    class="inline-flex items-center gap-1.5 text-sm text-muted"
  >
    <UIcon
      :name="prefix ? 'i-lucide-calendar' : 'i-lucide-clock'"
      aria-hidden="true"
      class="shrink-0"
    />
    <time
      :datetime="createdAt"
      :title="publishedDate(createdAt)"
    >{{ label }}</time>
  </span>
</template>
