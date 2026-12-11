<script setup lang="ts">
import type { ProfileCompletionInput, UserRole } from '../../../../../layers/mongulu/app/types/profile'
import { ONBOARDING_FIELDS } from '../../utils/profile-draft'
import StepForm from './StepForm.vue'

defineProps<{ headingId: string }>()
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [] }>()

const roles = [
  {
    value: 'mentee',
    label: 'Je cherche un mentor',
    description: 'Échangez avec un professionnel de la tech pour avancer dans votre parcours.',
  },
  {
    value: 'mentor',
    label: 'Je souhaite devenir mentor',
    description: 'Partagez votre expérience et accompagnez une personne dans la tech.',
  },
]
</script>

<template>
  <StepForm
    :state="model"
    :fields="ONBOARDING_FIELDS.role"
    title="Comment souhaitez-vous utiliser Manzi-mfa ?"
    description="Choisissez votre rôle, puis la façon de renseigner votre profil."
    :heading-id="headingId"
    :show-back="false"
    @next="$emit('next')"
  >
    <UFormField
      name="role"
      required
    >
      <URadioGroup
        :model-value="model.role ?? undefined"
        legend="Votre rôle"
        :items="roles"
        variant="card"
        :ui="{ fieldset: 'grid gap-3 sm:grid-cols-2', legend: 'sr-only', item: 'bg-default min-h-11', label: 'font-semibold text-default', description: 'text-toned text-pretty' }"
        @update:model-value="model.role = $event as UserRole"
      />
    </UFormField>
  </StepForm>
</template>
