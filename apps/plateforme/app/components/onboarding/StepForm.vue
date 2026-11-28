<script setup lang="ts">
import type { FormError, FormErrorEvent } from '@nuxt/ui'
import {
  validateProfileCompletion,
  type ProfileCompletionField,
  type ProfileCompletionInput,
} from '../../../../../layers/mongulu/app/types/profile'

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
function validate(): FormError[] {
  const errors = validateProfileCompletion(props.state, { fields: props.fields, knownSkills: props.knownSkills })
  return Object.entries(errors).map(([name, message]) => ({ name, message }))
}

function focusFirstError(event: FormErrorEvent) {
  const id = event.errors.find(error => error.id)?.id
  if (id) document.getElementById(id)?.focus()
}
</script>

<template>
  <UForm
    :state="state"
    :validate="validate"
    :validate-on="['blur']"
    :loading-auto="false"
    class="space-y-6"
    @submit="emit('next')"
    @error="focusFirstError"
  >
    <header class="space-y-2 text-center">
      <h2
        :id="headingId"
        tabindex="-1"
        class="m-0 font-display text-3xl leading-tight font-bold text-default sm:text-4xl"
      >
        {{ title }}
      </h2>
      <p
        v-if="description"
        class="mx-auto text-muted"
      >
        {{ description }}
      </p>
    </header>
    <UCard :ui="{ root: 'bg-white ring-(--mongulu-divider)', body: 'space-y-5 p-5 sm:p-8' }">
      <slot />
    </UCard>
    <slot name="after" />
    <div
      class="flex flex-col-reverse gap-3 sm:flex-row"
      :class="showBack ? 'sm:justify-between' : 'sm:justify-end'"
    >
      <UButton
        v-if="showBack"
        type="button"
        label="Retour"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="outline"
        :disabled="loading"
        @click="emit('back')"
      />
      <UButton
        type="submit"
        :label="submitLabel"
        trailing-icon="i-lucide-arrow-right"
        :loading="loading"
        :disabled="loading"
      />
    </div>
  </UForm>
</template>
