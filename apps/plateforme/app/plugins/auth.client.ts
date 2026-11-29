import { createAuthService } from '../utils/auth'
import { profileDraftStateKey } from '../utils/profile-draft'
import { createBrowserClient } from '../utils/supabase'

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig().public
  const supabase = createBrowserClient(config)
  const nuxtApp = useNuxtApp()
  const auth = createAuthService(supabase, async (authorizationUrl) => {
    const codeChallenge = new URL(authorizationUrl).searchParams.get('code_challenge')
    const { url } = await $fetch('/api/auth/linkedin', {
      method: 'POST', body: { codeChallenge }, timeout: 12_000,
    })
    window.location.assign(url)
  }, userId => nuxtApp.runWithContext(() => clearNuxtState(profileDraftStateKey(userId))))
  if (import.meta.hot) import.meta.hot.dispose(auth.dispose)
  return { provide: { auth, supabase } }
})
