<script setup lang="ts">
import { memberEntry, memberHome, memberSection, takeMemberDestination } from '../utils/member-destination'
import { isOnboardingPath } from '../utils/profile-draft'

const route = useRoute()
const auth = useAuth()
const { retrySession } = useSessionGuard()
const onboarding = computed(() => isOnboardingPath(route.path))
const onward = computed(() => onboarding.value ? route.query.retour : route.fullPath)
const publicStep = computed(() => onboarding.value || route.path.startsWith('/auth/'))
const complete = computed(() => Boolean(auth.state.profile?.is_onboarded && auth.state.profile.id === auth.state.user?.id))
const navigation = computed(() => complete.value && !publicStep.value)
const account = computed(() => Boolean(auth.state.user && !route.path.startsWith('/auth/')))
const accessError = computed(() => auth.state.sessionError || auth.state.profileError)
const ownedOfferRoute = useOwnedJobOfferRoute()
const section = computed(() => memberSection(route.path, ownedOfferRoute.value === route.fullPath ? route.query.depuis : undefined))

function redirectLostSession() {
  if (auth.state.signingOut || auth.state.sessionError) return
  void navigateTo(memberEntry('/login', onward.value), { replace: true })
}

// La garde de navigation charge le profil. Ce suivi couvre les changements de compte entre onglets.
watch(() => auth.state.user?.id, (id) => {
  if (publicStep.value) return
  if (id) void auth.ensureProfile()
  else redirectLostSession()
}, { flush: 'sync' })

watch(() => auth.state.profile, (profile) => {
  if (!publicStep.value && profile && !profile.is_onboarded) {
    void navigateTo(memberEntry('/onboarding', onward.value), { replace: true })
  }
})

async function retry() {
  if (auth.state.sessionError) await retrySession()
  if (auth.state.user && !auth.state.sessionError) await auth.ensureProfile()
}

async function logout() {
  const login = onboarding.value ? memberEntry('/login', onward.value) : '/login'
  if (!await auth.logout()) return
  takeMemberDestination()
  await navigateTo(login, { replace: true })
}
</script>

<template>
  <div class="member-shell flex min-h-dvh flex-col">
    <a
      class="sr-only z-50 rounded-lg bg-white p-3 focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      href="#main-content"
    >Aller au contenu</a>
    <header class="border-b border-(--mongulu-divider) bg-white">
      <div class="mx-auto flex min-h-16 max-w-(--ui-container) items-center justify-between gap-3 px-3 sm:px-5 lg:px-8">
        <BrandIdentity
          :to="memberHome"
          class="gap-2 [&_img]:size-11"
        />
        <AuthMemberAccountMenu
          v-if="account"
          :name="auth.state.profile?.display_name"
          :avatar-url="auth.state.profile?.avatar_url"
          :profile-available="complete"
          :signing-out="auth.state.signingOut"
          @sign-out="logout"
        />
      </div>
    </header>

    <div
      class="mx-auto grid w-full max-w-(--ui-container) flex-1 grid-cols-1 gap-4 px-3 sm:px-5 lg:px-8"
      :class="navigation && 'lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8'"
    >
      <AuthMemberNavigation
        v-if="navigation"
        :active="section"
        class="member-navigation fixed inset-x-0 bottom-0 z-20 w-full border-t border-(--mongulu-divider) bg-white px-3 pt-1 lg:sticky lg:top-4 lg:self-start lg:rounded-xl lg:border lg:p-2"
      />
      <main
        id="main-content"
        tabindex="-1"
        class="member-main min-w-0 space-y-4 py-5 sm:py-7"
      >
        <UAlert
          v-if="account && auth.state.actionError"
          role="alert"
          color="error"
          variant="soft"
          :title="auth.state.actionError"
        />
        <slot v-if="publicStep || complete" />
        <section
          v-else-if="accessError"
          class="max-w-lg space-y-4"
        >
          <h1>Votre espace</h1>
          <UAlert
            role="alert"
            color="error"
            variant="soft"
            :title="accessError"
          />
          <UButton
            label="Réessayer"
            @click="retry"
          />
        </section>
        <p
          v-else
          role="status"
          class="text-muted"
        >
          Chargement de votre espace…
        </p>
      </main>
    </div>

    <footer
      v-if="navigation"
      class="member-footer mx-auto w-full max-w-(--ui-container) px-3 pb-5 sm:px-5 lg:px-8"
    >
      <PwaInstallCard
        v-bind="$pwaInstall.state"
        class="mx-auto max-w-sm"
        @install="$pwaInstall.install"
      />
    </footer>
  </div>
</template>

<style>
@layer base {
  .member-main h1 {
    margin-bottom: 0.75rem;
    font-size: 1.75rem;
    line-height: 1.15;
  }

  @media (min-width: 640px) {
    .member-main h1 {
      font-size: 2.25rem;
    }
  }
}

@media (max-width: 1023px) and (min-height: 481px) {
  .member-navigation { padding-bottom: max(0.25rem, env(safe-area-inset-bottom)); }
  .member-footer { padding-bottom: calc(4.5rem + env(safe-area-inset-bottom)); }
  .member-main :focus { scroll-margin-bottom: calc(4.5rem + env(safe-area-inset-bottom)); }
}

@media (max-width: 1023px) and (max-height: 480px) {
  .member-navigation { position: static; border-top: 0; border-bottom-width: 1px; }
}
</style>
