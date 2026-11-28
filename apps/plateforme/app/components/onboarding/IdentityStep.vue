<script setup lang="ts">
import type { ProfileCompletionInput } from '../../../../../layers/mongulu/app/types/profile'
import StepForm from './StepForm.vue'

defineProps<{ headingId: string }>()
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [], back: [] }>()
</script>

<template>
  <StepForm
    :state="model"
    :fields="['displayName']"
    title="Identité"
    description="Le nom qui apparaîtra sur votre profil."
    :heading-id="headingId"
    @next="$emit('next')"
    @back="$emit('back')"
  >
    <UFormField
      name="displayName"
      label="Nom"
      help="Repris de LinkedIn ; vous pouvez le modifier."
      required
    >
      <UInput
        v-model="model.displayName"
        autocomplete="name"
        maxlength="80"
        class="w-full"
      />
    </UFormField>
  </StepForm>
</template>
