<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { canPublishJobOffers, emptyJobOffer, jobOfferPublishMessages, publishJobOffer, type JobOfferInput, type JobOfferRecord } from '../../utils/job-offers'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Publier une offre — Manzi-mfa' })

const auth = useAuth()
const { $supabase } = useNuxtApp()
const offer = ref<JobOfferInput>(emptyJobOffer())
const publishing = ref(false)
const error = ref('')
const published = ref<JobOfferRecord | null>(null)
// Même identifiant pour toutes les tentatives d'une offre : un nouvel essai ne la duplique pas.
let attemptId = crypto.randomUUID()
// La base reste seule juge ; ce drapeau évite seulement d'afficher un formulaire voué à l'échec.
const allowed = computed(() => canPublishJobOffers(auth.state.profile))
const loadingProfile = computed(() => auth.state.profileLoading || (!auth.state.profile && !auth.state.profileError))

const { retrySession } = useSessionGuard()

function attempt() {
  return { id: attemptId, authorId: auth.state.user?.id ?? '' }
}

async function showPublished(record: JobOfferRecord) {
  published.value = record
  offer.value = emptyJobOffer()
  attemptId = crypto.randomUUID()
  await nextTick()
  document.getElementById('job-offer-published')?.focus()
}

async function submit() {
  if (publishing.value) return
  publishing.value = true
  error.value = ''
  const result = await publishJobOffer($supabase ?? null, offer.value, attempt())
  publishing.value = false
  if (result.ok) return showPublished(result.offer)
  // Seul le code d'erreur est remonté : aucune valeur saisie.
  Sentry.captureMessage('job_offer_publish_failed', { level: 'warning', tags: { code: result.code } })
  error.value = jobOfferPublishMessages[result.code]
}

async function publishAnother() {
  published.value = null
  await nextTick()
  document.getElementById('publish-title')?.focus()
}
</script>

<template>
  <section
    aria-labelledby="publish-title"
    class="max-w-3xl space-y-6"
  >
    <header class="space-y-2">
      <h1
        id="publish-title"
        tabindex="-1"
        class="m-0"
      >
        Publier une offre
      </h1>
      <p class="m-0 text-muted">
        Partagez un emploi, un stage ou une alternance avec la communauté Mongulu. L’offre est visible dès sa publication.
      </p>
    </header>
    <template v-if="auth.state.sessionError">
      <UAlert
        role="alert"
        color="error"
        variant="soft"
        :title="auth.state.sessionError"
      />
      <UButton
        label="Réessayer"
        @click="retrySession"
      />
    </template>
    <p
      v-else-if="loadingProfile"
      role="status"
    >
      Chargement de votre profil…
    </p>
    <template v-else-if="auth.state.profileError">
      <UAlert
        role="alert"
        color="error"
        variant="soft"
        :title="auth.state.profileError"
      />
      <UButton
        label="Réessayer"
        variant="outline"
        @click="auth.loadProfile"
      />
    </template>
    <template v-else-if="!allowed">
      <UAlert
        role="alert"
        color="neutral"
        variant="soft"
        icon="i-lucide-lock"
        :title="jobOfferPublishMessages.forbidden"
      />
      <UButton
        to="/"
        label="Retour à mon espace"
        icon="i-lucide-arrow-left"
        variant="outline"
      />
    </template>
    <div
      v-else-if="published"
      class="space-y-4"
    >
      <UAlert
        id="job-offer-published"
        role="status"
        tabindex="-1"
        color="success"
        variant="soft"
        icon="i-lucide-circle-check"
        title="Votre offre est publiée."
        :description="`« ${published.title} » chez ${published.company} est maintenant visible par les membres.`"
      />
      <div class="flex flex-col gap-3 sm:flex-row">
        <UButton
          label="Publier une autre offre"
          icon="i-lucide-plus"
          @click="publishAnother"
        />
        <UButton
          to="/"
          label="Retour à mon espace"
          variant="outline"
        />
      </div>
    </div>
    <JobsJobOfferForm
      v-else
      v-model="offer"
      :loading="publishing"
      :error="error"
      @submit="submit"
    />
  </section>
</template>
