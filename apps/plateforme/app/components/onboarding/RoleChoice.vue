<script setup lang="ts">
import type { ProfileCompletionInput, UserRole } from '../../../../../layers/mongulu/app/types/profile'
import StepForm from './StepForm.vue'

defineProps<{ headingId: string }>()
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [] }>()

const roles = [
  {
    value: 'mentee',
    label: 'Je cherche un mentor',
    description: 'Accélérez votre carrière, recevez des conseils personnalisés et développez vos compétences avec un professionnel expérimenté.',
  },
  {
    value: 'mentor',
    label: 'Je souhaite devenir mentor',
    description: 'Partagez votre expertise, inspirez la prochaine génération de talents et accompagnez des parcours dans la tech.',
  },
]
</script>

<template>
  <StepForm
    :state="model"
    :fields="['role']"
    title="Comment souhaitez-vous utiliser Manzi-mfa ?"
    description="Choisissez votre rôle au sein de la communauté pour commencer votre parcours."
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
        :ui="{ fieldset: 'grid gap-4 sm:grid-cols-2', legend: 'sr-only', item: 'bg-white min-h-11', label: 'font-semibold text-default' }"
        @update:model-value="model.role = $event as UserRole"
      />
    </UFormField>
  </StepForm>
</template>
