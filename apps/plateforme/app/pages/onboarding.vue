<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { createClient, type Session } from '@supabase/supabase-js'
import { linkedinProfileUrl, validateProfileCompletion, type UserRole } from '../../../../layers/mongulu/app/types/profile'
import type { LinkedInReviewConfirmation, LinkedInReviewEdits, LinkedInReviewResponse } from '../../shared/types/linkedin-review'
import AccessError from '../components/onboarding/AccessError.vue'
import { linkedInReviewEdits, validateLinkedInReview } from '../components/onboarding/linkedin-review'
import { memberDestination, memberEntry, memberHome } from '../utils/member-destination'
import { profileMessages, profileSaveMessage, saveProfile, type ProfileRecord, type ProfileSaveResult } from '../utils/profile'
import { isManualStep, isOnboardingPath, onboardingSteps, reachableStep, type OnboardingMethod, type OnboardingStep } from '../utils/profile-draft'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Créer votre profil — Manzi-mfa' })

interface LinkedInReview extends LinkedInReviewResponse {
  url: string
  role: UserRole
  edits: LinkedInReviewEdits
  expired: boolean
}

interface ProfileRequest {
  id: string
  current: () => boolean
}

type SaveProfileAction = (request: ProfileRequest & { token: string }) => Promise<void>
type SaveProfileFailure = (error: unknown, request: ProfileRequest) => void | Promise<void>

const auth = useAuth()
const nuxtApp = useNuxtApp()
const config = useRuntimeConfig().public
const route = useRoute()
const router = useRouter()
const toast = useToast()
const userId = computed(() => auth.state.user?.id)
const profile = computed(() => auth.state.profile?.id === userId.value ? auth.state.profile : null)
const { draft, clear: clearDraft } = useProfileDraft(userId, () => ({ displayName: profile.value?.display_name }))
const steps = computed(() => onboardingSteps(draft.value.method))
const returnTo = computed(() => memberDestination(route.query.retour))
const loginLocation = computed(() => memberEntry('/login', returnTo.value))
const reconnectTo = computed(() => userId.value ? undefined : loginLocation.value)
const privacyUrl = `${config.siteUrl}/confidentialite`
const headingId = 'onboarding-step-title'

const { data: linkedinImport, status: importStatus, refresh: refreshImport } = useFetch<{ enabled: boolean }>('/api/profile/linkedin')
const hasAccountName = computed(() => Boolean(profile.value?.display_name?.trim()))
const importAvailability = computed(() => {
  const availability = {
    success: linkedinImport.value?.enabled ? 'ready' : 'disabled',
    error: 'error',
    pending: 'loading',
    idle: 'loading',
  } as const
  return hasAccountName.value ? availability[importStatus.value] : 'missing-name'
})

const accessError = computed(() => auth.state.sessionError || auth.state.profileError
  || (!userId.value ? 'Votre session n’est plus disponible.' : ''))
const showIntro = computed(() => draft.value.step === 'role' || Boolean(accessError.value))
const canChangeStep = computed(() => profile.value?.is_onboarded === false && isOnboardingPath(route.path))
const shouldRetrySession = computed(() => !userId.value || Boolean(auth.state.sessionError))
const retryingAccess = ref(false)
const saving = ref(false)
const saveInProgress = computed(() => saving.value || auth.state.signingOut)
const saveError = ref('')
const review = ref<LinkedInReview | null>(null)
const currentReview = computed(() => {
  const value = review.value
  return value?.role === draft.value.input.role && value.url === linkedinProfileUrl(draft.value.input.linkedinUrl) ? value : null
})
const reviewStep = computed(() => draft.value.step === 'relecture' ? currentReview.value : null)
let accountRevision = 0

watch(userId, () => {
  accountRevision++
  review.value = null
  saving.value = false
  saveError.value = ''
}, { flush: 'sync' })
watch(userId, (id) => {
  if (id) void auth.ensureProfile()
}, { flush: 'post' })
onScopeDispose(() => {
  accountRevision++
})

