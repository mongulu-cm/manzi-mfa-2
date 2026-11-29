<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import type { ProfileRecord } from '../../utils/profile'

const props = withDefaults(defineProps<{
  profile: DeepReadonly<ProfileRecord>
  skillLabels?: Record<string, string>
}>(), { skillLabels: () => ({}) })

const roleLabel = computed(() => (props.profile.role === 'mentor' ? 'Mentor' : 'Mentoré'))
const experience = computed(() => {
  const imported = props.profile.linkedin_details
  if (imported && imported.experienceMonths === null) return 'Non calculable'
  if (imported && imported.experienceMonths !== null && imported.experienceMonths < 12) {
    return `${imported.experienceMonths} mois`
  }
  const years = props.profile.years_of_experience ?? 0
  if (years === 0) return 'Moins d’un an'
  return years === 1 ? '1 an' : `${years} ans`
})
const skills = computed(() => props.profile.linkedin_skills?.map(name => ({ slug: name, label: name }))
  ?? (props.profile.skills ?? []).map(slug => ({ slug, label: props.skillLabels[slug] ?? slug })))

function period(start: string | null, end: string | null) {
  return [start, end === 'Present' ? 'Aujourd’hui' : end].filter(Boolean).join(' – ')
}
</script>

<template>
  <section
    aria-labelledby="profile-summary-title"
    class="space-y-4"
  >
    <div class="flex flex-wrap items-center gap-3">
      <h2
        id="profile-summary-title"
        class="m-0 font-display text-2xl font-bold text-default"
      >
        Votre profil
      </h2>
      <UBadge
        :label="roleLabel"
        color="primary"
        variant="solid"
        size="lg"
      />
    </div>
    <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
      <dt class="font-semibold">
        Métier
      </dt>
      <dd class="m-0 break-words">
        {{ profile.headline || 'Non renseigné' }}
      </dd>
      <template v-if="profile.linkedin_details">
        <dt class="font-semibold">
          Entreprise
        </dt>
        <dd class="m-0 break-words">
          {{ profile.linkedin_details.company || 'Non renseignée' }}
        </dd>
        <dt class="font-semibold">
          École
        </dt>
        <dd class="m-0 break-words">
          {{ profile.linkedin_details.school || 'Non renseignée' }}
        </dd>
      </template>
      <template v-else>
        <dt class="font-semibold">
          Entreprise ou école
        </dt>
        <dd class="m-0 break-words">
          {{ profile.company_or_school }}
        </dd>
      </template>
      <dt class="font-semibold">
        {{ profile.linkedin_details ? 'Expérience hors études' : 'Expérience' }}
      </dt>
      <dd class="m-0">
        {{ experience }}
      </dd>
      <dt class="font-semibold">
        LinkedIn
      </dt>
      <dd class="m-0 break-all">
        <a
          v-if="profile.linkedin_url"
          :href="profile.linkedin_url"
          rel="noopener noreferrer"
          target="_blank"
        >{{ profile.linkedin_url }}<span class="sr-only"> (nouvel onglet)</span></a>
        <span
          v-else
          class="text-muted"
        >Non renseigné</span>
      </dd>
      <dt class="font-semibold">
        Stack
      </dt>
      <dd class="m-0">
        <ul
          v-if="skills.length"
          class="m-0 flex list-none flex-wrap gap-2 p-0"
        >
          <li
            v-for="skill in skills"
            :key="skill.slug"
          >
            <UBadge
              :label="skill.label"
              color="neutral"
              variant="outline"
            />
          </li>
        </ul>
        <span
          v-else
          class="text-muted"
        >Aucune technologie renseignée</span>
      </dd>
    </dl>
    <div
      v-if="profile.linkedin_details?.experience.length"
      class="space-y-2"
    >
      <h3>Postes LinkedIn</h3>
      <ul class="space-y-2">
        <li
          v-for="(job, index) in profile.linkedin_details.experience"
          :key="index"
          class="break-words"
        >
          <div>{{ [job.title, job.company].filter(Boolean).join(' — ') }}</div>
          <div class="text-sm text-muted">
            {{ period(job.start, job.end) }}
          </div>
        </li>
      </ul>
    </div>
    <div
      v-if="profile.linkedin_details?.education.length"
      class="space-y-2"
    >
      <h3>Formations LinkedIn</h3>
      <ul class="space-y-2">
        <li
          v-for="(course, index) in profile.linkedin_details.education"
          :key="index"
          class="break-words"
        >
          <div>{{ [course.school, course.degree, course.field].filter(Boolean).join(' — ') }}</div>
          <div class="text-sm text-muted">
            {{ period(course.start, course.end) }}
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
