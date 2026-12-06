<script setup lang="ts">
import { applyAction, formatPublishedAt, jobBoardMessages, jobOfferTypeLabel, type JobOffer } from '../../utils/job-board'

const props = defineProps<{
  offer: JobOffer | null
  status: 'loading' | 'ready' | 'error'
}>()
const emit = defineEmits<{ retry: [] }>()

const action = computed(() => (props.offer ? applyAction(props.offer) : null))
const published = computed(() => (props.offer ? formatPublishedAt(props.offer.created_at) : ''))
</script>

<template>
  <div class="max-w-3xl space-y-6">
    <ULink
      to="/offres"
      class="inline-flex min-h-11 items-center gap-2 text-primary underline"
    >
      <UIcon
        name="i-lucide-arrow-left"
        aria-hidden="true"
      />
      Toutes les offres
    </ULink>

    <div
      v-if="status === 'loading'"
      aria-busy="true"
      class="space-y-4"
    >
      <span
        role="status"
        class="sr-only"
      >Chargement de l’offre…</span>
      <USkeleton
        aria-hidden="true"
        class="h-10 w-3/4"
      />
      <USkeleton
        aria-hidden="true"
        class="h-40"
      />
    </div>

    <div
      v-else-if="status === 'error'"
      class="space-y-4"
    >
      <h1>Offre</h1>
      <UAlert
        role="alert"
        color="error"
        variant="soft"
        :title="jobBoardMessages.detail"
      />
      <UButton
        label="Réessayer"
        class="min-h-11"
        @click="emit('retry')"
      />
    </div>

    <div
      v-else-if="!offer"
      class="space-y-4"
    >
      <h1>Offre indisponible</h1>
      <p class="m-0">
        {{ jobBoardMessages.notFound }} Elle a peut-être été pourvue, fermée ou retirée.
      </p>
    </div>

    <article
      v-else
      aria-labelledby="job-offer-title"
      class="space-y-6"
    >
      <header class="space-y-3">
        <UBadge
          :label="jobOfferTypeLabel(offer.type)"
          color="primary"
          variant="solid"
        />
        <h1
          id="job-offer-title"
          class="m-0 break-words"
        >
          {{ offer.title }}
        </h1>
        <p class="m-0 text-lg font-semibold break-words">
          {{ offer.company }}
        </p>
        <p class="m-0 flex items-center gap-2 break-words">
          <UIcon
            name="i-lucide-map-pin"
            aria-hidden="true"
            class="shrink-0"
          />
          <span><span class="sr-only">Lieu : </span>{{ offer.location }}</span>
        </p>
        <p
          v-if="published"
          class="m-0 text-sm text-muted"
        >
          {{ published }}
        </p>
      </header>

      <section aria-labelledby="job-offer-description">
        <h2
          id="job-offer-description"
          class="font-display text-xl font-bold"
        >
          Description
        </h2>
        <p class="m-0 break-words whitespace-pre-line">
          {{ offer.description }}
        </p>
      </section>

      <section
        aria-labelledby="job-offer-apply"
        class="space-y-3 rounded-2xl border border-[#D9D9D9] bg-white p-5"
      >
        <h2
          id="job-offer-apply"
          class="m-0 font-display text-xl font-bold"
        >
          Candidater
        </h2>
        <template v-if="action">
          <UButton
            :to="action.href"
            :target="action.external ? '_blank' : undefined"
            :rel="action.external ? 'noopener noreferrer' : undefined"
            :trailing-icon="action.external ? 'i-lucide-external-link' : 'i-lucide-mail'"
            :aria-label="action.external
              ? `Candidater sur ${action.label} (site externe, nouvel onglet)`
              : `Candidater par email à ${action.label}`"
            label="Candidater"
            class="min-h-11"
          />
          <p class="m-0 text-sm break-words text-muted">
            {{ action.external ? `Vous serez redirigé vers ${action.label}.` : `Par email : ${action.label}` }}
          </p>
        </template>
        <p
          v-else
          class="m-0"
        >
          Les modalités de candidature ne sont pas renseignées. Contactez le collectif à collectif@mongulu.cm.
        </p>
      </section>
    </article>
  </div>
</template>
