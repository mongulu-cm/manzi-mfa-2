<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import { profileExperienceLabel, profileLinkedInHref, type ProfileRecord } from '../../utils/profile'
import LinkedInTimeline from './LinkedInTimeline.vue'

const props = withDefaults(defineProps<{
  profile: DeepReadonly<ProfileRecord>
  email?: string
  skillLabels?: Record<string, string>
}>(), { email: undefined, skillLabels: () => ({}) })

const accountTitle = useId()
const careerTitle = useId()
const technologiesTitle = useId()
const roleLabels = { mentor: 'Mentor', mentee: 'Mentoré' }
const linkedInHref = computed(() => profileLinkedInHref(props.profile.linkedin_url))

const skills = computed(() => {
  if (props.profile.linkedin_skills) {
    return [...new Set(props.profile.linkedin_skills)].map(name => ({ slug: name, label: name }))
  }
  return [...new Set(props.profile.skills ?? [])].map(slug => ({ slug, label: props.skillLabels[slug] ?? slug }))
})
</script>

<template>
  <UCard :ui="{ root: 'rounded-2xl bg-white ring-(--mongulu-divider)', body: 'space-y-6 sm:p-6' }">
    <section :aria-labelledby="accountTitle">
      <h2
        :id="accountTitle"
        class="mb-3 font-display text-2xl font-bold text-default"
      >
        Informations du compte
      </h2>
      <dl class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div>
          <dt class="text-sm font-semibold text-muted">
            Nom
          </dt>
          <dd class="wrap-anywhere font-medium">
            {{ profile.display_name || 'Non renseigné' }}
          </dd>
        </div>
        <div>
          <dt class="text-sm font-semibold text-muted">
            Adresse e-mail
          </dt>
          <dd class="wrap-anywhere font-medium">
            {{ email || 'Adresse e-mail non disponible' }}
          </dd>
        </div>
        <div>
          <dt class="text-sm font-semibold text-muted">
            Rôle
          </dt>
          <dd class="font-medium">
            {{ profile.role ? roleLabels[profile.role] : 'Non renseigné' }}
          </dd>
        </div>
      </dl>
    </section>

    <section
      :aria-labelledby="careerTitle"
      class="border-t border-(--mongulu-divider) pt-5"
    >
      <h2
        :id="careerTitle"
        class="mb-3 font-display text-2xl font-bold text-default"
      >
        Parcours professionnel
      </h2>
      <dl class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div>
          <dt class="text-sm font-semibold text-muted">
            Métier
          </dt>
          <dd class="wrap-anywhere font-medium">
            {{ profile.headline || 'Non renseigné' }}
          </dd>
        </div>
        <div>
          <dt class="text-sm font-semibold text-muted">
            Entreprise ou école
          </dt>
          <dd class="wrap-anywhere font-medium">
            {{ profile.company_or_school || 'Non renseignée' }}
          </dd>
        </div>
        <div>
          <dt class="text-sm font-semibold text-muted">
            Expérience
          </dt>
          <dd class="font-medium">
            {{ profileExperienceLabel(profile) }}
          </dd>
        </div>
        <div>
          <dt class="text-sm font-semibold text-muted">
            LinkedIn
          </dt>
          <dd>
            <a
              v-if="linkedInHref"
              :href="linkedInHref"
              rel="noopener noreferrer"
              target="_blank"
              class="inline-flex min-h-11 items-center gap-2 rounded-sm font-semibold underline"
            >
              <span>Voir le profil LinkedIn<span class="sr-only"> (nouvel onglet)</span></span>
              <UIcon
                name="i-lucide-external-link"
                class="size-4 shrink-0"
                aria-hidden="true"
              />
            </a>
            <span v-else>Non renseigné</span>
          </dd>
        </div>
      </dl>
    </section>

    <section
      :aria-labelledby="technologiesTitle"
      class="border-t border-(--mongulu-divider) pt-5"
    >
      <h2
        :id="technologiesTitle"
        class="mb-3 font-display text-2xl font-bold text-default"
      >
        Compétences et technologies
      </h2>
      <ul
        v-if="skills.length"
        class="flex list-none flex-wrap gap-2 p-0"
      >
        <li
          v-for="skill in skills"
          :key="skill.slug"
          class="max-w-full"
        >
          <UBadge
            :label="skill.label"
            color="neutral"
            variant="soft"
            class="max-w-full"
            :ui="{ label: 'wrap-anywhere whitespace-normal' }"
          />
        </li>
      </ul>
      <p
        v-else
        class="text-muted"
      >
        Aucune technologie renseignée
      </p>
    </section>
    <LinkedInTimeline
      v-if="profile.linkedin_details"
      :details="profile.linkedin_details"
    />
  </UCard>
</template>
