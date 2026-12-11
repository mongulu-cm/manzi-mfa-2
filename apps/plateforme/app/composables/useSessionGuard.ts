import { memberEntry } from '../utils/member-destination'

export function useSessionGuard() {
  const auth = useAuth()
  const route = useRoute()

  async function retrySession() {
    await auth.retrySession()
    if (!auth.state.user && !auth.state.sessionError) await navigateTo(memberEntry('/login', route.fullPath), { replace: true })
  }

  return { retrySession }
}
