<script setup lang="ts">
import type { ProfileCompletionInput } from '../../../../../layers/mongulu/app/types/profile'
import { ONBOARDING_STEPS, type OnboardingStep } from '../../utils/profile-draft'

const props = defineProps<{ step: OnboardingStep, headingId: string, saving: boolean, saveError: string }>()
const model = defineModel<ProfileCompletionInput>({ required: true })
defineEmits<{ next: [], back: [], finish: [] }>()

const formSteps = ONBOARDING_STEPS.slice(1)
const { skills, status, load, retry } = useTechSkills()
watch(() => props.step, (step) => {
  if (step === 'expertise') void load()
}, { immediate: true })
</script>

<template>
  <OnboardingStepIndicator
    :steps="formSteps"
    :current="step"
  />
  <OnboardingIdentityStep
    v-if="step === 'identite'"
    v-model="model"
    :heading-id="headingId"
    @next="$emit('next')"
    @back="$emit('back')"
  />
  <OnboardingCareerStep
    v-else-if="step === 'parcours'"
    v-model="model"
    :heading-id="headingId"
    @next="$emit('next')"
    @back="$emit('back')"
  />
  <OnboardingExpertiseStep
    v-else
    v-model="model"
    :heading-id="headingId"
    :skills="skills"
    :status="status"
    :saving="saving"
    :save-error="saveError"
    @next="$emit('finish')"
    @back="$emit('back')"
    @retry="retry"
  />
</template>
