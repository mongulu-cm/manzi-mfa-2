import { afterEach, describe, expect, it, vi } from 'vitest'
import { memberDestination, memberEntry, memberSection, rememberMemberDestination, takeMemberDestination } from '../../apps/plateforme/app/utils/member-destination'

describe('destination après connexion à la plateforme', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reprend une annonce, une liste filtrée ou une page membre interne', () => {
    expect(memberDestination('/offres/8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11#job-offer-title')).toBe('/offres/8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11#job-offer-title')
    expect(memberDestination('/offres?type=stage')).toBe('/offres?type=stage')
    expect(memberDestination('/mes-offres')).toBe('/mes-offres')
    expect(memberDestination('/annuaire')).toBe('/annuaire')
    expect(memberDestination('/profil/')).toBe('/profil')
  })

  it.each([undefined, [], '/', '/login', '/onboarding?etape=role', '/auth/callback', '/api/auth/linkedin',
    'https://example.invalid/offres', '//example.invalid', '/\\example.invalid', '/%2fexample.invalid', '/offres/../login',
  ].map(value => [value]))('revient à l’annuaire pour une entrée non valable (%s)', (value) => {
    expect(memberDestination(value)).toBe('/annuaire')
  })

  it('transmet le retour entre connexion et onboarding sans encombrer les liens ordinaires', () => {
    expect(memberEntry('/login', '/')).toBe('/login')
    expect(memberEntry('/login', '/annuaire')).toBe('/login')
    expect(memberEntry('/login', '/offres')).toEqual({ path: '/login', query: { retour: '/offres' } })
    expect(memberEntry('/onboarding', '/offres/publier')).toEqual({ path: '/onboarding', query: { retour: '/offres/publier' } })
    expect(memberEntry('/login', '/offres?type=stage')).toEqual({ path: '/login', query: { retour: '/offres?type=stage' } })
  })

  it('indique la rubrique du catalogue, du profil ou des offres gérées sur les pages correspondantes', () => {
    expect(memberSection('/')).toBe('/annuaire')
    expect(memberSection('/OFFRES/')).toBe('/offres')
    expect(memberSection('/profil/')).toBe('/profil')
    expect(memberSection('/mes-offres')).toBe('/mes-offres')
    expect(memberSection('/annuaire')).toBe('/annuaire')
    expect(memberSection('/offres/publier')).toBe('/mes-offres')
    expect(memberSection('/offres/8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11')).toBe('/offres')
    expect(memberSection('/offres/8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11', 'mes-offres')).toBe('/mes-offres')
    expect(memberSection('/auth/callback')).toBeNull()
  })

  it('consomme une seule fois le retour mémorisé pendant OAuth', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => data.get(key),
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    })
    rememberMemberDestination('/offres?type=stage')
    expect(takeMemberDestination()).toBe('/offres?type=stage')
    expect(takeMemberDestination()).toBe('/annuaire')
  })

  it('permet la connexion quand le stockage est désactivé', () => {
    const blocked = () => {
      throw new Error('Stockage indisponible')
    }
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, removeItem: blocked })
    expect(() => rememberMemberDestination('/profil')).not.toThrow()
    expect(takeMemberDestination()).toBe('/annuaire')
  })
})
