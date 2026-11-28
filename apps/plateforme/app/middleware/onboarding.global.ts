import { onboardingRedirect } from '../utils/profile-draft'

// Un profil incomplet mène à /onboarding ; un profil complet n'y revient pas (F-003).
export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/login' || to.path.startsWith('/auth/')) return
  const auth = useAuth()
  await auth.initialize()
  if (!auth.state.user) return
  await auth.ensureProfile()
  const target = onboardingRedirect(to.path, auth.state.profile)
  if (target) return navigateTo(target, { replace: true })
})
