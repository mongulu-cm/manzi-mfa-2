<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { validateProfileCompletion } from '../../../../layers/mongulu/app/types/profile'
import { profileMessages, profileSaveMessage, saveProfile, type ProfileRecord } from '../utils/profile'
import { clearProfileDrafts, ONBOARDING_STEPS, parseStep, stepIndex, type OnboardingStep } from '../utils/profile-draft'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Créer votre profil — Manzi-mfa' })

const auth = useAuth()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { skills, status, load, retry } = useTechSkills()
const { data: linkedinImport, pending: checkingImport } = useFetch<{ enabled: boolean }>('/api/profile/linkedin')
const manual = ref(false)
const useLinkedInImport = computed(() => linkedinImport.value?.enabled
  && !manual.value && Boolean(auth.state.profile?.display_name?.trim()))

const userId = auth.state.user?.id ?? ''
const draft = useProfileDraft(userId, { displayName: auth.state.profile?.display_name })
const saving = ref(false)
const saveError = ref('')
const headingId = 'onboarding-step-title'
const formSteps = ONBOARDING_STEPS.slice(1)

// Une étape n'est accessible que si les précédentes sont valides (lien ou retour navigateur).
function reachable(step: OnboardingStep): OnboardingStep {
  for (const candidate of ONBOARDING_STEPS.slice(0, stepIndex(step))) {
    const errors = validateProfileCompletion(draft.value.input, { fields: candidate.fields })
    if (Object.keys(errors).length > 0) return candidate.id
  }
  return step
}

async function showStep(step: OnboardingStep) {
  draft.value.step = step
  if (route.query.etape !== step) await router.push({ query: { etape: step } })
  await nextTick()
  document.getElementById(headingId)?.focus()
}

watch(() => route.query.etape, (value) => {
  const step = reachable(parseStep(value))
  if (step !== draft.value.step) void showStep(step)
}, { immediate: true })

watch(() => draft.value.step, (step) => {
  if (step === 'expertise') void load()
}, { immediate: true })

const next = () => showStep(ONBOARDING_STEPS[stepIndex(draft.value.step) + 1]?.id ?? 'expertise')
const back = () => showStep(ONBOARDING_STEPS[stepIndex(draft.value.step) - 1]?.id ?? 'role')

async function startManual() {
  manual.value = true
  saveError.value = ''
  await showStep('identite')
}

async function importLinkedIn(confirmed: true) {
  if (saving.value || !draft.value.input.role) return
  saving.value = true
  saveError.value = ''
  try {
    const { data } = await useNuxtApp().$supabase?.auth.getSession() ?? {}
    const token = data?.session?.access_token
    if (!token) {
      saveError.value = 'Votre session a expiré. Reconnectez-vous puis réessayez.'
      return
    }
    const profile = await $fetch<ProfileRecord>('/api/profile/linkedin', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: { url: draft.value.input.linkedinUrl, role: draft.value.input.role, confirmed },
      retry: 0,
    })
    await completed(profile)
  }
  catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 409) return alreadyCompleted()
    if (status === 429) {
      saveError.value = 'Un import est déjà en cours ou vient d’échouer. Patientez avant de réessayer.'
    }
    else if (status === 400 || status === 422) {
      saveError.value = 'Vérifiez que l’adresse mène à votre profil LinkedIn accessible publiquement.'
    }
    else {
      saveError.value = 'L’import est momentanément indisponible. Vous pouvez réessayer ou continuer manuellement.'
    }
  }
  finally {
    saving.value = false
  }
}

async function completed(profile: ProfileRecord) {
  auth.setProfile(profile)
  // Quitter la page avant d'effacer le brouillon : le gabarit le lit jusqu'au démontage.
  await navigateTo('/', { replace: true })
  clearProfileDrafts(globalThis.sessionStorage)
  clearNuxtState(`profile-draft:${userId}`)
}

async function alreadyCompleted() {
  toast.add({ title: profileMessages.alreadyCompleted, color: 'neutral' })
  await auth.loadProfile()
  await navigateTo('/', { replace: true })
}

async function finish() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  const result = await saveProfile(useNuxtApp().$supabase, draft.value.input)
  saving.value = false
  if (result.ok) return completed(result.profile)
  // Seuls le code et l'étape sont transmis : aucune valeur saisie.
  Sentry.captureMessage('profile_completion_failed', { level: 'warning', tags: { code: result.code, step: 'expertise' } })
  if (result.code === 'already_completed') return alreadyCompleted()
  saveError.value = profileSaveMessage(result.code)
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-8">
    <h1 class="sr-only">
      Créer votre profil
    </h1>
    <template v-if="userId">
      <OnboardingStepIndicator
        v-if="draft.step !== 'role' && !checkingImport && !useLinkedInImport"
        :steps="formSteps"
        :current="draft.step"
      />
      <OnboardingRoleChoice
        v-if="draft.step === 'role'"
        v-model="draft.input"
        :heading-id="headingId"
        @next="next"
      />
      <p
        v-else-if="checkingImport"
        role="status"
      >
        Chargement du parcours…
      </p>
      <OnboardingLinkedInStep
        v-else-if="useLinkedInImport"
        v-model="draft.input.linkedinUrl"
        :heading-id="headingId"
        :saving="saving"
        :error="saveError"
        @submit="importLinkedIn"
        @back="showStep('role')"
        @manual="startManual"
      />
      <OnboardingIdentityStep
        v-else-if="draft.step === 'identite'"
        v-model="draft.input"
        :heading-id="headingId"
        @next="next"
        @back="back"
      />
      <OnboardingCareerStep
        v-else-if="draft.step === 'parcours'"
        v-model="draft.input"
        :heading-id="headingId"
        @next="next"
        @back="back"
      />
      <OnboardingExpertiseStep
        v-else
        v-model="draft.input"
        :heading-id="headingId"
        :skills="skills"
        :status="status"
        :saving="saving"
        :save-error="saveError"
        @next="finish"
        @back="back"
        @retry="retry"
      />
    </template>
    <UAlert
      v-else
      role="alert"
      color="error"
      variant="soft"
      :title="auth.state.sessionError || profileMessages.save"
    />
  </div>
</template>
