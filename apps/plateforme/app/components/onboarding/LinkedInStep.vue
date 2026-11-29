<script setup lang="ts">
defineProps<{ headingId: string, saving: boolean, error: string }>()
const url = defineModel<string>({ required: true })
const emit = defineEmits<{ submit: [], back: [], manual: [] }>()

function submit() {
  if (url.value.trim()) emit('submit')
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
    <p>Collez votre lien pour importer vos postes, formations et compétences LinkedIn via Apify.</p>
    <UForm
      :state="{ url }"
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
          :disabled="!url.trim()"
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
