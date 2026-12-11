<script setup lang="ts">
import { linkedinProfileUrl } from '../../../../../layers/mongulu/app/types/profile'
import StepHeading from './StepHeading.vue'

defineProps<{ headingId: string, saving: boolean, error: string, privacyUrl: string }>()
const url = defineModel<string>({ required: true })
const emit = defineEmits<{ submit: [], back: [], manual: [] }>()
const urlId = useId()

function validate() {
  if (linkedinProfileUrl(url.value)) return []
  return [
    { name: 'url', message: 'Saisissez l’adresse publique de votre profil LinkedIn (linkedin.com/in/…).' },
  ]
}

function focusUrl() {
  document.getElementById(urlId)?.focus()
}
</script>

<template>
  <section class="space-y-5">
    <StepHeading
      :heading-id="headingId"
      title="Importez votre profil LinkedIn"
      description="Nous transmettons le lien public à Apify pour récupérer vos postes, formations et compétences. Vous les relirez avant de créer votre profil."
    />
    <UForm
      :state="{ url }"
      :validate="validate"
      :validate-on="['blur']"
      :loading-auto="false"
      class="space-y-5"
      novalidate
      @submit="emit('submit')"
      @error="focusUrl"
    >
      <UCard :ui="{ root: 'rounded-2xl bg-default ring-(--mongulu-divider)', body: 'space-y-3 p-4 sm:p-6' }">
        <UFormField
          label="URL de votre profil LinkedIn"
          name="url"
          help="Par exemple, https://www.linkedin.com/in/votre-nom"
          :ui="{ help: 'wrap-anywhere' }"
          required
        >
          <UInput
            :id="urlId"
            v-model="url"
            type="url"
            autocomplete="url"
            required
            maxlength="500"
            :disabled="saving"
            class="w-full"
            :ui="{ base: 'min-h-11' }"
          />
        </UFormField>
        <ULink
          :to="privacyUrl"
          external
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-11 items-center text-sm text-primary underline"
        >
          Confidentialité <span class="sr-only">(nouvel onglet)</span>
        </ULink>
      </UCard>
      <UAlert
        v-if="error"
        role="alert"
        color="error"
        variant="soft"
        :title="error"
      />
      <p
        v-if="saving"
        role="status"
      >
        Préparation de votre aperçu LinkedIn…
      </p>
      <div class="flex flex-wrap gap-3">
        <UButton
          type="submit"
          label="Préparer la relecture"
          :loading="saving"
          size="lg"
        />
        <UButton
          type="button"
          label="Retour"
          color="neutral"
          variant="outline"
          :disabled="saving"
          size="lg"
          @click="$emit('back')"
        />
      </div>
    </UForm>
    <UButton
      type="button"
      label="Remplir le formulaire"
      color="neutral"
      variant="ghost"
      :disabled="saving"
      size="lg"
      @click="$emit('manual')"
    />
  </section>
</template>
