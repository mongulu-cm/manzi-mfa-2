/**
 * Garde commune des pages connectées : charge le profil de la session courante,
 * renvoie vers /login sans session et laisse une erreur de session affichée.
 */
export function useSessionGuard() {
  const auth = useAuth()
  watch(() => auth.state.user?.id, (id) => {
    if (id) void auth.ensureProfile()
    else if (!auth.state.sessionError) void navigateTo('/login', { replace: true })
  }, { immediate: true })

  async function retrySession() {
    await auth.retrySession()
    if (!auth.state.user && !auth.state.sessionError) await navigateTo('/login', { replace: true })
  }

  return { retrySession }
}
