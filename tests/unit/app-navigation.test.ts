import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveAppUrl, useAppNavigation } from '../../apps/vitrine/app/composables/useAppNavigation'

describe('résolution d’URL applicative', () => {
  it('construit l’URL de login avec une base valide', () => {
    expect(resolveAppUrl('http://localhost:3001', '/login')).toBe('http://localhost:3001/login')
    expect(resolveAppUrl('https://app.manzi-mfa-2.mongulu.cm/', '/login')).toBe('https://app.manzi-mfa-2.mongulu.cm/login')
  })

  it('renvoie null si la base est absente ou vide', () => {
    expect(resolveAppUrl(undefined, '/login')).toBeNull()
    expect(resolveAppUrl('', '/login')).toBeNull()
  })

  it('renvoie null si la base est une URL invalide', () => {
    expect(resolveAppUrl('not-a-valid-url', '/login')).toBeNull()
  })

  it('refuse les protocoles autres que HTTP et HTTPS', () => {
    expect(resolveAppUrl('ftp://app.example.com', '/login')).toBeNull()
    expect(resolveAppUrl('file:///tmp/app', '/login')).toBeNull()
  })
})

describe('composable useAppNavigation', () => {
  beforeEach(() => {
    vi.stubGlobal('useRequestURL', () => new URL('http://localhost:3000'))
    vi.stubGlobal('computed', (fn: () => unknown) => ({ value: fn() }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fournit l’URL de login et indique que l’app est configurée', () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { appUrl: 'http://localhost:3001' } }))

    const nav = useAppNavigation()
    expect(nav.isAppConfigured.value).toBe(true)
    expect(nav.getLoginUrl()).toBe('http://localhost:3001/login')
    expect(nav.supportEmail).toBe('collectif@mongulu.cm')
  })

  it.each([
    ['manzi-mfa-2.mongulu.cm', 'app.manzi-mfa-2.mongulu.cm'],
    ['feat-f-003-profil-mentor-mentore.manzi-mfa-2.mongulu.cm', 'feat-f-003-profil-mentor-mentore.app.manzi-mfa-2.mongulu.cm'],
    ['manzi-mfa-2.mongulu.workers.dev', 'manzi-mfa-2-app.mongulu.workers.dev'],
    ['feat-f-003-profil-mentor-mentore-manzi-mfa-2.mongulu.workers.dev', 'feat-f-003-profil-mentor-mentore-manzi-mfa-2-app.mongulu.workers.dev'],
  ])('relie la vitrine %s au Worker de la plateforme correspondant', (siteHost, appHost) => {
    vi.stubGlobal('useRequestURL', () => new URL(`https://${siteHost}/ressources`))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { appUrl: 'https://app.stewdy.com' } }))

    const nav = useAppNavigation()
    expect(nav.isAppConfigured.value).toBe(true)
    expect(nav.getLoginUrl()).toBe(`https://${appHost}/login`)
  })

  it.each([
    ['84ab3718', 'codex/21-annuaire-membres'],
    ['fea0b157', 'Codex/21-annuaire-membres'],
    ['84ab3718-codex-21-annuaire-membres', ''],
    ['84ab3718-codex-21-annuaire-membres', 'autre-branche'],
    ['codex-21-annuaire-membres', 'autre-branche'],
  ])('ouvre la plateforme stable depuis la vitrine %s (branche %s)', (prefix, previewBranch) => {
    vi.stubGlobal('useRequestURL', () => new URL(`https://${prefix}.manzi-mfa-2.mongulu.cm`))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { previewBranch } }))
    expect(useAppNavigation().getLoginUrl()).toBe('https://codex-21-annuaire-membres.app.manzi-mfa-2.mongulu.cm/login')
  })

  it.each([
    ['84ab3718-feature', '84AB3718/feature'],
    ['84ab3718', '84ab3718'],
  ])('préserve le nom stable %s même s’il ressemble à un déploiement', (prefix, previewBranch) => {
    vi.stubGlobal('useRequestURL', () => new URL(`https://${prefix}.manzi-mfa-2.mongulu.cm`))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { previewBranch } }))
    expect(useAppNavigation().getLoginUrl()).toBe(`https://${prefix}.app.manzi-mfa-2.mongulu.cm/login`)
  })

  it.each([undefined, '', 'a'.repeat(64)])('ne renvoie pas vers la production si la branche est indisponible (%s)', (previewBranch) => {
    vi.stubGlobal('useRequestURL', () => new URL('https://84ab3718.manzi-mfa-2.mongulu.cm'))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { previewBranch, appUrl: 'https://app.manzi-mfa-2.mongulu.cm' } }))
    expect(useAppNavigation().isAppConfigured.value).toBe(false)
  })

  it.each([undefined, '', 'not-a-valid-url', 'ftp://app.example.com'])('fournit le lien de contact pour une configuration inutilisable : %s', (appUrl) => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { appUrl } }))

    const nav = useAppNavigation()
    expect(nav.isAppConfigured.value).toBe(false)
    expect(nav.getLoginUrl()).toBe('mailto:collectif@mongulu.cm?subject=Contact%20Manzi-mfa')
  })
})
