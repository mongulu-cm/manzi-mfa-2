<script setup lang="ts">
// Garde des pages réservées : session, chargement du profil, erreurs et droit d'accès.
// La base reste seule juge ; ce drapeau évite seulement d'afficher une page vouée à l'échec.
defineProps<{ allowed: boolean, deniedTitle: string }>()

const auth = useAuth()
const { retrySession } = useSessionGuard()
const loadingProfile = computed(() => auth.state.profileLoading || (!auth.state.profile && !auth.state.profileError))
</script>

<template>
  <template v-if="auth.state.sessionError">
    <UAlert
      role="alert"
      color="error"
      variant="soft"
      :title="auth.state.sessionError"
    />
    <UButton
      label="Réessayer"
      @click="retrySession"
    />
  </template>
  <p
    v-else-if="loadingProfile"
    role="status"
  >
    Chargement de votre profil…
  </p>
  <template v-else-if="auth.state.profileError">
    <UAlert
      role="alert"
      color="error"
      variant="soft"
      :title="auth.state.profileError"
    />
    <UButton
      label="Réessayer"
      variant="outline"
      @click="auth.loadProfile"
    />
  </template>
  <template v-else-if="!allowed">
    <UAlert
      role="alert"
      color="neutral"
      variant="soft"
      icon="i-lucide-lock"
      :title="deniedTitle"
    />
    <UButton
      to="/"
      label="Retour à mon espace"
      icon="i-lucide-arrow-left"
      variant="outline"
    />
  </template>
  <slot v-else />
</template>
