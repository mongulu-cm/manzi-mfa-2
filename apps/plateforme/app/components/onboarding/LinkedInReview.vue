<script setup lang="ts">
import type { LinkedInReviewEdits, LinkedInReviewPreview } from '../../../shared/types/linkedin-review'
import type { UserRole } from '../../../../../layers/mongulu/app/types/profile'
import { focusFirstFormError, toFormErrors } from '../../utils/form-errors'
import LinkedInTimeline from '../profile/LinkedInTimeline.vue'
import { validateLinkedInReview } from './linkedin-review'
import ProfileVisibility from './ProfileVisibility.vue'
import SkillChoices from './SkillChoices.vue'
import StepHeading from './StepHeading.vue'

const props = defineProps<{
  headingId: string
  preview: LinkedInReviewPreview
  role: UserRole
  privacyUrl: string
  saving: boolean
  expired: boolean
  error: string
}>()
const model = defineModel<LinkedInReviewEdits>({ required: true })
const emit = defineEmits<{ submit: [], back: [], manual: [], refresh: [] }>()
const retryId = 'linkedin-review-retry'

watch(() => props.saving, (saving, wasSaving) => {
  if (!saving && wasSaving && props.expired) document.getElementById(retryId)?.focus()
}, { flush: 'post' })

const importedSkills = computed(() => [{
  value: 'linkedin',
  label: 'Compétences importées',
  items: props.preview.skills.map(skill => ({ value: skill, label: skill })),
}])
const hasDetails = computed(() => {
  const { company, school, experienceMonths, experience, education } = props.preview.details
  return [company, school, experienceMonths !== null, experience.length, education.length].some(Boolean)
})

function validate() {
  return toFormErrors(validateLinkedInReview(model.value, props.preview.skills))
}

function submit() {
  if (!props.expired) emit('submit')
}
</script>

<template>
  <section class="space-y-5">
    <StepHeading
      :heading-id="headingId"
      title="Relire votre profil LinkedIn"
      description="Corrigez le métier, l’entreprise ou l’école et les années d’expérience. Choisissez les compétences à conserver."
    />
    <div
      v-if="expired"
      class="space-y-3"
    >
      <UAlert
        role="alert"
        color="error"
        variant="soft"
        title="Cet aperçu a expiré."
        description="Relancez l’import pour obtenir un aperçu à jour et confirmer votre profil. Vos corrections sont conservées ici."
      />
      <UButton
        :id="retryId"
        type="button"
        label="Relancer l’import"
        size="lg"
        :loading="saving"
        @click="emit('refresh')"
      />
      <UAlert
        v-if="error"
        role="alert"
        color="error"
        variant="soft"
        :title="error"
      />
    </div>
    <UForm
      :state="model"
      :validate="validate"
      :validate-on="['blur']"
      :loading-auto="false"
      novalidate
      class="space-y-5"
      @submit="submit"
      @error="focusFirstFormError"
    >
      <UCard :ui="{ root: 'rounded-2xl bg-default ring-(--mongulu-divider)', body: 'space-y-5 p-4 sm:p-6' }">
        <dl class="m-0">
          <dt class="text-sm font-semibold">
            Nom du compte
          </dt>
          <dd class="wrap-anywhere">
            {{ preview.displayName }}
          </dd>
        </dl>
        <UFormField
          name="headline"
          label="Métier"
          hint="Facultatif"
        >
          <UInput
            v-model="model.headline"
            autocomplete="organization-title"
            maxlength="120"
            :disabled="saving"
            :ui="{ base: 'min-h-11' }"
            class="w-full"
          />
        </UFormField>
        <div class="grid gap-5 sm:grid-cols-2">
          <UFormField
            name="companyOrSchool"
            label="Entreprise ou école"
            hint="Facultatif"
          >
            <UInput
              v-model="model.companyOrSchool"
              autocomplete="organization"
              maxlength="120"
              :disabled="saving"
              :ui="{ base: 'min-h-11' }"
              class="w-full"
            />
          </UFormField>
          <UFormField
            name="yearsOfExperience"
            label="Années d’expérience"
            hint="Facultatif"
            help="De 0 à 70, hors périodes de formation."
          >
            <UInputNumber
              :model-value="model.yearsOfExperience"
              :min="0"
              :max="70"
              :step="1"
              :increment="false"
              :decrement="false"
              :disabled="saving"
              :ui="{ base: 'min-h-11' }"
              class="w-full"
              @update:model-value="model.yearsOfExperience = $event ?? null"
            />
          </UFormField>
        </div>
        <div
          v-if="preview.skills.length"
          class="space-y-2"
        >
          <h3 class="text-base font-semibold">
            Compétences et technologies
          </h3>
          <p
            role="status"
            class="text-sm text-muted"
          >
            {{ model.skills.length }} sur {{ preview.skills.length }} à conserver.
          </p>
          <SkillChoices
            v-model="model.skills"
            :groups="importedSkills"
            :saving="saving"
            search-label="Rechercher une compétence"
          />
        </div>
        <p
          v-else
          class="text-sm text-muted"
        >
          LinkedIn n’a fourni aucune compétence.
        </p>
        <UAccordion
          v-if="hasDetails"
          :items="[{ label: 'Postes et formations importés' }]"
          :ui="{ trigger: 'min-h-11', body: 'space-y-4 wrap-anywhere' }"
        >
          <template #body>
            <p class="text-sm text-muted">
              Ces détails proviennent de LinkedIn. Pour renseigner votre parcours vous-même, utilisez le formulaire.
            </p>
            <LinkedInTimeline
              :details="preview.details"
              heading="h3"
            />
          </template>
        </UAccordion>
      </UCard>
      <section class="space-y-2">
        <h3 class="text-xl font-bold">
          Qui verra ces informations ?
        </h3>
        <ProfileVisibility :role="role" />
        <p class="text-sm text-pretty">
          Apify utilise l’adresse LinkedIn que vous avez fournie pour récupérer les informations publiques. Le détail de vos postes et formations reste dans votre espace.
        </p>
        <p class="text-sm text-pretty">
          À la confirmation, nous conservons la réponse complète d’Apify côté serveur jusqu’à la suppression de votre compte.
        </p>
        <ULink
          :to="privacyUrl"
          external
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-11 items-center text-sm text-primary underline"
        >
          Confidentialité <span class="sr-only">(nouvel onglet)</span>
        </ULink>
      </section>
      <UAlert
        v-if="error && !expired"
        role="alert"
        color="error"
        variant="soft"
        :title="error"
      />
      <p
        v-if="saving"
        role="status"
      >
        {{ expired ? 'Renouvellement de votre aperçu…' : 'Enregistrement du profil…' }}
      </p>
      <div class="flex flex-wrap items-center gap-3">
        <UButton
          type="submit"
          label="Confirmer et créer mon profil"
          size="lg"
          :loading="saving && !expired"
          :disabled="expired"
        />
        <UButton
          type="button"
          label="Modifier le lien"
          size="lg"
          color="neutral"
          variant="outline"
          :disabled="saving"
          @click="emit('back')"
        />
        <UButton
          type="button"
          label="Remplir le formulaire"
          size="lg"
          color="neutral"
          variant="ghost"
          :disabled="saving"
          @click="emit('manual')"
        />
      </div>
    </UForm>
  </section>
</template>
