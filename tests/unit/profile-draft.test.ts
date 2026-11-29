import { describe, expect, it } from 'vitest'
import {
  clearProfileDrafts,
  emptyDraft,
  onboardingRedirect,
  ONBOARDING_STEPS,
  parseStep,
  profileDraftStateKey,
  readDraft,
  skipsOnboarding,
  stepIndex,
  writeDraft,
} from '../../apps/plateforme/app/utils/profile-draft'

class MemoryStorage implements Storage {
  private items = new Map<string, string>()
  get length() { return this.items.size }
  clear() { this.items.clear() }
  getItem(key: string) { return this.items.get(key) ?? null }
  key(index: number) { return [...this.items.keys()][index] ?? null }
  removeItem(key: string) { this.items.delete(key) }
  setItem(key: string, value: string) { this.items.set(key, String(value)) }
}

const failing = {
  get length(): number { throw new Error('blocked') },
  getItem() { throw new Error('blocked') },
  setItem() { throw new Error('blocked') },
} as unknown as Storage

describe('étapes', () => {
  it('ordonne rôle, identité, parcours et expertise', () => {
    expect(ONBOARDING_STEPS.map(step => step.id)).toEqual(['role', 'identite', 'parcours', 'expertise'])
    expect(stepIndex('parcours')).toBe(2)
  })

  it('revient à la première étape pour une valeur inconnue', () => {
    expect(parseStep('expertise')).toBe('expertise')
    expect(parseStep('admin')).toBe('role')
    expect(parseStep(undefined)).toBe('role')
  })
})

describe('brouillon', () => {
  it('préremplit le nom depuis LinkedIn', () => {
    expect(emptyDraft({ displayName: '  Awa  ' }).input.displayName).toBe('Awa')
    expect(emptyDraft({ displayName: null }).input.displayName).toBe('')
    expect(emptyDraft().step).toBe('role')
  })

  it('relit le brouillon écrit pour le même utilisateur seulement', () => {
    const storage = new MemoryStorage()
    const draft = { ...emptyDraft({ displayName: 'Awa' }), step: 'parcours' as const, manual: true }
    draft.input.role = 'mentor'
    draft.input.yearsOfExperience = 4
    writeDraft(storage, 'user-a', draft)
    expect(readDraft(storage, 'user-a')).toEqual(draft)
    expect(profileDraftStateKey('user-a')).toBe('profile-draft:user-a')
    expect(onboardingRedirect('/onboarding/', { is_onboarded: true })).toBe('/')
    expect(readDraft(storage, 'user-b')).toBeNull()
  })

  it.each([
    'pas du json',
    JSON.stringify(null),
    JSON.stringify({ step: 'role' }),
    JSON.stringify({ step: 'role', input: { ...emptyDraft().input, role: 'admin' } }),
    JSON.stringify({ step: 'role', input: { ...emptyDraft().input, headline: 3 } }),
    JSON.stringify({ step: 'role', input: { ...emptyDraft().input, yearsOfExperience: '4' } }),
    JSON.stringify({ step: 'role', input: { ...emptyDraft().input, skills: [1] } }),
    JSON.stringify({ step: 'role', input: { ...emptyDraft().input, skills: 'go' } }),
  ])('ignore un brouillon altéré : %s', (raw) => {
    const storage = new MemoryStorage()
    storage.setItem('manzi:profile-draft:user-a', raw)
    expect(readDraft(storage, 'user-a')).toBeNull()
  })

  it('ignore les clés inconnues du brouillon', () => {
    const storage = new MemoryStorage()
    storage.setItem('manzi:profile-draft:user-a', JSON.stringify({ step: 'role', input: { ...emptyDraft().input, isAdmin: true } }))
    expect(readDraft(storage, 'user-a')?.input).not.toHaveProperty('isAdmin')
  })

  it('reprend un ancien brouillon déjà avancé dans le parcours manuel', () => {
    const storage = new MemoryStorage()
    writeDraft(storage, 'user-a', { ...emptyDraft(), step: 'expertise' })
    expect(readDraft(storage, 'user-a')?.manual).toBe(true)
  })

  it('corrige une étape inconnue sans perdre les réponses', () => {
    const storage = new MemoryStorage()
    storage.setItem('manzi:profile-draft:user-a', JSON.stringify({ step: '???', input: emptyDraft({ displayName: 'Awa' }).input }))
    expect(readDraft(storage, 'user-a')).toMatchObject({ step: 'role', input: { displayName: 'Awa' } })
  })

  it('supprime tous les brouillons et seulement eux', () => {
    const storage = new MemoryStorage()
    writeDraft(storage, 'user-a', emptyDraft())
    writeDraft(storage, 'user-b', emptyDraft())
    storage.setItem('autre', 'conservé')
    clearProfileDrafts(storage)
    expect(storage.length).toBe(1)
    expect(storage.getItem('autre')).toBe('conservé')
  })

  it('reste fonctionnel sans stockage ou avec un stockage bloqué', () => {
    expect(readDraft(undefined, 'user-a')).toBeNull()
    expect(() => writeDraft(undefined, 'user-a', emptyDraft())).not.toThrow()
    expect(() => clearProfileDrafts(undefined)).not.toThrow()
    expect(readDraft(failing, 'user-a')).toBeNull()
    expect(() => writeDraft(failing, 'user-a', emptyDraft())).not.toThrow()
    expect(() => clearProfileDrafts(failing)).not.toThrow()
  })
})

describe('skipsOnboarding', () => {
  it.each([['/login', true], ['/auth/callback', true], ['/', false], ['/onboarding', false], ['/authentification', false]])('%s → %s', (path, expected) => {
    expect(skipsOnboarding(path)).toBe(expected)
  })
})

describe('onboardingRedirect', () => {
  it.each([
    ['/', { is_onboarded: false }, '/onboarding'],
    ['/autre', { is_onboarded: false }, '/onboarding'],
    ['/onboarding', { is_onboarded: false }, undefined],
    ['/onboarding', { is_onboarded: true }, '/'],
    ['/', { is_onboarded: true }, undefined],
    ['/', null, undefined],
    ['/onboarding', null, undefined],
  ] as const)('%s avec %j → %s', (path, profile, target) => {
    expect(onboardingRedirect(path, profile)).toBe(target)
  })
})
