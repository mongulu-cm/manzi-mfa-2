<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import type { LinkedInDetails } from '../../../shared/types/linkedin-review'

const props = withDefaults(defineProps<{ details: DeepReadonly<LinkedInDetails>, heading?: 'h2' | 'h3' }>(), { heading: 'h2' })
const subheading = computed(() => props.heading === 'h2' ? 'h3' : 'h4')
const headingId = useId()

const months: Record<string, string> = {
  jan: 'janv.', feb: 'févr.', mar: 'mars', apr: 'avr.', may: 'mai', jun: 'juin',
  jul: 'juil.', aug: 'août', sep: 'sept.', oct: 'oct.', nov: 'nov.', dec: 'déc.',
}

function localDate(date: string | null) {
  if (date === 'Present') return 'Aujourd’hui'
  return date?.replace(/^([a-z]{3})[a-z]*\s+(\d{4})$/i, (text, month: string, year: string) => {
    const localized = months[month.toLowerCase()]
    return localized ? `${localized} ${year}` : text
  })
}

function period(start: string | null, end: string | null) {
  return [localDate(start), localDate(end)].filter(Boolean).join(' – ')
}

const sections = computed(() => [
  {
    title: 'Postes',
    entries: (props.details.experience ?? []).map(job => ({
      title: [job.title, job.company].filter(Boolean).join(' — '),
      period: period(job.start, job.end),
    })),
  },
  {
    title: 'Formations',
    entries: (props.details.education ?? []).map(course => ({
      title: [course.school, course.degree, course.field].filter(Boolean).join(' — '),
      period: period(course.start, course.end),
    })),
  },
].filter(section => section.entries.length))

const importedValues = computed(() => {
  const { company, school, experienceMonths } = props.details
  return [
    { label: 'Entreprise', value: company },
    { label: 'École', value: school },
    { label: 'Expérience hors études', value: experienceMonths == null ? null : `${experienceMonths} mois` },
  ].filter(field => field.value)
})
const hasContent = computed(() => sections.value.length > 0 || importedValues.value.length > 0)
</script>

<template>
  <section
    v-if="hasContent"
    :aria-labelledby="headingId"
    class="space-y-4 border-t border-(--mongulu-divider) pt-5"
  >
    <component
      :is="heading"
      :id="headingId"
      class="font-display text-2xl font-bold text-default"
    >
      Parcours importé de LinkedIn
    </component>
    <dl
      v-if="importedValues.length"
      class="grid gap-x-8 gap-y-3 sm:grid-cols-2"
    >
      <div
        v-for="field in importedValues"
        :key="field.label"
      >
        <dt class="text-sm font-semibold text-muted">
          {{ field.label }}
        </dt>
        <dd class="wrap-anywhere">
          {{ field.value }}
        </dd>
      </div>
    </dl>
    <div
      v-for="section in sections"
      :key="section.title"
      class="space-y-2"
    >
      <component
        :is="subheading"
        class="font-semibold"
      >
        {{ section.title }}
      </component>
      <ul class="list-disc space-y-2 ps-5">
        <li
          v-for="(entry, index) in section.entries"
          :key="index"
          class="wrap-anywhere"
        >
          <div>{{ entry.title }}</div>
          <div
            v-if="entry.period"
            class="text-sm text-muted"
          >
            {{ entry.period }}
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
