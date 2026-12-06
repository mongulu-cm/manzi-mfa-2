<script setup lang="ts">
import { onboardingRedirect } from '../utils/profile-draft'

definePageMeta({ middleware: 'auth' })
const auth = useAuth()
const techSkills = useTechSkills()
const skillLabels = computed(() => Object.fromEntries(techSkills.skills.value.map(skill => [skill.slug, skill.label])))
useSeoMeta({ title: 'Votre espace — Manzi-mfa' })
// Les libellés sont facultatifs : sans référentiel, les slugs restent lisibles.
onMounted(() => void techSkills.load())
watch(() => auth.state.user?.id, (id) => {
  if (id) void auth.ensureProfile()
  else if (!auth.state.sessionError) void navigateTo('/login', { replace: true })
}, { immediate: true })
// Un profil chargé après « Réessayer » peut encore être incomplet (F-003).
watch(() => auth.state.profile, (profile) => {
  const redirect = onboardingRedirect('/', profile)
  if (redirect) void navigateTo(redirect, { replace: true })
}, { immediate: true })
async function logout() {
  if (await auth.logout()) await navigateTo('/login', { replace: true })
}
async function retry() {
  await auth.retrySession()
  if (!auth.state.user && !auth.state.sessionError) await navigateTo('/login', { replace: true })
}
</script>

<template>
  <section
    v-if="auth.state.sessionError"
    class="max-w-xl space-y-5"
  >
    <h1>Votre espace</h1>
    <UAlert
      role="alert"
      color="error"
      variant="soft"
      :title="auth.state.sessionError"
    />
    <UButton
      label="Réessayer"
      @click="retry"
    />
  </section>
  <AuthProfileWelcome
    v-else
    :name="auth.state.profile?.display_name"
    :avatar-url="auth.state.profile?.avatar_url"
    :email="auth.state.user?.email"
    :loading="auth.state.profileLoading"
    :error="auth.state.profileError"
    :action-error="auth.state.actionError"
    :signing-out="auth.state.signingOut"
    @retry="auth.loadProfile"
    @logout="logout"
  >
    <ProfileSummary
      v-if="auth.state.profile?.is_onboarded"
      :profile="auth.state.profile"
      :skill-labels="skillLabels"
    />
    <UButton
      v-if="auth.state.profile?.is_onboarded && auth.state.profile.can_publish_jobs"
      to="/offres/publier"
      label="Publier une offre"
      icon="i-lucide-megaphone"
      variant="outline"
      class="min-h-11"
    />
  </AuthProfileWelcome>
</template>
