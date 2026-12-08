<script setup lang="ts">
import { JOB_OFFER_TYPES, type JobOfferRecord, type JobOfferReviewAction } from '../../utils/job-offers'

// Offre en attente vue par un mentor : valider la publie sur le Job Board, supprimer la refuse.
const props = defineProps<{
  offer: JobOfferRecord
  /** Offre du mentor lui-même : il ne peut pas la valider. */
  own?: boolean
  /** Action en cours sur cette offre. */
  busy?: JobOfferReviewAction | null
}>()
const emit = defineEmits<{ approve: [], delete: [] }>()

const confirming = ref(false)
const headingId = computed(() => `offer-${props.offer.id}-title`)
const typeLabel = computed(() => JOB_OFFER_TYPES.find(type => type.value === props.offer.type)?.label ?? props.offer.type)
const submittedAt = computed(() => new Date(props.offer.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))
const card = { root: 'bg-white ring-(--mongulu-divider)', body: 'space-y-4 p-5 sm:p-6' }

function confirmDelete() {
  confirming.value = false
  emit('delete')
}
</script>

<template>
  <UCard
    as="article"
    :ui="card"
    :aria-labelledby="headingId"
  >
    <div class="flex flex-wrap items-center gap-2 text-sm text-muted">
      <UBadge
        :label="typeLabel"
        color="neutral"
        variant="solid"
      />
      <span>Soumise le {{ submittedAt }}</span>
      <UBadge
        v-if="own"
        label="Votre offre"
        color="primary"
        variant="solid"
      />
    </div>
    <div class="space-y-1">
      <h2
        :id="headingId"
        class="m-0 font-display text-xl"
      >
        {{ offer.title }}
      </h2>
      <p class="m-0 text-muted">
        {{ offer.company }} · {{ offer.location }}
      </p>
    </div>
    <p class="m-0 whitespace-pre-line">
      {{ offer.description }}
    </p>
    <dl class="m-0 space-y-1 text-sm">
      <div
        v-if="offer.apply_url"
        class="flex flex-wrap gap-1"
      >
        <dt class="font-semibold">
          Lien de candidature :
        </dt>
        <dd class="m-0 break-all">
          <ULink
            :to="offer.apply_url"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary underline"
          >
            {{ offer.apply_url }}
          </ULink>
        </dd>
      </div>
      <div
        v-if="offer.apply_email"
        class="flex flex-wrap gap-1"
      >
        <dt class="font-semibold">
          E-mail de candidature :
        </dt>
        <dd class="m-0 break-all">
          {{ offer.apply_email }}
        </dd>
      </div>
    </dl>
    <p
      v-if="own"
      class="m-0 text-sm text-muted"
    >
      Un autre mentor doit valider votre offre.
    </p>
    <div
      v-if="confirming"
      role="group"
      :aria-label="`Confirmer la suppression de « ${offer.title} »`"
      class="flex flex-col gap-3 sm:flex-row sm:items-center"
    >
      <p class="m-0 text-sm font-semibold">
        Supprimer définitivement cette offre ?
      </p>
      <UButton
        label="Oui, supprimer"
        color="error"
        class="min-h-11"
        :loading="busy === 'delete'"
        @click="confirmDelete"
      />
      <UButton
        label="Annuler"
        color="neutral"
        variant="outline"
        class="min-h-11"
        @click="confirming = false"
      />
    </div>
    <div
      v-else
      class="flex flex-col gap-3 sm:flex-row"
    >
      <UButton
        v-if="!own"
        label="Valider et publier"
        icon="i-lucide-check"
        class="min-h-11"
        :loading="busy === 'approve'"
        :disabled="Boolean(busy)"
        :aria-describedby="headingId"
        @click="emit('approve')"
      />
      <UButton
        label="Supprimer"
        icon="i-lucide-trash-2"
        color="error"
        variant="outline"
        class="min-h-11"
        :loading="busy === 'delete'"
        :disabled="Boolean(busy)"
        :aria-describedby="headingId"
        @click="confirming = true"
      />
    </div>
  </UCard>
</template>
