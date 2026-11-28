<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import type { ProfileRecord } from '../../utils/profile'

const props = withDefaults(defineProps<{
  profile: DeepReadonly<ProfileRecord>
  skillLabels?: Record<string, string>
}>(), { skillLabels: () => ({}) })

const roleLabel = computed(() => (props.profile.role === 'mentor' ? 'Mentor' : 'Mentoré'))
const experience = computed(() => {
  const years = props.profile.years_of_experience ?? 0
  if (years === 0) return 'Moins d’un an'
  return years === 1 ? '1 an' : `${years} ans`
})
const skills = computed(() => (props.profile.skills ?? []).map(slug => ({ slug, label: props.skillLabels[slug] ?? slug })))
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
        {{ profile.headline }}
      </dd>
      <dt class="font-semibold">
        Entreprise ou école
      </dt>
      <dd class="m-0 break-words">
        {{ profile.company_or_school }}
      </dd>
      <dt class="font-semibold">
        Expérience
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
  </section>
</template>