function stepLocation(step: OnboardingStep) {
  return { query: { ...route.query, etape: step } }
}

function focusHeading() {
  document.getElementById(headingId)?.focus()
}

function updateStep(requested: unknown, step: OnboardingStep) {
  if (requested === 'relecture' && step === 'linkedin') {
    saveError.value = 'Votre aperçu n’est plus disponible. Relancez l’import pour le relire.'
  }
  else if (step !== draft.value.step) saveError.value = ''
  draft.value.step = step
}

watch([() => route.query.etape, () => profile.value?.id], ([requested]) => {
  if (!canChangeStep.value) return
  const step = reachableStep(draft.value, requested, Boolean(currentReview.value))
  updateStep(requested, step)
  if (requested !== step) void router.replace(stepLocation(step))
}, { immediate: true, flush: 'post' })

watch(() => draft.value.step, focusHeading, { flush: 'post' })

async function showStep(step: OnboardingStep) {
  saveError.value = ''
  if (route.query.etape !== step) await router.push(stepLocation(step))
}

function moveStep(offset: number) {
  const index = steps.value.findIndex(step => step.id === draft.value.step)
  const next = steps.value[index + offset]
  if (next) return showStep(next.id)
}

function chooseMethod(method: OnboardingMethod) {
  draft.value.method = method
  return showStep(method === 'manual' ? 'identite' : 'linkedin')
}

function chooseManual() {
  const accountName = profile.value?.display_name ?? ''
  draft.value.input.displayName ||= accountName.trim()
  return chooseMethod('manual')
}

function focusMemberHeading() {
  const main = document.getElementById('main-content')
  const heading = document.getElementById('page-title') ?? main?.querySelector('h1') ?? main
  if (heading) {
    heading.setAttribute('tabindex', '-1')
    heading.focus()
  }
}

async function navigateToMemberPage(destination: string, id: string) {
  const { path } = router.resolve(destination)
  const removeFocusHook = nuxtApp.hooks.hookOnce('page:finish', () => {
    if (router.currentRoute.value.path === path && userId.value === id) focusMemberHeading()
  })
  try {
    const failure = await router.replace(destination)
    if (failure || router.currentRoute.value.path !== path) removeFocusHook()
  }
  catch (error) {
    removeFocusHook()
    throw error
  }
}

async function leaveOnboarding(id: string, title: string) {
  if (userId.value !== id || auth.state.signingOut) return
  const destination = returnTo.value
  toast.add({
    title,
    icon: 'i-lucide-circle-check',
    color: 'neutral',
    duration: 7000,
    actions: destination === memberHome ? undefined : [{ label: 'Voir l’annuaire', to: memberHome, color: 'neutral', variant: 'outline' }],
  })
  clearDraft(id)
  await navigateToMemberPage(destination, id)
}

async function retryProfile() {
  if (shouldRetrySession.value) await auth.retrySession()
  if (!userId.value) return
  await (auth.state.profileError ? auth.loadProfile() : auth.ensureProfile())
}

async function resumeAfterProfileCheck() {
  const currentProfile = profile.value
  if (!currentProfile) return
  if (currentProfile.is_onboarded) return leaveOnboarding(currentProfile.id, profileMessages.alreadyCompleted)
  await nextTick(focusHeading)
}

async function retryAccess() {
  if (retryingAccess.value) return
  retryingAccess.value = true
  try {
    await retryProfile()
    await resumeAfterProfileCheck()
  }
  finally { retryingAccess.value = false }
}

async function logout() {
  const login = loginLocation.value
  if (await auth.logout()) await router.replace(login)
}

function accountToken(session: Session | null, id: string) {
  if (!session || session.user.id !== id) throw createError({ statusCode: 401 })
  return session.access_token
}

async function sessionToken(id: string) {
  const client = nuxtApp.$supabase
  if (!client) throw createError({ statusCode: 401 })
  const { data, error } = await client.auth.getSession()
  if (error) throw createError({ statusCode: 401 })
  return accountToken(data.session, id)
}

