<script setup lang="ts">
import type { ProfileCompletionInput } from '../../../../../layers/mongulu/app/types/profile'
import { ONBOARDING_FIELDS } from '../../utils/profile-draft'
import StepForm from './StepForm.vue'

defineProps<{ headingId: string }>()
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [], back: [] }>()
</script>

<template>
  <StepForm
    :state="model"
    :fields="ONBOARDING_FIELDS.identite"
    title="Identité"
    :heading-id="headingId"
    @next="$emit('next')"
    @back="$emit('back')"
  >
    <UFormField
      name="displayName"
      label="Nom"
      help="Ce nom apparaît sur votre profil."
      required
    >
      <UInput
        v-model="model.displayName"
        autocomplete="name"
        maxlength="80"
        class="w-full"
        :ui="{ base: 'min-h-11' }"
      />
    </UFormField>
  </StepForm>
</template>
