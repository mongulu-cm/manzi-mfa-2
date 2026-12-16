<script setup lang="ts">
import { memberDestination, memberHome, rememberMemberDestination, takeMemberDestination } from '../utils/member-destination'

definePageMeta({ layout: false })

const config = useRuntimeConfig()
const auth = useAuth()
const route = useRoute()
function connect() {
  rememberMemberDestination(route.query.retour)
  return auth.startLogin(window.location.origin)
}
await auth.initialize()
watch(() => auth.state.user, (user) => {
  if (!user) return
  takeMemberDestination()
  void navigateTo(memberDestination(route.query.retour), { replace: true })
}, { immediate: true })

useSeoMeta({ title: 'Se connecter — Manzi-mfa', robots: 'noindex, nofollow' })
</script>

<template>
  <AuthLoginWelcome
    :site-url="config.public.siteUrl"
    :continuing="memberDestination(route.query.retour) !== memberHome"
    :loading="auth.state.signingIn"
    :unavailable="!auth.state.configured"
    :error="auth.state.actionError || auth.state.sessionError"
    @connect="connect"
  >
    <template #install>
      <PwaInstallCard
        v-bind="$pwaInstall.state"
        @install="$pwaInstall.install"
      />
    </template>
  </AuthLoginWelcome>
</template>