async function performSave(request: ProfileRequest, action: SaveProfileAction, fail: SaveProfileFailure) {
  try {
    const token = await sessionToken(request.id)
    if (request.current()) await action({ ...request, token })
  }
  catch (error) {
    if (request.current()) await fail(error, request)
  }
}

async function save(action: SaveProfileAction, fail: SaveProfileFailure) {
  const id = userId.value
  if (!id || saveInProgress.value) return
  const revision = accountRevision
  const current = () => revision === accountRevision && userId.value === id
  saving.value = true
  saveError.value = ''
  try {
    await performSave({ id, current }, action, fail)
  }
  finally {
    if (current()) saving.value = false
  }
}

const signInAgain = 'Votre session a expiré. Reconnectez-vous puis réessayez.'
const invalidLinkedIn = 'Vérifiez que l’adresse mène à votre profil LinkedIn accessible publiquement.'
const importErrors: Record<number, string> = {
  400: invalidLinkedIn,
  401: signInAgain,
  422: invalidLinkedIn,
  429: 'Un import est déjà en cours ou vient d’échouer. Réessayez dans 90 secondes.',
}
const profileCheckError = computed(() => auth.state.profileError || 'Impossible de vérifier votre profil. Réessayez.')

function statusCode(error: unknown): number | undefined {
  return (error as { statusCode?: number } | null)?.statusCode
}

async function completed(result: ProfileRecord, id: string) {
  if (result.id !== id || auth.state.signingOut) return
  auth.setProfile(result)
  await leaveOnboarding(id, 'Votre profil est créé.')
}

async function alreadyCompleted(request: ProfileRequest) {
  await auth.loadProfile()
  if (!request.current()) return
  if (profile.value?.is_onboarded) return leaveOnboarding(request.id, profileMessages.alreadyCompleted)
  saveError.value = profileCheckError.value
}

async function showReviewStep(source: OnboardingStep) {
  if (source === 'relecture') await nextTick(focusHeading)
  else await showStep('relecture')
}

function importLinkedIn() {
  const { role, linkedinUrl } = draft.value.input
  const url = linkedinProfileUrl(linkedinUrl)
  if (!role || !url) return
  const step = draft.value.step
  const previous = currentReview.value ?? undefined

  return save(async ({ token, current }) => {
    const response = await $fetch<LinkedInReviewResponse>('/api/profile/linkedin', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: { url, role },
      retry: 0,
    })
    if (!current() || draft.value.step !== step) return
    review.value = { ...response, url, role, edits: linkedInReviewEdits(response.preview, previous), expired: false }
    await showReviewStep(step)
  }, (error, request) => {
    const code = statusCode(error)
    if (code === 409) return alreadyCompleted(request)
    if (draft.value.step === step) {
      saveError.value = importErrors[Number(code)]
        ?? 'L’import est momentanément indisponible. Réessayez ou remplissez le formulaire.'
    }
  })
}

function linkedInConfirmationFailure(code: number | undefined) {
  return code === 401 ? signInAgain : 'Votre profil n’a pas été enregistré. Vos corrections sont conservées. Réessayez.'
}

function confirmLinkedIn() {
  const pending = currentReview.value
  if (!pending || pending.expired || Object.keys(validateLinkedInReview(pending.edits, pending.preview.skills)).length) return
  const payload: LinkedInReviewConfirmation = {
    receipt: pending.receipt,
    edits: { ...pending.edits, skills: [...pending.edits.skills] },
  }

  return save(async ({ id, token, current }) => {
    const result = await $fetch<ProfileRecord>('/api/profile/linkedin/confirm', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: payload,
      retry: 0,
    })
    if (current()) await completed(result, id)
  }, (error, request) => {
    const code = statusCode(error)
    if (code === 409) return alreadyCompleted(request)
    if (code === 410) {
      pending.expired = true
      return
    }
    saveError.value = linkedInConfirmationFailure(code)
  })
}

