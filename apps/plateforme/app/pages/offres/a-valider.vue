<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import {
  canReviewJobOffers, jobOfferReviewMessages, listPendingJobOffers, reviewJobOffer,
  type JobOfferRecord, type JobOfferReviewAction, type JobOfferReviewErrorCode,
} from '../../utils/job-offers'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Offres à valider — Manzi-mfa' })

const auth = useAuth()
const { $supabase } = useNuxtApp()
const allowed = computed(() => canReviewJobOffers(auth.state.profile))
const offers = ref<JobOfferRecord[] | null>(null)
const loadFailed = ref(false)
const busy = ref<{ id: string, action: JobOfferReviewAction } | null>(null)
const feedback = ref<{ color: 'success' | 'error', text: string } | null>(null)

async function load() {
  loadFailed.value = false
  offers.value = await listPendingJobOffers($supabase ?? null)
  loadFailed.value = offers.value === null
}

watch(allowed, (value) => {
  if (value) void load()
}, { immediate: true })

const done: Record<JobOfferReviewAction, string> = {
  approve: 'est publiée sur le Job Board.',
  delete: 'a été supprimée.',
}

function reviewed(offer: JobOfferRecord, action: JobOfferReviewAction) {
  offers.value = offers.value?.filter(item => item.id !== offer.id) ?? null
  feedback.value = { color: 'success', text: `« ${offer.title} » ${done[action]}` }
}

async function failed(code: JobOfferReviewErrorCode, action: JobOfferReviewAction) {
  // Seuls le code et l'action sont remontés : aucun contenu d'offre.
  Sentry.captureMessage('job_offer_review_failed', { level: 'warning', tags: { code, action } })
  feedback.value = { color: 'error', text: jobOfferReviewMessages[code] }
  // Offre déjà traitée par un autre mentor : la file est rechargée.
  if (code === 'forbidden') await load()
}

async function review(offer: JobOfferRecord, action: JobOfferReviewAction) {
  if (busy.value) return
  busy.value = { id: offer.id, action }
  feedback.value = null
  const result = await reviewJobOffer($supabase ?? null, offer.id, action)
  busy.value = null
  if (result.ok) reviewed(offer, action)
  else await failed(result.code, action)
  await nextTick()
  document.getElementById('review-feedback')?.focus()
}
</script>

<template>
  <section
    aria-labelledby="review-title"
    class="max-w-3xl space-y-6"
  >
    <header class="space-y-2">
      <h1
        id="review-title"
        class="m-0"
      >
        Offres à valider
      </h1>
      <p class="m-0 text-muted">
        Relisez les offres proposées par la communauté. Une offre validée apparaît sur le Job Board ; une offre supprimée disparaît définitivement.
      </p>
    </header>
    <AuthAccessGate
      :allowed="allowed"
      denied-title="Seuls les mentors valident les offres d’emploi."
    >
      <UAlert
        v-if="feedback"
        id="review-feedback"
        :role="feedback.color === 'error' ? 'alert' : 'status'"
        tabindex="-1"
        :color="feedback.color"
        variant="soft"
        :title="feedback.text"
      />
      <template v-if="loadFailed">
        <UAlert
          role="alert"
          color="error"
          variant="soft"
          title="Impossible de charger les offres à valider. Vérifiez votre connexion et réessayez."
        />
        <UButton
          label="Réessayer"
          variant="outline"
          @click="load"
        />
      </template>
      <p
        v-else-if="offers === null"
        role="status"
      >
        Chargement des offres…
      </p>
      <p
        v-else-if="offers.length === 0"
        role="status"
      >
        Aucune offre en attente de validation.
      </p>
      <ul
        v-else
        class="m-0 list-none space-y-4 p-0"
        aria-label="Offres en attente"
      >
        <li
          v-for="offer in offers"
          :key="offer.id"
        >
          <JobsJobOfferReviewCard
            :offer="offer"
            :own="offer.author_id === auth.state.user?.id"
            :busy="busy?.id === offer.id ? busy.action : null"
            @approve="review(offer, 'approve')"
            @delete="review(offer, 'delete')"
          />
        </li>
      </ul>
    </AuthAccessGate>
  </section>
</template>
