<script setup lang="ts">
import { MAX_PROFILE_SKILLS, type ProfileCompletionInput } from '../../../../../layers/mongulu/app/types/profile'
import { ONBOARDING_FIELDS } from '../../utils/profile-draft'
import { groupSkills, type TechSkill } from '../../utils/profile'
import SkillChoices from './SkillChoices.vue'
import StepForm from './StepForm.vue'

const props = withDefaults(defineProps<{
  headingId: string
  skills: TechSkill[]
  status: 'idle' | 'loading' | 'ready' | 'error'
  saving?: boolean
  saveError?: string
}>(), { saving: false, saveError: '' })
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [], back: [], retry: [], skip: [] }>()

const groups = computed(() => groupSkills(props.skills).map(group => ({
  value: group.category,
  label: group.label,
  items: group.skills.map(skill => ({ label: skill.label, value: skill.slug })),
})))
const knownSkills = computed(() => (props.status === 'ready' ? new Set(props.skills.map(skill => skill.slug)) : undefined))
const selectedLabels = computed(() => props.skills.filter(skill => model.value.skills.includes(skill.slug)).map(skill => skill.label))
const selectionStatus = computed(() => {
  const count = model.value.skills.length
  if (count === 0) return 'Aucune technologie sélectionnée.'
  if (count === 1) return `1 technologie sélectionnée sur ${MAX_PROFILE_SKILLS}.`
  return `${count} technologies sélectionnées sur ${MAX_PROFILE_SKILLS}.`
})

watch(knownSkills, (catalog) => {
  if (catalog && model.value.skills.some(slug => !catalog.has(slug))) {
    model.value.skills = model.value.skills.filter(slug => catalog.has(slug))
  }
}, { immediate: true })

const suggestion = `mailto:collectif@mongulu.cm?subject=${encodeURIComponent('Manzi-mfa : technologie à ajouter')}`
</script>

<template>
  <StepForm
    :state="model"
    :fields="ONBOARDING_FIELDS.expertise"
    title="Compétences et technologies"
    description="Cette étape est facultative. Ajoutez les technologies que vous utilisez ou apprenez."
    :heading-id="headingId"
    submit-label="Finaliser mon profil"
    :loading="saving"
    :known-skills="knownSkills"
    @next="$emit('next')"
    @back="$emit('back')"
  >
    <template #before>
      <div class="flex flex-wrap items-center gap-3">
        <UButton
          type="button"
          label="Passer cette étape"
          color="neutral"
          variant="outline"
          size="lg"
          :disabled="saving"
          @click="$emit('skip')"
        />
        <p
          v-if="saving"
          role="status"
          class="text-sm text-muted"
        >
          Enregistrement du profil…
        </p>
      </div>
    </template>
    <p
      v-if="status === 'loading' || status === 'idle'"
      role="status"
    >
      Chargement des technologies…
    </p>
    <template v-else-if="status === 'error'">
      <UAlert
        role="alert"
        color="error"
        variant="soft"
        title="La liste des technologies est indisponible."
        description="Vous pouvez réessayer ou passer cette étape."
      />
      <UButton
        type="button"
        label="Réessayer"
        variant="outline"
        :disabled="saving"
        @click="$emit('retry')"
      />
    </template>
    <p
      v-else-if="!groups.length"
      role="status"
    >
      Le référentiel est vide. Vous pouvez passer cette étape.
    </p>
    <SkillChoices
      v-else
      v-model="model.skills"
      :groups="groups"
      :saving="saving"
      :max-selections="MAX_PROFILE_SKILLS"
      search-label="Rechercher une technologie"
    />
    <p
      role="status"
      class="text-sm text-muted"
    >
      {{ selectionStatus }}
    </p>
    <ul
      v-if="selectedLabels.length"
      aria-label="Technologies sélectionnées"
      class="m-0 flex list-none flex-wrap gap-2 p-0"
    >
      <li
        v-for="label in selectedLabels"
        :key="label"
        class="rounded-full bg-elevated px-3 py-1 text-sm break-all"
      >
        {{ label }}
      </li>
    </ul>
    <ULink
      :to="suggestion"
      class="inline-flex min-h-11 items-center text-sm text-primary underline"
    >
      Proposer une technologie au collectif
    </ULink>
    <template #after>
      <UAlert
        v-if="saveError"
        role="alert"
        color="error"
        variant="soft"
        :title="saveError"
      />
    </template>
  </StepForm>
</template>
