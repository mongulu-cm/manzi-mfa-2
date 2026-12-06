<script setup lang="ts">
import type { FormError, FormErrorEvent } from '@nuxt/ui'
import { JOB_OFFER_LIMITS, JOB_OFFER_TYPES, validateJobOffer, type JobOfferInput, type JobOfferType } from '../../utils/job-offers'

withDefaults(defineProps<{
  loading?: boolean
  error?: string
}>(), { loading: false, error: '' })
const model = defineModel<JobOfferInput>({ required: true })
const emit = defineEmits<{ submit: [] }>()

const descriptionLength = computed(() => Array.from(model.value.description.trim()).length)

// Les mêmes règles que la base : une offre invalide n'est jamais envoyée.
function validate(): FormError[] {
  return Object.entries(validateJobOffer(model.value)).map(([name, message]) => ({ name, message }))
}

function focusFirstError(event: FormErrorEvent) {
  const id = event.errors.find(error => error.id)?.id
  if (id) document.getElementById(id)?.focus()
}
</script>

<template>
  <UForm
    :state="model"
    :validate="validate"
    :validate-on="['blur']"
    :loading-auto="false"
    class="space-y-6"
    @submit="emit('submit')"
    @error="focusFirstError"
  >
    <UCard :ui="{ root: 'bg-white ring-(--mongulu-divider)', body: 'space-y-5 p-5 sm:p-8' }">
      <UFormField
        name="type"
        required
      >
        <URadioGroup
          :model-value="model.type ?? undefined"
          legend="Type d’offre"
          :items="[...JOB_OFFER_TYPES]"
          variant="card"
          :ui="{ fieldset: 'grid gap-3 sm:grid-cols-3', legend: 'mb-2 font-semibold text-default', item: 'bg-white min-h-11', label: 'font-semibold text-default' }"
          @update:model-value="model.type = $event as JobOfferType"
        />
      </UFormField>
      <UFormField
        name="title"
        label="Intitulé du poste"
        help="Ex. : Développeur·se Vue.js, Stage Data Analyst."
        required
      >
        <UInput
          v-model="model.title"
          icon="i-lucide-briefcase"
          :maxlength="JOB_OFFER_LIMITS.title[1]"
          class="w-full"
        />
      </UFormField>
      <div class="grid gap-5 sm:grid-cols-2">
        <UFormField
          name="company"
          label="Entreprise"
          required
        >
          <UInput
            v-model="model.company"
            icon="i-lucide-building-2"
            autocomplete="organization"
            :maxlength="JOB_OFFER_LIMITS.company[1]"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="location"
          label="Lieu"
          help="Ville, pays ou « à distance »."
          required
        >
          <UInput
            v-model="model.location"
            icon="i-lucide-map-pin"
            :maxlength="JOB_OFFER_LIMITS.location[1]"
            class="w-full"
          />
        </UFormField>
      </div>
      <UFormField
        name="description"
        label="Description"
        :help="`Missions, profil recherché, conditions. ${descriptionLength} / ${JOB_OFFER_LIMITS.description[1]} caractères.`"
        required
      >
        <UTextarea
          v-model="model.description"
          :rows="8"
          autoresize
          :maxlength="JOB_OFFER_LIMITS.description[1]"
          class="w-full"
        />
      </UFormField>
    </UCard>
    <UCard :ui="{ root: 'bg-white ring-(--mongulu-divider)', body: 'space-y-5 p-5 sm:p-8' }">
      <div class="space-y-1">
        <h2 class="m-0 text-lg font-semibold text-default">
          Candidater
        </h2>
        <p class="m-0 text-muted">
          Renseignez au moins un lien ou une adresse e-mail.
        </p>
      </div>
      <UFormField
        name="applyUrl"
        label="Lien de candidature"
        hint="Facultatif si une adresse e-mail est indiquée"
      >
        <UInput
          v-model="model.applyUrl"
          icon="i-lucide-link"
          type="url"
          inputmode="url"
          autocomplete="url"
          placeholder="https://"
          :maxlength="JOB_OFFER_LIMITS.applyUrl[1]"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="applyEmail"
        label="Adresse e-mail de candidature"
        hint="Facultatif si un lien est indiqué"
      >
        <UInput
          v-model="model.applyEmail"
          icon="i-lucide-mail"
          type="email"
          inputmode="email"
          autocomplete="email"
          :maxlength="JOB_OFFER_LIMITS.applyEmail[1]"
          class="w-full"
        />
      </UFormField>
    </UCard>
    <UAlert
      v-if="error"
      role="alert"
      color="error"
      variant="soft"
      :title="error"
    />
    <div class="flex justify-end">
      <UButton
        type="submit"
        label="Publier l’offre"
        trailing-icon="i-lucide-send"
        :loading="loading"
        :disabled="loading"
        class="min-h-11"
      />
    </div>
  </UForm>
</template>
