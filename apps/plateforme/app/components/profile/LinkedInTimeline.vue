<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import type { LinkedInDetails } from '../../utils/profile'

const props = defineProps<{ details: DeepReadonly<LinkedInDetails> }>()

function period(start: string | null, end: string | null) {
  return [start, end === 'Present' ? 'Aujourd’hui' : end].filter(Boolean).join(' – ')
}

const sections = computed(() => [
  {
    title: 'Postes LinkedIn',
    entries: props.details.experience.map(job => ({
      title: [job.title, job.company].filter(Boolean).join(' — '),
      period: period(job.start, job.end),
    })),
  },
  {
    title: 'Formations LinkedIn',
    entries: props.details.education.map(course => ({
      title: [course.school, course.degree, course.field].filter(Boolean).join(' — '),
      period: period(course.start, course.end),
    })),
  },
].filter(section => section.entries.length))
</script>

<template>
  <div
    v-for="section in sections"
    :key="section.title"
    class="space-y-2"
  >
    <h3>{{ section.title }}</h3>
    <ul class="space-y-2">
      <li
        v-for="(entry, index) in section.entries"
        :key="index"
        class="break-words"
      >
        <div>{{ entry.title }}</div>
        <div class="text-sm text-muted">
          {{ entry.period }}
        </div>
      </li>
    </ul>
  </div>
</template>
