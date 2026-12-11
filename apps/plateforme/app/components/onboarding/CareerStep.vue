<script setup lang="ts">
import type { ProfileCompletionInput } from '../../../../../layers/mongulu/app/types/profile'
import { ONBOARDING_FIELDS } from '../../utils/profile-draft'
import ProfileVisibility from './ProfileVisibility.vue'
import StepForm from './StepForm.vue'

defineProps<{ headingId: string }>()
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [], back: [] }>()
</script>

<template>
  <StepForm
    :state="model"
    :fields="ONBOARDING_FIELDS.parcours"
    title="Parcours"
    description="Ces informations servent à la mise en relation entre mentors et mentorés."
    :heading-id="headingId"
    submit-label="Continuer vers les compétences"
    @next="$emit('next')"
    @back="$emit('back')"
  >
    <UFormField
      name="headline"
      label="Métier"
      help="Par exemple, développeuse web ou étudiant en informatique."
      required
    >
      <UInput
        v-model="model.headline"
        icon="i-lucide-briefcase"
        autocomplete="organization-title"
        maxlength="120"
        class="w-full"
        :ui="{ base: 'min-h-11' }"
      />
    </UFormField>
    <div class="grid gap-5 sm:grid-cols-2">
      <UFormField
        name="yearsOfExperience"
        label="Années d’expérience"
        :help="model.role === 'mentee' ? 'Indiquez 0 si vous débutez.' : 'Expérience professionnelle dans la tech.'"
        required
      >
        <UInputNumber
          :model-value="model.yearsOfExperience"
          :min="0"
          :max="70"
          :step="1"
          :increment="false"
          :decrement="false"
          class="w-full"
          :ui="{ base: 'min-h-11' }"
          @update:model-value="model.yearsOfExperience = $event ?? null"
        />
      </UFormField>
      <UFormField
        name="companyOrSchool"
        label="Entreprise ou école"
        required
      >
        <UInput
          v-model="model.companyOrSchool"
          icon="i-lucide-building-2"
          autocomplete="organization"
          maxlength="120"
          class="w-full"
          :ui="{ base: 'min-h-11' }"
        />
      </UFormField>
    </div>
    <UFormField
      name="linkedinUrl"
      label="Profil LinkedIn"
      hint="Facultatif"
      help="Indiquez l’adresse complète de votre profil, avec https://."
    >
      <UInput
        v-model="model.linkedinUrl"
        icon="i-lucide-link"
        autocomplete="url"
        inputmode="url"
        class="w-full"
        :ui="{ base: 'min-h-11' }"
      />
    </UFormField>
    <div class="border-t border-(--mongulu-divider) pt-4">
      <ProfileVisibility :role="model.role" />
    </div>
  </StepForm>
</template>
