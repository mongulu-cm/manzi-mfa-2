import { effectScope, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useProfileDraft } from '../../apps/plateforme/app/composables/useProfileDraft'
import {
  clearProfileDraft,
  clearProfileDrafts,
  emptyDraft,
  isOnboardingPath,
  onboardingRedirect,
  onboardingSteps,
  parseStep,
  profileDraftStateKey,
  readDraft,
  reachableStep,
  skipsOnboarding,
  writeDraft,
  type ProfileDraft,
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
  removeItem() { throw new Error('blocked') },
} as unknown as Storage

describe('étapes', () => {
  it('montre les étapes du parcours choisi après le rôle et la méthode', () => {
    expect(onboardingSteps(null).map(step => step.id)).toEqual(['role', 'methode'])
    expect(onboardingSteps('manual').map(step => step.id)).toEqual(['role', 'methode', 'identite', 'parcours', 'expertise'])
    expect(onboardingSteps('linkedin').map(step => step.id)).toEqual(['role', 'methode', 'linkedin', 'relecture'])
  })

  it('revient à la première étape pour une valeur inconnue', () => {
    expect(parseStep('expertise')).toBe('expertise')
    expect(parseStep('admin')).toBe('role')
    expect(parseStep(undefined)).toBe('role')
  })

  it('refuse une étape demandée tant que ses prérequis manquent', () => {
    const draft = emptyDraft()
    expect(reachableStep(draft, 'expertise', false)).toBe('role')
    draft.input.role = 'mentor'
    expect(reachableStep(draft, 'expertise', false)).toBe('methode')
    draft.method = 'manual'
    expect(reachableStep(draft, 'expertise', false)).toBe('identite')
    draft.input.displayName = 'Awa'
    expect(reachableStep(draft, 'expertise', false)).toBe('parcours')
    expect(reachableStep(draft, 'linkedin', false)).toBe('methode')
  })

  it('reprend une étape accessible et permet le retour à une étape antérieure', () => {
    const draft = emptyDraft({ displayName: 'Awa' })
    draft.input.role = 'mentee'
    draft.method = 'manual'
    draft.step = 'parcours'
    expect(reachableStep(draft, undefined, false)).toBe('parcours')
    expect(reachableStep(draft, 'identite', false)).toBe('identite')
    expect(reachableStep(draft, 'role', false)).toBe('role')
    expect(reachableStep(draft, 'methode', false)).toBe('methode')
  })

  it('exige un aperçu du même import pour permettre la relecture', () => {
    const draft = emptyDraft({ displayName: 'Awa' })
    draft.input.role = 'mentor'
    draft.method = 'linkedin'
    expect(reachableStep(draft, 'relecture', false)).toBe('linkedin')
    expect(reachableStep(draft, 'relecture', true)).toBe('relecture')
    expect(reachableStep(draft, 'linkedin', true)).toBe('linkedin')
    expect(reachableStep(draft, 'parcours', true)).toBe('methode')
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
    const draft: ProfileDraft = { ...emptyDraft({ displayName: 'Awa' }), step: 'parcours', method: 'manual' }
    draft.input.role = 'mentor'
    draft.input.yearsOfExperience = 4
    writeDraft(storage, 'user-a', draft)
    expect(readDraft(storage, 'user-a')).toEqual(draft)
    expect(profileDraftStateKey('user-a')).toBe('profile-draft:user-a')
    expect(onboardingRedirect('/onboarding/', { is_onboarded: true })).toBe('/annuaire')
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
    const { input } = emptyDraft()
    storage.setItem('manzi:profile-draft:user-a', JSON.stringify({ step: 'expertise', input }))
    expect(readDraft(storage, 'user-a')?.method).toBe('manual')
    storage.setItem('manzi:profile-draft:user-b', JSON.stringify({ step: 'identite', manual: true, input }))
    expect(readDraft(storage, 'user-b')?.method).toBe('manual')
  })

  it('ne persiste ni reçu, ni aperçu, ni corrections issues de l’import', () => {
    const storage = new MemoryStorage()
    const draft: ProfileDraft & { receipt: string, preview: object } = {
      ...emptyDraft(),
      step: 'relecture',
      method: 'linkedin',
      receipt: 'secret',
      preview: { details: { company: 'Activité importée' } },
    }
    writeDraft(storage, 'user-a', draft)
    const raw = JSON.parse(storage.getItem('manzi:profile-draft:user-a') ?? '')
    expect(raw).toEqual({ ...emptyDraft(), step: 'linkedin', method: 'linkedin' })
  })

  it('efface seulement le brouillon du profil enregistré', () => {
    const storage = new MemoryStorage()
    writeDraft(storage, 'user-a', emptyDraft())
    writeDraft(storage, 'user-b', emptyDraft())
    clearProfileDraft(storage, 'user-a')
    expect(readDraft(storage, 'user-a')).toBeNull()
    expect(readDraft(storage, 'user-b')).toEqual(emptyDraft())
  })

  it('change de brouillon avec le compte sans enregistrer ses réponses sous un autre identifiant', () => {
    const storage = new MemoryStorage()
    const existing = emptyDraft({ displayName: 'Awa' })
    writeDraft(storage, 'user-a', existing)
    const user = ref<string | undefined>('user-a')
    const scope = effectScope()
    vi.stubGlobal('sessionStorage', storage)
    vi.stubGlobal('useNuxtApp', () => ({ runWithContext: (fn: () => unknown) => fn() }))
    vi.stubGlobal('useState', (_key: string, init: () => ProfileDraft) => ref(init()))
    const clearState = vi.fn()
    vi.stubGlobal('clearNuxtState', clearState)

    try {
      const { draft, clear } = scope.run(() => useProfileDraft(user, () => ({ displayName: 'Jordan' })))!
      expect(draft.value.input.displayName).toBe('Awa')
      draft.value.input.headline = 'Développeuse'
      user.value = undefined
      expect(draft.value).toEqual(emptyDraft())
      user.value = 'user-b'
      expect(draft.value).toEqual(emptyDraft({ displayName: 'Jordan' }))
      draft.value.input.headline = 'Analyste'
      expect(readDraft(storage, 'user-a')?.input.headline).toBe('Développeuse')
      expect(readDraft(storage, 'user-b')?.input.headline).toBe('Analyste')
      clear('user-b')
      draft.value.input.headline = 'Modification tardive'
      expect(readDraft(storage, 'user-b')).toBeNull()
      expect(readDraft(storage, 'user-a')?.input.headline).toBe('Développeuse')
      expect(clearState).toHaveBeenCalledWith(profileDraftStateKey('user-b'))
      user.value = 'user-a'
      draft.value.input.headline = 'Architecte'
      expect(readDraft(storage, 'user-a')?.input.headline).toBe('Architecte')
    }
    finally {
      scope.stop()
      vi.unstubAllGlobals()
    }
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
    expect(() => clearProfileDraft(undefined, 'user-a')).not.toThrow()
    expect(readDraft(failing, 'user-a')).toBeNull()
    expect(() => writeDraft(failing, 'user-a', emptyDraft())).not.toThrow()
    expect(() => clearProfileDrafts(failing)).not.toThrow()
    expect(() => clearProfileDraft(failing, 'user-a')).not.toThrow()
  })
})

