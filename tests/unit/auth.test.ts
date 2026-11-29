import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AuthChangeEvent, Session, SupabaseClient, User } from '@supabase/supabase-js'
import { authMessages, createAuthService, safeAvatarUrl } from '../../apps/plateforme/app/utils/auth'
import { createBrowserClient } from '../../apps/plateforme/app/utils/supabase'
import { PROFILE_COLUMNS } from '../../apps/plateforme/app/utils/profile'

const user = { id: 'user-a', email: 'test@example.invalid' } as User
const profile = { id: user.id, display_name: 'Test', avatar_url: null, created_at: '2026-10-06' }
function fixture(clearDraftState?: (userId: string) => void) {
  let listener: (event: AuthChangeEvent, session: Session | null) => void = () => {}
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: profile, error: null }),
  }
  const client = {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: { user } }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      signInWithOAuth: vi.fn().mockResolvedValue({ data: { url: 'https://supabase.test.invalid/auth/v1/authorize?code_challenge=test' }, error: null }),
      exchangeCodeForSession: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn((callback) => {
        listener = callback
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
    },
    from: vi.fn(() => query),
  }
  const redirectOAuth = vi.fn().mockResolvedValue(undefined)
  return {
    client, query, redirectOAuth, service: createAuthService(client as unknown as SupabaseClient, redirectOAuth, clearDraftState),
    event: (event: AuthChangeEvent, next: User | null) => listener(event, next ? { user: next } as Session : null),
  }
}

