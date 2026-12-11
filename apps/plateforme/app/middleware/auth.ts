import { memberEntry } from '../utils/member-destination'
import { isOnboardingPath } from '../utils/profile-draft'

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth()
  await auth.initialize()
  const destination = isOnboardingPath(to.path) ? to.query.retour : to.fullPath
  if (!auth.state.user && !auth.state.sessionError) return navigateTo(memberEntry('/login', destination), { replace: true })
})
