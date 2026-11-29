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
    :fields="['headline', 'yearsOfExperience', 'companyOrSchool', 'linkedinUrl']"
    title="Parcours"
    description="Votre parcours professionnel aide à proposer les bonnes mises en relation."
    :heading-id="headingId"
    submit-label="Continuer vers l’expertise"
    @next="$emit('next')"
    @back="$emit('back')"
  >
    <UFormField
      name="headline"
      label="Métier"
      help="Ex. : Développeur Fullstack, Étudiant en informatique, Data Analyst."
      required
    >
      <UInput
        v-model="model.headline"
        icon="i-lucide-briefcase"
        autocomplete="organization-title"
        maxlength="120"
        class="w-full"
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
          v-model="model.yearsOfExperience"
          :min="0"
          :max="70"
          :step="1"
          class="w-full"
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
        />
      </UFormField>
    </div>
    <UFormField
      name="linkedinUrl"
      label="Profil LinkedIn"
      hint="Facultatif"
      help="Adresse complète, par exemple https://www.linkedin.com/in/votre-nom"
    >
      <UInput
        v-model="model.linkedinUrl"
        icon="i-lucide-link"
        autocomplete="url"
        inputmode="url"
        class="w-full"
      />
    </UFormField>
    <UAlert
      icon="i-lucide-info"
      color="neutral"
      variant="soft"
      description="Ces informations servent à la mise en relation. Les membres connectés peuvent voir le profil complet d’un mentor actif. Votre e-mail et votre lien LinkedIn restent privés, tout comme le profil d’un mentoré."
    />
  </StepForm>
</template>