describe('session de la plateforme', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('initialise une seule fois et valide le compte restauré', async () => {
    const { service, client } = fixture()
    await Promise.all([service.initialize(), service.initialize()])
    expect(client.auth.getUser).toHaveBeenCalledTimes(1)
    expect(service.state.user).toEqual(user)
  })

  it('reste disponible sans configuration mais interdit OAuth', async () => {
    const service = createAuthService(null, vi.fn())
    await service.initialize()
    await service.startLogin('http://localhost:3001')
    expect(service.state.ready).toBe(true)
    expect(service.state.configured).toBe(false)
    expect(service.state.actionError).toBe(authMessages.unavailable)
  })

  it('empêche les départs OAuth multiples et utilise le callback fixe', async () => {
    vi.useFakeTimers()
    const { service, client } = fixture()
    await Promise.all([service.startLogin('http://localhost:3001'), service.startLogin('http://localhost:3001')])
    expect(client.auth.signInWithOAuth).toHaveBeenCalledTimes(1)
    expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'linkedin_oidc', options: { redirectTo: 'http://localhost:3001/auth/callback', scopes: 'openid profile email', skipBrowserRedirect: true },
    })
    await vi.advanceTimersByTimeAsync(14_999)
    await service.startLogin('http://localhost:3001')
    expect(client.auth.signInWithOAuth).toHaveBeenCalledTimes(1)
    expect(service.state.signingIn).toBe(true)
    service.dispose()
  })

  it('permet de réessayer si le départ OAuth ne quitte pas la page', async () => {
    vi.useFakeTimers()
    const { service, client } = fixture()
    await service.startLogin('http://localhost:3001')
    await vi.advanceTimersByTimeAsync(15_000)
    expect(service.state.signingIn).toBe(false)
    expect(service.state.actionError).toBe(authMessages.connection)
    await service.startLogin('http://localhost:3001')
    expect(client.auth.signInWithOAuth).toHaveBeenCalledTimes(2)
    expect(service.state.signingIn).toBe(true)
    expect(service.state.actionError).toBe('')
    service.dispose()
  })

  it('un échec OAuth libère le bouton et ne laisse aucun temporisateur', async () => {
    vi.useFakeTimers()
    const { service, client } = fixture()
    client.auth.signInWithOAuth.mockResolvedValueOnce({ error: { message: 'sensitive' } })
    await service.startLogin('http://localhost:3001')
    expect(service.state.signingIn).toBe(false)
    expect(service.state.actionError).toBe(authMessages.connection)
    expect(vi.getTimerCount()).toBe(0)
    await service.startLogin('http://localhost:3001')
    expect(client.auth.signInWithOAuth).toHaveBeenCalledTimes(2)
    service.dispose()
  })

  it('un échec de résolution LinkedIn permet de réessayer sans exposer l’erreur', async () => {
    const { service, client, redirectOAuth } = fixture()
    redirectOAuth.mockRejectedValueOnce(new Error('private-upstream-detail'))
    await service.startLogin('http://localhost:3001')
    expect(service.state.signingIn).toBe(false)
    expect(service.state.actionError).toBe(authMessages.connection)
    await service.startLogin('http://localhost:3001')
    expect(redirectOAuth).toHaveBeenCalledTimes(2)
    expect(redirectOAuth).toHaveBeenLastCalledWith((await client.auth.signInWithOAuth.mock.results[1]!.value).data.url)
    expect(service.state.signingIn).toBe(true)
    service.dispose()
  })

  it('la destruction du service annule la récupération OAuth', async () => {
    vi.useFakeTimers()
    const { service } = fixture()
    await service.startLogin('http://localhost:3001')
    expect(vi.getTimerCount()).toBe(1)
    service.dispose()
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(service.state.signingIn).toBe(false)
    expect(service.state.actionError).toBe('')
  })

  it.each(['SIGNED_IN', 'TOKEN_REFRESHED'] as const)('%s ne charge pas le profil et annule la récupération OAuth', async (authEvent) => {
    vi.useFakeTimers()
    const { service, query, event } = fixture()
    await service.startLogin('http://localhost:3001')
    event(authEvent, user)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(query.maybeSingle).not.toHaveBeenCalled()
    expect(service.state.signingIn).toBe(false)
    expect(service.state.actionError).toBe('')
    expect(vi.getTimerCount()).toBe(0)
    await service.loadProfile()
    expect(query.maybeSingle).toHaveBeenCalledTimes(1)
    expect(service.state.profile).toEqual(profile)
  })

  it('un échange de code réussi annule la récupération OAuth', async () => {
    vi.useFakeTimers()
    const { service } = fixture()
    await service.startLogin('http://localhost:3001')
    expect(await service.completeCallback(new URLSearchParams('code=test'))).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(service.state.actionError).toBe('')
    expect(service.state.signingIn).toBe(false)
  })

  it('une session reçue après le délai efface l’erreur de connexion', async () => {
    vi.useFakeTimers()
    const { service, event } = fixture()
    await service.startLogin('http://localhost:3001')
    await vi.advanceTimersByTimeAsync(15_000)
    expect(service.state.actionError).toBe(authMessages.connection)
    event('SIGNED_IN', user)
    expect(service.state.user?.id).toBe(user.id)
    expect(service.state.actionError).toBe('')
    expect(service.state.signingIn).toBe(false)
    service.dispose()
  })

  it('échange le code une seule fois, sans destination arbitraire', async () => {
    const { service, client } = fixture()
    const params = new URLSearchParams('code=test&next=https://evil.invalid')
    expect(await Promise.all([service.completeCallback(params), service.completeCallback(params)])).toEqual([true, true])
    expect(client.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1)
  })

  it.each(['', 'error=access_denied&error_description=secret'])('traite un retour invalide sans exposer les détails (%s)', async (query) => {
    const { service, client } = fixture()
    expect(await service.completeCallback(new URLSearchParams(query))).toBe(false)
    expect(client.auth.exchangeCodeForSession).not.toHaveBeenCalled()
    expect(service.state.actionError).toBe(authMessages.callback)
  })

  it('un code expiré ne supprime pas une session existante', async () => {
    const { service, client } = fixture()
    await service.initialize()
    client.auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { user: null }, error: { message: 'sensitive' } })
    expect(await service.completeCallback(new URLSearchParams('code=expired'))).toBe(false)
    expect(service.state.user?.id).toBe(user.id)
    expect(service.state.actionError).not.toContain('sensitive')
  })

  it('un échec réseau est récupérable et ne vaut pas déconnexion', async () => {
    const { service, client } = fixture()
    client.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: { status: 0 } })
    await service.initialize()
    expect(service.state.sessionError).toBe(authMessages.session)
    await service.retrySession()
    expect(service.state.sessionError).toBe('')
    expect(service.state.user?.id).toBe(user.id)
  })

  it('un profil manquant conserve la session et peut être rechargé', async () => {
    const { service, query } = fixture()
    await service.initialize()
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: null })
    await service.loadProfile()
    expect(service.state.user?.id).toBe(user.id)
    expect(service.state.profileError).toBe(authMessages.profile)
    await service.loadProfile()
    expect(service.state.profile?.display_name).toBe('Test')
  })

  it('ignore le profil en retard après une déconnexion', async () => {
    const { service, query, event } = fixture()
    await service.initialize()
    let resolve: (value: unknown) => void = () => {}
    query.maybeSingle.mockReturnValueOnce(new Promise((r) => {
      resolve = r
    }))
    const pending = service.loadProfile()
    event('SIGNED_OUT', null)
    resolve({ data: profile, error: null })
    await pending
    expect(service.state.profile).toBeNull()
    expect(service.state.user).toBeNull()
  })

  it('vide immédiatement le profil lorsque le compte change', async () => {
    const { service, event } = fixture()
    await service.initialize()
    await service.loadProfile()
    event('SIGNED_IN', { ...user, id: 'user-b' })
    expect(service.state.profile).toBeNull()
    expect(service.state.user?.id).toBe('user-b')
    service.dispose()
  })

  it('ignore le profil de l’ancien compte pendant un changement de compte', async () => {
    const { service, query, event } = fixture()
    await service.initialize()
    let resolve: (value: unknown) => void = () => {}
    query.maybeSingle.mockReturnValueOnce(new Promise((r) => {
      resolve = r
    }))
    const pending = service.loadProfile()
    event('SIGNED_IN', { ...user, id: 'user-b' })
    resolve({ data: profile, error: null })
    await pending
    expect(service.state.profile).toBeNull()
    const nextProfile = { ...profile, id: 'user-b', display_name: 'Autre compte' }
    query.maybeSingle.mockResolvedValueOnce({ data: nextProfile, error: null })
    await service.loadProfile()
    expect(service.state.profile).toEqual(nextProfile)
    expect(query.eq).toHaveBeenLastCalledWith('id', 'user-b')
  })

  it('une erreur de déconnexion garde le compte et permet de réessayer', async () => {
    const { service, client } = fixture()
    await service.initialize()
    client.auth.signOut.mockResolvedValueOnce({ error: { message: 'network' } })
    expect(await service.logout()).toBe(false)
    expect(service.state.user?.id).toBe(user.id)
    expect(await service.logout()).toBe(true)
    expect(service.state.user).toBeNull()
    expect(service.state.profile).toBeNull()
  })
})

