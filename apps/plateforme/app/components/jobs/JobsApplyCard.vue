<script setup lang="ts">
import { applyAction, type JobOffer } from '../../utils/job-board'

const props = defineProps<{ offer: Pick<JobOffer, 'apply_url' | 'apply_email'> }>()
const action = computed(() => applyAction(props.offer))
const link = computed(() => {
  const value = action.value
  if (!value) return null
  return value.external
    ? { target: '_blank', rel: 'noopener noreferrer', icon: 'i-lucide-external-link', aria: `Candidater sur ${value.label} (site externe, nouvel onglet)`, hint: `Vous serez redirigé vers ${value.label}.` }
    : { target: undefined, rel: undefined, icon: 'i-lucide-mail', aria: `Candidater par email à ${value.label}`, hint: `Par email : ${value.label}` }
})
</script>

<template>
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
    <template v-if="action && link">
      <UButton
        :to="action.href"
        :target="link.target"
        :rel="link.rel"
        :trailing-icon="link.icon"
        :aria-label="link.aria"
        label="Candidater"
        class="min-h-11"
      />
      <p class="m-0 text-sm break-words text-muted">
        {{ link.hint }}
      </p>
    </template>
    <p
      v-else
      class="m-0"
    >
      Les modalités de candidature ne sont pas renseignées. Contactez le collectif à collectif@mongulu.cm.
    </p>
  </section>
</template>