async function handleManualSave(result: ProfileSaveResult, request: ProfileRequest) {
  if (!request.current()) return
  if (result.ok) return completed(result.profile, request.id)
  if (result.code === 'already_completed') return alreadyCompleted(request)
  Sentry.captureMessage('profile_completion_failed', { level: 'warning', tags: { code: result.code, step: 'expertise' } })
  saveError.value = profileSaveMessage(result.code)
}

function finish(skipSkills = false) {
  const input = { ...draft.value.input, skills: skipSkills ? [] : [...draft.value.input.skills] }
  if (Object.keys(validateProfileCompletion(input)).length) {
    saveError.value = profileMessages.invalid
    return
  }

  return save(async (request) => {
    // Ce client garde le jeton du compte qui a renseigné le brouillon.
    const client = createClient(config.supabaseUrl, config.supabasePublishableKey, { accessToken: () => Promise.resolve(request.token) })
    await handleManualSave(await saveProfile(client, input), request)
  }, (error) => {
    saveError.value = statusCode(error) === 401 ? signInAgain : profileMessages.save
  })
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl min-w-0 space-y-5 pb-6">
    <header class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1
          id="page-title"
          class="m-0 font-display text-3xl leading-tight font-bold text-default sm:text-4xl"
        >
          Créer votre profil
        </h1>
        <UButton
          v-if="userId"
          type="button"
          label="Se déconnecter"
          color="neutral"
          variant="ghost"
          size="lg"
          :loading="auth.state.signingOut"
          @click="logout"
        />
      </div>
      <div
        v-if="showIntro"
        class="space-y-1 text-sm text-muted"
      >
        <p>Un profil est nécessaire pour accéder à la plateforme.</p>
        <p>Votre brouillon reste dans cet onglet jusqu’à la déconnexion ou à sa fermeture.</p>
      </div>
    </header>
    <AccessError
      v-if="accessError"
      :message="accessError"
      :retrying="retryingAccess"
      :login-to="reconnectTo"
      @retry="retryAccess"
    />
    <p
      v-else-if="!profile"
      role="status"
    >
      Chargement de votre profil…
    </p>
    <template v-else>
      <OnboardingStepIndicator
        :steps="steps"
        :current="draft.step"
        :show-total="draft.method !== null"
      />
      <OnboardingRoleChoice
        v-if="draft.step === 'role'"
        v-model="draft.input"
        :heading-id="headingId"
        @next="showStep('methode')"
      />
      <OnboardingMethodChoice
        v-else-if="draft.step === 'methode'"
        :heading-id="headingId"
        :import-status="importAvailability"
        @manual="chooseManual"
        @linkedin="chooseMethod('linkedin')"
        @back="showStep('role')"
        @retry="refreshImport()"
      />
      <OnboardingLinkedInStep
        v-else-if="draft.step === 'linkedin'"
        v-model="draft.input.linkedinUrl"
        :heading-id="headingId"
        :privacy-url="privacyUrl"
        :saving="saving"
        :error="saveError"
        @submit="importLinkedIn"
        @back="showStep('methode')"
        @manual="chooseManual"
      />
      <OnboardingLinkedInReview
        v-else-if="reviewStep"
        v-model="reviewStep.edits"
        :heading-id="headingId"
        :privacy-url="privacyUrl"
        :role="reviewStep.role"
        :preview="reviewStep.preview"
        :expired="reviewStep.expired"
        :saving="saving"
        :error="saveError"
        @submit="confirmLinkedIn"
        @back="showStep('linkedin')"
        @manual="chooseManual"
        @refresh="importLinkedIn"
      />
      <OnboardingManualSteps
        v-else-if="isManualStep(draft.step)"
        v-model="draft.input"
        :step="draft.step"
        :heading-id="headingId"
        :saving="saving"
        :save-error="saveError"
        @next="moveStep(1)"
        @back="moveStep(-1)"
        @finish="finish()"
        @skip="finish(true)"
      />
    </template>
  </div>
</template>