describe('profil complet (F-003)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('charge les colonnes du profil professionnel', async () => {
    const { service, query } = fixture()
    await service.initialize()
    await service.loadProfile()
    expect(query.select).toHaveBeenCalledWith(PROFILE_COLUMNS)
  })

  it('attend le profil une seule fois, même avec des appels concurrents', async () => {
    const { service, query } = fixture()
    await service.initialize()
    await Promise.all([service.ensureProfile(), service.ensureProfile()])
    expect(query.maybeSingle).toHaveBeenCalledTimes(1)
    await service.ensureProfile()
    expect(query.maybeSingle).toHaveBeenCalledTimes(1)
    expect(service.state.profile).toEqual(profile)
  })

  it('recharge le profil après une erreur', async () => {
    const { service, query } = fixture()
    await service.initialize()
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'down' } })
    await service.ensureProfile()
    expect(service.state.profileError).toBe(authMessages.profile)
    await service.ensureProfile()
    expect(query.maybeSingle).toHaveBeenCalledTimes(2)
    expect(service.state.profile).toEqual(profile)
  })

  it('retient le profil enregistré du compte courant uniquement', async () => {
    const { service, query } = fixture()
    await service.initialize()
    const completed = { ...profile, is_onboarded: true }
    service.setProfile({ ...completed, id: 'user-b' } as never)
    expect(service.state.profile).toBeNull()
    service.setProfile(completed as never)
    expect(service.state.profile).toEqual(completed)
    await service.ensureProfile()
    expect(query.maybeSingle).not.toHaveBeenCalled()
  })

  it('une requête de profil en cours ne remplace pas le profil enregistré', async () => {
    const { service, query } = fixture()
    await service.initialize()
    let resolve: (value: unknown) => void = () => {}
    query.maybeSingle.mockReturnValueOnce(new Promise((r) => {
      resolve = r
    }))
    const pending = service.loadProfile()
    const completed = { ...profile, is_onboarded: true }
    service.setProfile(completed as never)
    resolve({ data: profile, error: null })
    await pending
    expect(service.state.profile).toEqual(completed)
  })

  it('efface les brouillons de profil à la déconnexion', async () => {
    const removeItem = vi.fn()
    const clearDraftState = vi.fn()
    vi.stubGlobal('sessionStorage', { length: 1, key: () => 'manzi:profile-draft:user-a', removeItem })
    const { service } = fixture(clearDraftState)
    await service.initialize()
    expect(await service.logout()).toBe(true)
    expect(removeItem).toHaveBeenCalledWith('manzi:profile-draft:user-a')
    expect(clearDraftState).toHaveBeenCalledWith('user-a')
  })

  it('conserve le brouillon si la déconnexion échoue', async () => {
    const removeItem = vi.fn()
    const clearDraftState = vi.fn()
    vi.stubGlobal('sessionStorage', { length: 1, key: () => 'manzi:profile-draft:user-a', removeItem })
    const { service, client } = fixture(clearDraftState)
    client.auth.signOut.mockResolvedValueOnce({ error: new Error('offline') } as never)
    await service.initialize()
    expect(await service.logout()).toBe(false)
    expect(removeItem).not.toHaveBeenCalled()
    expect(clearDraftState).not.toHaveBeenCalled()
  })

  it('termine la déconnexion si le stockage de session est bloqué', async () => {
    vi.stubGlobal('sessionStorage', undefined)
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get: () => {
        throw new Error('storage blocked')
      },
    })
    const clearDraftState = vi.fn()
    const { service } = fixture(clearDraftState)
    await service.initialize()
    expect(await service.logout()).toBe(true)
    expect(clearDraftState).toHaveBeenCalledWith('user-a')
  })

  it('charge le profil du nouveau compte pendant une requête du compte précédent', async () => {
    const { service, query, event } = fixture()
    await service.initialize()
    const previous = Promise.withResolvers<{ data: unknown, error: null }>()
    const current = Promise.withResolvers<{ data: unknown, error: null }>()
    query.maybeSingle.mockReturnValueOnce(previous.promise).mockReturnValueOnce(current.promise)
    const staleLoad = service.ensureProfile()
    event('SIGNED_IN', { ...user, id: 'user-b' })
    const currentLoad = service.ensureProfile()
    previous.resolve({ data: profile, error: null })
    await staleLoad
    expect(service.ensureProfile()).toBe(currentLoad)
    current.resolve({ data: { ...profile, id: 'user-b' }, error: null })
    await currentLoad
    expect(service.state.profile?.id).toBe('user-b')
    expect(query.eq.mock.calls).toEqual([['id', 'user-a'], ['id', 'user-b']])
  })
})

describe('photo du profil', () => {
  it.each([null, '', 'http://image.invalid/a', 'javascript:alert(1)', 'https://user:pass@image.invalid/a'])('refuse une URL non sûre (%s)', (url) => {
    expect(safeAvatarUrl(url)).toBeUndefined()
  })
  it('accepte une photo HTTPS', () => {
    expect(safeAvatarUrl('https://image.invalid/photo.png')).toBe('https://image.invalid/photo.png')
  })
})

describe('configuration publique', () => {
  it.each([
    { supabaseUrl: '', supabasePublishableKey: '' },
    { supabaseUrl: 'https://project.supabase.co', supabasePublishableKey: 'sb_secret_forbidden' },
    { supabaseUrl: 'invalid-url', supabasePublishableKey: 'sb_publishable_test' },
  ])('refuse une configuration absente ou dangereuse', (config) => {
    expect(createBrowserClient(config)).toBeNull()
  })
})
