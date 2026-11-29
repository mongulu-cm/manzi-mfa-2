<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { validateProfileCompletion } from '../../../../layers/mongulu/app/types/profile'
import { profileMessages, profileSaveMessage, saveProfile, type ProfileRecord } from '../utils/profile'
import { clearProfileDrafts, ONBOARDING_STEPS, parseStep, profileDraftStateKey, profileDraftStorage, stepIndex, type OnboardingStep } from '../utils/profile-draft'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Créer votre profil — Manzi-mfa' })

const auth = useAuth()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { data: linkedinImport, pending: checkingImport } = useFetch<{ enabled: boolean }>('/api/profile/linkedin')
const userId = auth.state.user?.id ?? ''
const draft = useProfileDraft(userId, { displayName: auth.state.profile?.display_name })
const useLinkedInImport = computed(() => linkedinImport.value?.enabled
  && !draft.value.manual && Boolean(auth.state.profile?.display_name?.trim()))
const saving = ref(false)
const saveError = ref('')
const headingId = 'onboarding-step-title'
const invalidLinkedIn = 'Vérifiez que l’adresse mène à votre profil LinkedIn accessible publiquement.'
const importErrors: Record<number, string> = {
  400: invalidLinkedIn,
  401: 'Votre session a expiré. Reconnectez-vous puis réessayez.',
  422: invalidLinkedIn,
  429: 'Un import est déjà en cours ou vient d’échouer. Réessayez 90 secondes après votre dernière tentative.',
}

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
  focusHeading()
}

function focusHeading() {
  document.getElementById(headingId)?.focus()
}

watch(checkingImport, (pending) => {
  if (!pending && draft.value?.step !== 'role') focusHeading()
}, { flush: 'post' })

watch(() => route.query.etape, (value) => {
  const step = reachable(parseStep(value))
  if (step !== draft.value.step) void showStep(step)
}, { immediate: true })

const next = () => showStep(ONBOARDING_STEPS[stepIndex(draft.value.step) + 1]?.id ?? 'expertise')
const back = () => showStep(ONBOARDING_STEPS[stepIndex(draft.value.step) - 1]?.id ?? 'role')

async function startManual() {
  draft.value.manual = true
  saveError.value = ''
  await showStep('identite')
}

async function sessionToken() {
  const { data } = await useNuxtApp().$supabase?.auth.getSession() ?? {}
  const token = data?.session?.access_token
  if (!token) throw createError({ statusCode: 401 })
  return token
}

function importErrorMessage(status: number | undefined) {
  return importErrors[Number(status)]
    ?? 'L’import est momentanément indisponible. Vous pouvez réessayer ou continuer manuellement.'
}

async function importLinkedIn() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    const token = await sessionToken()
    const profile = await $fetch<ProfileRecord>('/api/profile/linkedin', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: { url: draft.value.input.linkedinUrl, role: draft.value.input.role },
      retry: 0,
    })
    await completed(profile)
  }
  catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 409) return await alreadyCompleted()
    saveError.value = importErrorMessage(status)
  }
  finally {
    saving.value = false
  }
}

async function completed(profile: ProfileRecord) {
  auth.setProfile(profile)
  await leaveOnboarding()
}

async function leaveOnboarding() {
  // Quitter la page avant d'effacer le brouillon : le gabarit le lit jusqu'au démontage.
  await navigateTo('/', { replace: true })
  clearProfileDrafts(profileDraftStorage())
  clearNuxtState(profileDraftStateKey(userId))
}

async function alreadyCompleted() {
  toast.add({ title: profileMessages.alreadyCompleted, color: 'neutral' })
  await auth.loadProfile()
  await leaveOnboarding()
}

async function finish() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    const result = await saveProfile(useNuxtApp().$supabase, draft.value.input)
    if (result.ok) await completed(result.profile)
    else if (result.code === 'already_completed') await alreadyCompleted()
    else {
      Sentry.captureMessage('profile_completion_failed', { level: 'warning', tags: { code: result.code, step: 'expertise' } })
      saveError.value = profileSaveMessage(result.code)
    }
  }
  finally { saving.value = false }
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-8">
    <h1 class="sr-only">
      Créer votre profil
    </h1>
    <template v-if="userId">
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
      <OnboardingManualSteps
        v-else
        v-model="draft.input"
        :step="draft.step"
        :heading-id="headingId"
        :saving="saving"
        :save-error="saveError"
        @next="next"
        @back="back"
        @finish="finish"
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