describe('skipsOnboarding', () => {
  it.each([['/login', true], ['/LOGIN/', true], ['/auth/callback', true], ['/auth/', true], ['/', false], ['/onboarding', false], ['/authentification', false]])('%s → %s', (path, expected) => {
    expect(skipsOnboarding(path)).toBe(expected)
  })
})

describe('onboardingRedirect', () => {
  it.each([['/onboarding', true], ['/OnBoarding//', true], ['/auth/callback', false], ['/onboarding/identite', false]])('%s → %s', (path, expected) => {
    expect(isOnboardingPath(path)).toBe(expected)
  })

  it.each([
    ['/', { is_onboarded: false }, '/onboarding'],
    ['/autre', { is_onboarded: false }, '/onboarding'],
    ['/onboarding', { is_onboarded: false }, undefined],
    ['/onboarding', { is_onboarded: true }, '/annuaire'],
    ['/', { is_onboarded: true }, undefined],
    ['/', null, undefined],
    ['/onboarding', null, undefined],
  ] as const)('%s avec %j → %s', (path, profile, target) => {
    expect(onboardingRedirect(path, profile)).toBe(target)
  })

  it('conserve le lien demandé à l’entrée et à la sortie du parcours', () => {
    const detail = '/offres/150ca4f3-ed00-4d83-a880-d7000dadb047?type=stage'
    const entry = onboardingRedirect(detail.split('?')[0]!, { is_onboarded: false }, { fullPath: detail })
    expect(entry).toEqual({ path: '/onboarding', query: { retour: detail } })
    expect(onboardingRedirect('/OnBoarding/', { is_onboarded: true }, { retour: detail })).toBe(detail)
    expect(onboardingRedirect('/onboarding/', { is_onboarded: true }, { retour: '//exemple.net/offres' })).toBe('/annuaire')
  })
})
