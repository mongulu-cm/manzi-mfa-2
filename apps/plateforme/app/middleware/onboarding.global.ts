import { onboardingRedirect, skipsOnboarding } from '../utils/profile-draft'

// Un profil incomplet mène à /onboarding ; un profil complet n'y revient pas (F-003).
export default defineNuxtRouteMiddleware(async (to) => {
  if (skipsOnboarding(to.path)) return
  const auth = useAuth()
  await auth.initialize()
  if (auth.state.user) await auth.ensureProfile()
  const target = onboardingRedirect(to.path, auth.state.profile, { fullPath: to.fullPath, retour: to.query.retour })
  if (target) return navigateTo(target, { replace: true })
})
