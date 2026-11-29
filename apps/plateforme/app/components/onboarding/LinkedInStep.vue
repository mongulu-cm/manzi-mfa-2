<script setup lang="ts">
defineProps<{ headingId: string, saving: boolean, error: string }>()
const url = defineModel<string>({ required: true })
const confirmed = ref(false)
const emit = defineEmits<{ submit: [confirmed: true], back: [], manual: [] }>()

function submit() {
  if (confirmed.value && url.value.trim()) emit('submit', true)
}
</script>

<template>
  <section class="space-y-5">
    <h2
      :id="headingId"
      tabindex="-1"
    >
      Importez votre profil LinkedIn
    </h2>
    <p>Collez votre lien pour créer votre profil à partir de vos postes, formations et compétences LinkedIn.</p>
    <UForm
      :state="{ url, confirmed }"
      class="space-y-5"
      @submit="submit"
    >
      <UFormField
        label="URL de votre profil LinkedIn"
        name="url"
        required
      >
        <UInput
          v-model="url"
          type="url"
          placeholder="https://www.linkedin.com/in/votre-profil"
          autocomplete="url"
          required
          maxlength="500"
          :disabled="saving"
          class="w-full"
          :ui="{ base: 'min-h-11' }"
        />
      </UFormField>
      <UCheckbox
        v-model="confirmed"
        label="Ce lien est le mien. J’autorise l’import de mon profil via Apify."
        :disabled="saving"
      />
      <UAlert
        v-if="error"
        role="alert"
        color="error"
        variant="soft"
        :title="error"
      />
      <p
        v-if="saving"
        role="status"
      >
        Import en cours. Cela peut prendre jusqu’à une minute.
      </p>
      <div class="flex flex-wrap gap-3">
        <UButton
          type="submit"
          label="Importer et créer mon profil"
          :loading="saving"
          :disabled="!confirmed || !url.trim()"
          class="min-h-11"
        />
        <UButton
          type="button"
          label="Retour"
          variant="outline"
          :disabled="saving"
          class="min-h-11"
          @click="$emit('back')"
        />
      </div>
    </UForm>
    <UButton
      label="Remplir mon profil manuellement"
      color="neutral"
      variant="outline"
      :disabled="saving"
      class="min-h-11"
      @click="$emit('manual')"
    />
  </section>
</template>
