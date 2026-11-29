<script setup lang="ts">
import type { ProfileCompletionInput } from '../../../../../layers/mongulu/app/types/profile'
import { groupSkills, profileMessages, type TechSkill } from '../../utils/profile'
import StepForm from './StepForm.vue'

const props = withDefaults(defineProps<{
  headingId: string
  skills: TechSkill[]
  status: 'idle' | 'loading' | 'ready' | 'error'
  saving?: boolean
  saveError?: string
}>(), { saving: false, saveError: '' })
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [], back: [], retry: [] }>()

const groups = computed(() => groupSkills(props.skills).map(group => ({
  ...group,
  items: group.skills.map(skill => ({ label: skill.label, value: skill.slug })),
})))
const knownSkills = computed(() => (props.status === 'ready' ? new Set(props.skills.map(skill => skill.slug)) : undefined))

watch(knownSkills, (catalog) => {
  if (catalog && model.value.skills.some(slug => !catalog.has(slug))) {
    model.value.skills = model.value.skills.filter(slug => catalog.has(slug))
  }
}, { immediate: true })

function selectedIn(slugs: readonly string[]): string[] {
  return model.value.skills.filter(slug => slugs.includes(slug))
}

// Chaque catégorie ne remplace que ses propres technologies dans la sélection globale.
function updateGroup(slugs: readonly string[], selected: unknown) {
  const kept = model.value.skills.filter(slug => !slugs.includes(slug))
  model.value.skills = [...kept, ...(selected as string[])]
}

const suggestion = 'mailto:collectif@mongulu.cm?subject=' + encodeURIComponent('Manzi-mfa : technologie à ajouter')
</script>

<template>
  <StepForm
    :state="model"
    :fields="['skills']"
    title="Expertise et stack"
    description="Sélectionnez les technologies que vous maîtrisez ou que vous apprenez. Cette étape est facultative."
    :heading-id="headingId"
    submit-label="Finaliser mon profil"
    :loading="saving"
    :known-skills="knownSkills"
    @next="$emit('next')"
    @back="$emit('back')"
  >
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
        :title="profileMessages.skills"
      />
      <UButton
        type="button"
        label="Réessayer"
        variant="outline"
        @click="$emit('retry')"
      />
    </template>
    <UFormField
      v-else
      name="skills"
    >
      <div class="space-y-6">
        <UCheckboxGroup
          v-for="group in groups"
          :key="group.category"
          :model-value="selectedIn(group.items.map(item => item.value))"
          :legend="group.label"
          :items="group.items"
          variant="card"
          orientation="horizontal"
          :ui="{ fieldset: 'flex flex-wrap gap-2', legend: 'mb-2 font-semibold text-default', item: 'min-h-11 rounded-full bg-white px-4 py-2' }"
          @update:model-value="updateGroup(group.items.map(item => item.value), $event)"
        />
      </div>
    </UFormField>
    <p class="text-sm">
      Une technologie manque ?
      <a
        :href="suggestion"
        class="underline"
      >Proposez-la au collectif</a>.
    </p>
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
