<script setup lang="ts">
import type { FormError, FormErrorEvent } from '@nuxt/ui'
import { focusFirstFormError, toFormErrors } from '../../utils/form-errors'
import { JOB_OFFER_LIMITS, JOB_OFFER_TYPES, jobOfferBounds, jobOfferTextLength, validateJobOffer, type JobOfferInput, type JobOfferType } from '../../utils/job-offers'

const props = withDefaults(defineProps<{
  loading?: boolean
  error?: string
}>(), { loading: false, error: '' })
const model = defineModel<JobOfferInput>({ required: true })
const emit = defineEmits<{ submit: [] }>()

const card = { root: 'bg-white ring-(--mongulu-divider)', body: 'space-y-5 p-4 sm:p-8' }
const contractTypes = JOB_OFFER_TYPES.map(({ value, label }) => ({ value, label }))
const contractGroupId = useId()
const errorId = useId()
const contractRadio = {
  fieldset: 'gap-2',
  legend: 'mb-2 text-sm font-semibold',
  item: 'min-h-11 min-w-11 cursor-pointer items-center px-3 py-1.5 has-focus-visible:ring-2 has-focus-visible:ring-primary',
  base: 'ring-default',
}

const descriptionRange = `${jobOfferBounds(JOB_OFFER_LIMITS.description)}.`
const descriptionLength = computed(() => jobOfferTextLength(model.value.description))

watch(() => props.error, (error) => {
  if (error) document.getElementById(errorId)?.focus()
}, { flush: 'post' })

// Les mêmes règles que la base : une offre invalide n'est jamais envoyée.
function validate(): FormError[] {
  return toFormErrors(validateJobOffer(model.value))
}

async function focusFirstError(event: FormErrorEvent) {
  const errors = event.errors.map(error => error.name === 'type' ? { ...error, id: contractGroupId } : error)
  await nextTick()
  focusFirstFormError({ ...event, errors })
}
</script>

<template>
  <UForm
    :state="model"
    :validate="validate"
    :validate-on="['blur', 'change']"
    :disabled="loading"
    :loading-auto="false"
    class="space-y-6"
    novalidate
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
          :id="contractGroupId"
          :aria-labelledby="`${contractGroupId}-label`"
          :model-value="model.type ?? undefined"
          :items="contractTypes"
          variant="card"
          orientation="horizontal"
          :ui="contractRadio"
          required
          @update:model-value="model.type = $event as JobOfferType"
        >
          <template #legend>
            <span :id="`${contractGroupId}-label`">Type de contrat</span>
          </template>
        </URadioGroup>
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
        help="Poste entièrement à distance ? Indiquez « à distance »."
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
        :description="descriptionRange"
        :help="`${descriptionLength.toLocaleString('fr-FR')} caractères saisis`"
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
        <p class="m-0 text-pretty text-muted">
          Indiquez un lien, une adresse e-mail ou les deux.
        </p>
      </div>
      <UFormField
        name="applyUrl"
        label="Lien de candidature"
        hint="Facultatif"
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
        hint="Facultatif"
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
      title="Votre offre sera visible dès sa publication."
      description="Vous pourrez la supprimer depuis Mes offres."
    />
    <UAlert
      v-if="error"
      :id="errorId"
      role="alert"
      tabindex="-1"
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
