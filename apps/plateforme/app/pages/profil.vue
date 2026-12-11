<script setup lang="ts">
import { createProfileEditor, profileNeedsTechCatalog, type ProfileEditDraft } from '../utils/profile'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Mon profil — Manzi-mfa' })

const auth = useAuth()
const { $supabase } = useNuxtApp()
const { skills, status: catalogStatus, load, retry } = useTechSkills()
const { profile, editingProfile, saving, saveError, notice, start, cancel, submit, dispose } = createProfileEditor($supabase, auth)
const catalog = computed(() => catalogStatus.value === 'ready' ? new Set(skills.value.map(skill => skill.slug)) : undefined)
const skillLabels = computed(() => Object.fromEntries(skills.value.map(skill => [skill.slug, skill.label])))
const editForm = useTemplateRef('editForm')
const editButton = useTemplateRef('editButton')
const feedback = useTemplateRef('feedback')

onScopeDispose(dispose)
onMounted(() => {
  watch(() => profileNeedsTechCatalog(profile.value), (needsCatalog) => {
    if (needsCatalog) void load()
  }, { immediate: true })
})

function startEditing() {
  if (start()) void nextTick(() => editForm.value?.focusHeading())
}

function cancelEdit() {
  if (cancel()) void nextTick(() => editButton.value?.$el.focus())
}

async function save(draft: ProfileEditDraft) {
  if (await submit(draft, catalog.value)) void nextTick(() => feedback.value?.$el.focus())
}
</script>

<template>
  <section
    aria-labelledby="profile-title"
    class="min-w-0 max-w-3xl space-y-5"
  >
    <header class="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
      <h1
        id="profile-title"
        class="m-0 font-display text-3xl leading-tight font-bold sm:text-4xl"
      >
        Mon profil
      </h1>
      <UButton
        v-if="profile && !editingProfile"
        ref="editButton"
        label="Modifier le profil"
        icon="i-lucide-pencil"
        :disabled="auth.state.signingOut"
        @click="startEditing"
      />
    </header>

    <UAlert
      v-if="notice"
      ref="feedback"
      role="status"
      tabindex="-1"
      color="success"
      variant="soft"
      icon="i-lucide-circle-check"
      :title="notice"
    />
    <ProfileEditForm
      v-if="editingProfile"
      ref="editForm"
      :profile="editingProfile"
      :skills="skills"
      :catalog-status="catalogStatus"
      :saving="saving"
      :save-error="saveError"
      @save="save"
      @cancel="cancelEdit"
      @retry-catalog="retry"
    />
    <ProfileSummary
      v-else-if="profile"
      :profile="profile"
      :email="auth.state.user?.email"
      :skill-labels="skillLabels"
    />
  </section>
</template>
