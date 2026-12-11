<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { clearJobOfferDraft, hasJobOfferDraft, jobOfferDraftStorage, prepareJobOfferDraft, publishJobOfferDraft, readJobOfferDraft, writeJobOfferDraft, type JobOfferDraft } from '../../utils/job-draft'
import { canPublishJobOffers, emptyJobOffer, jobOfferPublishMessages, type JobOfferPublishErrorCode, type JobOfferPublishResult, type JobOfferRecord } from '../../utils/job-offers'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Publier une offre — Manzi-mfa' })

const auth = useAuth()
const { $supabase } = useNuxtApp()
const authorId = computed(() => auth.state.user?.id)
const draft = ref<(JobOfferDraft & { authorId: string }) | null>(null)
const formRevision = ref(0)
const pendingAttempt = ref<string | null>(null)
const publishing = computed(() => pendingAttempt.value !== null && pendingAttempt.value === draft.value?.attemptId)
const error = ref<JobOfferPublishErrorCode | null>(null)
const draftMessage = ref('')
const published = ref<JobOfferRecord | null>(null)
const allowed = computed(() => canPublishJobOffers(auth.state.profile) && error.value !== 'forbidden')
const hasDraft = computed(() => hasJobOfferDraft(draft.value?.input))
const canSubmit = computed(() => allowed.value && !publishing.value && draft.value?.authorId === authorId.value)

function newDraft(id: string) {
  return { authorId: id, input: emptyJobOffer(), attemptId: crypto.randomUUID() }
}

function restoreDraft(id: string) {
  const previous = readJobOfferDraft(jobOfferDraftStorage(), id)
  draft.value = previous ? { ...previous, authorId: id } : newDraft(id)
  if (hasJobOfferDraft(previous?.input)) draftMessage.value = 'Brouillon repris.'
}

onMounted(() => {
  watch(authorId, (id) => {
    draft.value = null
    draftMessage.value = ''
    error.value = null
    published.value = null
    pendingAttempt.value = null
    if (id) restoreDraft(id)
  }, { immediate: true, flush: 'sync' })
})

watch(draft, (value, previous) => {
  // Les modifications des champs sont persistées avant une éventuelle fermeture de la page.
  if (value && value === previous) writeJobOfferDraft(jobOfferDraftStorage(), value.authorId, value)
}, { deep: true, flush: 'sync' })

async function discardDraft() {
  const current = draft.value
  if (!current || publishing.value) return
  clearJobOfferDraft(jobOfferDraftStorage(), current.authorId, current.attemptId)
  draft.value = newDraft(current.authorId)
  formRevision.value++
  draftMessage.value = 'Brouillon abandonné.'
  error.value = null
  await nextTick()
  document.getElementById('page-title')?.focus()
}

function completePublication(result: JobOfferPublishResult) {
  pendingAttempt.value = null
  if (result.ok) {
    draft.value = null
    published.value = result.offer
    return
  }
  // Seul le code d'erreur est remonté : aucune valeur saisie.
  Sentry.captureMessage('job_offer_publish_failed', { level: 'warning', tags: { code: result.code } })
  error.value = result.code
  if (result.code === 'forbidden') void auth.loadProfile()
}

async function submit() {
  const current = draft.value
  if (!current || !canSubmit.value) return
  const prepared = prepareJobOfferDraft(current)
  draft.value = { ...prepared, authorId: current.authorId }
  const submitted = draft.value
  pendingAttempt.value = prepared.attemptId
  error.value = null
  const result = await publishJobOfferDraft($supabase, jobOfferDraftStorage(), current.authorId, prepared)
  if (draft.value === submitted) completePublication(result)
}
</script>

<template>
  <section
    aria-labelledby="page-title"
    class="max-w-3xl space-y-6"
  >
    <h1
      id="page-title"
      tabindex="-1"
      class="m-0"
    >
      Publier une offre
    </h1>
    <JobsPublishSuccess
      v-if="published"
      :offer="published"
    />
    <AuthAccessGate
      v-else
      :allowed="allowed"
      :denied-title="jobOfferPublishMessages.forbidden"
    >
      <template #denied-actions>
        <div class="flex flex-wrap gap-3">
          <UButton
            to="mailto:collectif@mongulu.cm"
            label="Contacter l’équipe Mongulu"
            icon="i-lucide-mail"
            size="lg"
          />
          <UButton
            to="/mes-offres"
            label="Retour à mes offres"
            variant="outline"
            size="lg"
          />
        </div>
      </template>
      <div
        v-if="draftMessage || hasDraft"
        class="flex flex-wrap items-center gap-3"
      >
        <p
          v-if="draftMessage"
          role="status"
          class="m-0 text-muted"
        >
          {{ draftMessage }}
        </p>
        <UButton
          v-if="hasDraft"
          label="Abandonner le brouillon"
          color="neutral"
          variant="outline"
          size="lg"
          :disabled="publishing"
          @click="discardDraft"
        />
      </div>
      <JobsJobOfferForm
        v-if="draft"
        :key="`${draft.authorId}:${formRevision}`"
        v-model="draft.input"
        :loading="publishing"
        :error="error ? jobOfferPublishMessages[error] : ''"
        @submit="submit"
      />
    </AuthAccessGate>
  </section>
</template>
