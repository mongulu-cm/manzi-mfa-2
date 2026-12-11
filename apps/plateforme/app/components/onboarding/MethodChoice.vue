<script setup lang="ts">
import StepHeading from './StepHeading.vue'

defineProps<{
  headingId: string
  importStatus: 'loading' | 'ready' | 'disabled' | 'error' | 'missing-name'
}>()
defineEmits<{ manual: [], linkedin: [], back: [], retry: [] }>()
</script>

<template>
  <section class="space-y-5">
    <StepHeading
      :heading-id="headingId"
      title="Comment renseigner votre profil ?"
    />
    <UCard :ui="{ root: 'rounded-2xl bg-default ring-(--mongulu-divider)', body: 'divide-y divide-(--mongulu-divider) p-4 sm:p-6' }">
      <div class="space-y-3 pb-4">
        <p class="text-pretty">
          Renseignez votre nom, votre parcours et, si vous le souhaitez, vos compétences.
        </p>
        <UButton
          type="button"
          label="Remplir le formulaire"
          size="lg"
          @click="$emit('manual')"
        />
      </div>
      <div class="space-y-3 pt-4">
        <template v-if="importStatus === 'ready'">
          <p class="text-pretty">
            Collez votre lien public LinkedIn, puis relisez et corrigez les informations avant de les enregistrer.
          </p>
          <UButton
            type="button"
            label="Importer depuis LinkedIn"
            size="lg"
            variant="outline"
            @click="$emit('linkedin')"
          />
        </template>
        <p
          v-else-if="importStatus === 'loading'"
          role="status"
        >
          Vérification de la disponibilité de l’import LinkedIn…
        </p>
        <template v-else-if="importStatus === 'error'">
          <p role="alert">
            Impossible de vérifier la disponibilité de l’import LinkedIn.
          </p>
          <UButton
            type="button"
            label="Vérifier à nouveau"
            size="lg"
            variant="ghost"
            @click="$emit('retry')"
          />
        </template>
        <p v-else-if="importStatus === 'missing-name'">
          Renseignez votre nom dans le formulaire pour compléter votre profil.
        </p>
        <p v-else>
          L’import LinkedIn est actuellement indisponible.
        </p>
      </div>
    </UCard>
    <UButton
      type="button"
      label="Retour"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="outline"
      size="lg"
      @click="$emit('back')"
    />
  </section>
</template>
