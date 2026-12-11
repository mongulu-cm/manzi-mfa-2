<script setup lang="ts">
import { applyActions, type JobOffer } from '../../utils/job-board'

const props = defineProps<{ offer: Pick<JobOffer, 'apply_url' | 'apply_email'> }>()
const actions = computed(() => applyActions(props.offer))
</script>

<template>
  <section
    aria-labelledby="job-offer-apply"
    class="space-y-3 rounded-2xl border border-(--mongulu-divider) bg-white p-4"
  >
    <h2
      id="job-offer-apply"
      class="m-0 font-display text-xl font-bold"
    >
      Candidater
    </h2>
    <div
      v-if="actions.length"
      class="flex flex-col items-start gap-2"
    >
      <UButton
        v-for="(action, index) in actions"
        :key="action.href"
        :to="action.href"
        :target="action.external ? '_blank' : undefined"
        :rel="action.external ? 'noopener noreferrer' : undefined"
        :trailing-icon="action.external ? 'i-lucide-external-link' : 'i-lucide-mail'"
        :label="action.external ? `Candidater sur ${action.label} (nouvel onglet)` : `Candidater par e-mail à ${action.label}`"
        :variant="index === 0 ? 'solid' : 'outline'"
        size="lg"
        class="max-w-full text-left"
        :ui="{ label: 'min-w-0 wrap-anywhere' }"
      />
    </div>
    <p
      v-else
      class="m-0 text-pretty"
    >
      Les modalités de candidature ne sont pas renseignées.
      <ULink
        to="mailto:collectif@mongulu.cm"
        class="inline-flex min-h-11 items-center text-primary underline"
      >
        Contacter le collectif
      </ULink>
    </p>
  </section>
</template>
