<script setup lang="ts">
import {
  validateProfileCompletion,
  type ProfileCompletionField,
  type ProfileCompletionInput,
} from '../../../../../layers/mongulu/app/types/profile'
import { focusFirstFormError, toFormErrors } from '../../utils/form-errors'
import StepHeading from './StepHeading.vue'

const props = withDefaults(defineProps<{
  state: ProfileCompletionInput
  fields: readonly ProfileCompletionField[]
  title: string
  headingId: string
  description?: string
  submitLabel?: string
  showBack?: boolean
  loading?: boolean
  knownSkills?: ReadonlySet<string>
}>(), { description: '', submitLabel: 'Continuer', showBack: true, loading: false, knownSkills: undefined })
const emit = defineEmits<{ next: [], back: [] }>()

// Les mêmes règles servent à l'étape et à l'enregistrement final.
function validate() {
  return toFormErrors(validateProfileCompletion(props.state, { fields: props.fields, knownSkills: props.knownSkills }))
}
</script>

<template>
  <UForm
    :state="state"
    :validate="validate"
    :validate-on="['blur']"
    :loading-auto="false"
    class="space-y-5"
    @submit="emit('next')"
    @error="focusFirstFormError"
  >
    <StepHeading
      :heading-id="headingId"
      :title="title"
      :description="description"
    />
    <slot name="before" />
    <UCard :ui="{ root: 'rounded-2xl bg-default ring-(--mongulu-divider)', body: 'space-y-5 p-4 sm:p-6' }">
      <slot />
    </UCard>
    <slot name="after" />
    <div
      class="flex flex-wrap items-center gap-3"
      :class="showBack ? 'justify-between' : 'justify-end'"
    >
      <UButton
        v-if="showBack"
        type="button"
        label="Retour"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="outline"
        size="lg"
        :disabled="loading"
        @click="emit('back')"
      />
      <UButton
        type="submit"
        :label="submitLabel"
        size="lg"
        :loading="loading"
        :disabled="loading"
      />
    </div>
  </UForm>
</template>
