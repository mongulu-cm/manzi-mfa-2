<script setup lang="ts">
import type { FormError, FormErrorEvent } from '@nuxt/ui'
import { JOB_OFFER_LIMITS, JOB_OFFER_TYPES, validateJobOffer, type JobOfferInput, type JobOfferType } from '../../utils/job-offers'

withDefaults(defineProps<{
  loading?: boolean
  error?: string
}>(), { loading: false, error: '' })
const model = defineModel<JobOfferInput>({ required: true })
const emit = defineEmits<{ submit: [] }>()

const card = { root: 'bg-white ring-(--mongulu-divider)', body: 'space-y-5 p-5 sm:p-8' }
// Boutons radio simples, comme la maquette : le libellé suffit.
const contractTypes = JOB_OFFER_TYPES.map(({ value, label }) => ({ value, label }))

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
    <UCard :ui="card">
      <h2 class="flex items-center gap-2 m-0 font-display text-xl font-bold text-default">
        <UIcon
          name="i-lucide-info"
          class="size-5 shrink-0"
          aria-hidden="true"
        />
        Informations générales
      </h2>
      <UFormField
        name="title"
        label="Titre du poste"
        required
      >
        <UInput
          v-model="model.title"
          placeholder="ex. : Développeur Fullstack Senior"
          :maxlength="JOB_OFFER_LIMITS.title[1]"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="company"
        label="Nom de l’entreprise"
        required
      >
        <UInput
          v-model="model.company"
          icon="i-lucide-building-2"
          placeholder="ex. : Tech Solutions Africa"
          autocomplete="organization"
          :maxlength="JOB_OFFER_LIMITS.company[1]"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="type"
        required
      >
        <URadioGroup
          :model-value="model.type ?? undefined"
          legend="Type de contrat"
          :items="contractTypes"
          orientation="horizontal"
          :ui="{ fieldset: 'flex flex-wrap gap-x-6 gap-y-3', legend: 'mb-2 text-sm font-medium text-default', item: 'min-h-11 items-center' }"
          @update:model-value="model.type = $event as JobOfferType"
        />
      </UFormField>
    </UCard>
    <UCard :ui="card">
      <h2 class="flex items-center gap-2 m-0 font-display text-xl font-bold text-default">
        <UIcon
          name="i-lucide-map-pin"
          class="size-5 shrink-0"
          aria-hidden="true"
        />
        Localisation
      </h2>
      <UFormField
        name="location"
        label="Ville / Pays"
        help="Indiquez « à distance » si le poste l’est entièrement."
        required
      >
        <UInput
          v-model="model.location"
          placeholder="Paris, France / Dakar, Sénégal"
          :maxlength="JOB_OFFER_LIMITS.location[1]"
          class="w-full"
        />
      </UFormField>
    </UCard>
    <UCard :ui="card">
      <h2 class="flex items-center gap-2 m-0 font-display text-xl font-bold text-default">
        <UIcon
          name="i-lucide-file-text"
          class="size-5 shrink-0"
          aria-hidden="true"
        />
        Détails de l’offre
      </h2>
      <UFormField
        name="description"
        label="Description du poste"
        :help="`${descriptionLength} / ${JOB_OFFER_LIMITS.description[1]} caractères.`"
        required
      >
        <UTextarea
          v-model="model.description"
          placeholder="Décrivez les missions, le profil recherché et les avantages…"
          :rows="8"
          autoresize
          class="w-full"
        />
      </UFormField>
    </UCard>
    <UCard :ui="card">
      <div class="space-y-1">
        <h2 class="flex items-center gap-2 m-0 font-display text-xl font-bold text-default">
          <UIcon
            name="i-lucide-send"
            class="size-5 shrink-0"
            aria-hidden="true"
          />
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
      color="neutral"
      variant="outline"
      icon="i-lucide-shield-check"
      title="Votre offre sera visible sur le Job Board après validation par un mentor."
      description="Un mentor de la communauté relit chaque offre avant sa mise en ligne."
    />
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
