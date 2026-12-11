<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import { focusFirstFormError, toFormErrors } from '../../utils/form-errors'
import { isLinkedInProfile, prepareProfileEdit, profileEditDraft, type ProfileEditDraft, type ProfileRecord, type TechSkill } from '../../utils/profile'

const props = withDefaults(defineProps<{
  profile: DeepReadonly<ProfileRecord>
  skills?: readonly TechSkill[]
  catalogStatus?: 'idle' | 'loading' | 'ready' | 'error'
  saving?: boolean
  saveError?: string
}>(), { skills: () => [], catalogStatus: 'idle', saving: false, saveError: '' })
const emit = defineEmits<{ save: [draft: ProfileEditDraft], cancel: [], retryCatalog: [] }>()

const draft = reactive(profileEditDraft(props.profile))
const titleId = useId()
const title = useTemplateRef('title')
const errorAlert = useTemplateRef('errorAlert')
const careerRequired = computed(() => props.profile.linkedin_details == null)
const skillItems = computed(() => props.skills.map(skill => ({ value: skill.slug, label: skill.label })))
const catalog = computed(() => props.catalogStatus === 'ready' ? new Set(skillItems.value.map(skill => skill.value)) : undefined)
const archivedSkills = computed(() => {
  const available = catalog.value
  return available ? [...new Set(props.profile.skills ?? [])].filter(slug => !available.has(slug)) : []
})
const selectedSkills = computed({
  get: () => draft.skills.filter(slug => catalog.value?.has(slug)),
  set: (selected: string[]) => {
    draft.skills = selected
  },
})
const skillSearch = { 'placeholder': 'Rechercher une technologie', 'aria-label': 'Rechercher une technologie' }

defineExpose({ focusHeading: () => title.value?.focus() })

watch(() => props.saveError, (message) => {
  if (message) errorAlert.value?.$el.focus()
}, { flush: 'post' })

function validate() {
  return toFormErrors(prepareProfileEdit(props.profile, draft, catalog.value).errors)
}

function submit() {
  if (!props.saving) emit('save', { ...draft, skills: [...draft.skills] })
}
</script>

<template>
  <UCard :ui="{ root: 'rounded-2xl bg-white ring-(--mongulu-divider)', body: 'sm:p-6' }">
    <UForm
      :aria-labelledby="titleId"
      :state="draft"
      :validate="validate"
      :validate-on="['blur', 'change']"
      :disabled="saving"
      :loading-auto="false"
      novalidate
      class="space-y-5"
      @submit="submit"
      @error="focusFirstFormError"
    >
      <h2
        :id="titleId"
        ref="title"
        tabindex="-1"
        class="font-display text-2xl font-bold text-default"
      >
        Modifier mes informations
      </h2>
      <UFormField
        name="displayName"
        label="Nom"
        required
      >
        <UInput
          v-model="draft.displayName"
          autocomplete="name"
          required
          class="w-full"
        />
      </UFormField>
      <div class="grid gap-5 sm:grid-cols-2">
        <UFormField
          name="headline"
          label="Métier"
          :required="careerRequired"
          :hint="careerRequired ? undefined : 'Facultatif'"
        >
          <UInput
            v-model="draft.headline"
            autocomplete="organization-title"
            :required="careerRequired"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="companyOrSchool"
          label="Entreprise ou école"
          :required="careerRequired"
          :hint="careerRequired ? undefined : 'Facultatif'"
        >
          <UInput
            v-model="draft.companyOrSchool"
            autocomplete="organization"
            :required="careerRequired"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="yearsOfExperience"
          label="Années d’expérience"
          help="Nombre entier de 0 à 70."
          :required="careerRequired"
          :hint="careerRequired ? undefined : 'Facultatif'"
        >
          <UInput
            v-model="draft.yearsOfExperience"
            inputmode="numeric"
            :required="careerRequired"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="linkedinUrl"
          label="Profil LinkedIn"
          hint="Facultatif"
          help="Adresse complète commençant par https://"
        >
          <UInput
            v-model="draft.linkedinUrl"
            type="url"
            autocomplete="url"
            class="w-full"
          />
        </UFormField>
      </div>
      <template v-if="!isLinkedInProfile(profile)">
        <UFormField
          v-if="catalogStatus === 'ready' && skills.length"
          name="skills"
          label="Technologies"
          hint="Facultatif"
        >
          <USelectMenu
            v-model="selectedSkills"
            :items="skillItems"
            value-key="value"
            multiple
            placeholder="Sélectionner des technologies"
            :search-input="skillSearch"
            :ui="{ base: 'min-h-11 w-full bg-white ring-(--mongulu-control-border)', placeholder: 'text-muted', item: 'min-h-11 items-center' }"
          />
        </UFormField>
        <div
          v-else-if="catalogStatus === 'error'"
          class="space-y-2"
        >
          <p role="status">
            Le catalogue des technologies est indisponible.
          </p>
          <UButton
            type="button"
            label="Recharger les technologies"
            color="neutral"
            variant="outline"
            :disabled="saving"
            @click="emit('retryCatalog')"
          />
        </div>
        <p
          v-else-if="catalogStatus !== 'ready'"
          role="status"
          class="text-muted"
        >
          Chargement des technologies…
        </p>
        <p
          v-if="archivedSkills.length"
          class="wrap-anywhere text-sm text-muted"
        >
          Technologies hors catalogue · {{ archivedSkills.join(', ') }}
        </p>
      </template>
      <UAlert
        v-if="saveError"
        ref="errorAlert"
        role="alert"
        tabindex="-1"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        :title="saveError"
      />
      <div class="flex flex-wrap items-center gap-3 border-t border-(--mongulu-divider) pt-5 sm:justify-end">
        <UButton
          label="Enregistrer"
          type="submit"
          :loading="saving"
          :disabled="saving"
        />
        <UButton
          label="Annuler"
          type="button"
          color="neutral"
          variant="outline"
          :disabled="saving"
          @click="emit('cancel')"
        />
      </div>
    </UForm>
  </UCard>
</template>
