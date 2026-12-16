import { isJobOfferId } from './job-offers'

const home = '/offres'
const origin = 'https://plateforme.invalid'
const storageKey = 'manzi:oauth-destination'
const memberPaths = new Set([home, '/offres/publier', '/mes-offres', '/annuaire', '/profil'])
const offerPrefix = '/offres/'

export function normalizedMemberPath(path: string): string {
  return path.replace(/\/+$/, '').toLowerCase() || '/'
}

const memberSections = new Map<string, '/offres' | '/mes-offres' | '/annuaire' | '/profil'>([
  ['/', home], [home, home], ['/annuaire', '/annuaire'], ['/profil', '/profil'], ['/mes-offres', '/mes-offres'], ['/offres/publier', '/mes-offres'],
])

export function memberSection(path: string, origin?: unknown) {
  const canonical = normalizedMemberPath(path)
  const section = memberSections.get(canonical)
  if (section) return section
  if (canonical.startsWith(offerPrefix)) return origin === 'mes-offres' ? '/mes-offres' : home
  return null
}

/** Le retour cible une route membre connue, jamais un nouveau départ OAuth. */
export function memberDestination(value?: unknown): string {
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || !URL.canParse(value, origin)) return home
  const url = new URL(value, origin)
  if (url.origin !== origin) return home
  const path = normalizedMemberPath(url.pathname)
  if (path === '/') return `${home}${url.search}${url.hash}`
  if (memberPaths.has(path) || (path.startsWith(offerPrefix) && isJobOfferId(path.slice(offerPrefix.length)))) {
    return `${path}${url.search}${url.hash}`
  }
  return home
}

export function memberEntry(path: '/login' | '/onboarding', destination?: unknown) {
  const retour = memberDestination(destination)
  return retour === home ? path : { path, query: { retour } }
}

// Le fournisseur revient sur une URL fixe. Le retour ne traverse que l’onglet initiateur.
export function rememberMemberDestination(value?: unknown) {
  try {
    globalThis.sessionStorage?.setItem(storageKey, memberDestination(value))
  }
  catch { /* La connexion reste possible si le stockage est indisponible. */ }
}

export function takeMemberDestination(): string {
  try {
    const value = globalThis.sessionStorage?.getItem(storageKey)
    globalThis.sessionStorage?.removeItem(storageKey)
    return memberDestination(value)
  }
  catch {
    return home
  }
}
