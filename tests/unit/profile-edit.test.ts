import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import {
  createProfileEditor,
  PROFILE_COLUMNS,
  prepareProfileEdit,
  profileEditDraft,
  profileEditMessages,
  profileExperienceLabel,
  profileLinkedInHref,
  profileNeedsTechCatalog,
  saveProfileEdit,
  type ProfileRecord,
} from '../../apps/plateforme/app/utils/profile'

const profile: ProfileRecord = {
  id: 'user-a',
  display_name: 'Awa Ndiaye',
  avatar_url: null,
  created_at: '2026-12-01T00:00:00Z',
  role: 'mentor',
  headline: 'Architecte cloud',
  company_or_school: 'Mongulu',
  years_of_experience: 8,
  linkedin_url: 'https://www.linkedin.com/in/awa-exemple',
  skills: ['typescript', 'archived-skill'],
  is_onboarded: true,
  is_active: false,
  can_publish_jobs: false,
}

const imported: ProfileRecord = {
  ...profile,
  headline: null,
  company_or_school: null,
  years_of_experience: null,
  linkedin_details: {
    company: null,
    school: 'Université de Douala',
    experienceMonths: 7,
    experience: [{ title: 'Stage', company: 'Atelier', start: 'Apr 2026', end: 'Oct 2026' }],
    education: [],
  },
  linkedin_skills: ['Rust'],
}

const catalog = new Set(['typescript', 'docker'])

function tableClient(result: unknown) {
  const maybeSingle = vi.fn(async () => result)
  const select = vi.fn(() => ({ maybeSingle }))
  const eq = vi.fn(() => ({ eq, select }))
  const update = vi.fn(() => ({ eq }))
  const from = vi.fn(() => ({ update }))
  return { client: { from } as unknown as SupabaseClient, from, update, eq, select, maybeSingle }
}

describe('prepareProfileEdit', () => {
  it('reprend les champs éditables sans partager le tableau du profil', () => {
    const draft = profileEditDraft(profile)
    expect(draft).toEqual({
      displayName: 'Awa Ndiaye',
      headline: 'Architecte cloud',
      companyOrSchool: 'Mongulu',
      yearsOfExperience: '8',
      linkedinUrl: 'https://www.linkedin.com/in/awa-exemple',
      skills: ['typescript', 'archived-skill'],
    })
    draft.skills.push('docker')
    expect(profile.skills).toEqual(['typescript', 'archived-skill'])
  })

  it('normalise les modifications et omet les champs déjà enregistrés', () => {
    expect(prepareProfileEdit(profile, {
      ...profileEditDraft(profile),
      displayName: '  Awa M. Ndiaye ',
      headline: '  Architecte cloud ',
      companyOrSchool: ' Institut Mongulu ',
      yearsOfExperience: '09',
      linkedinUrl: ' ',
    })).toEqual({
      payload: {
        display_name: 'Awa M. Ndiaye', company_or_school: 'Institut Mongulu', years_of_experience: 9, linkedin_url: null,
      },
      errors: {},
    })
  })

  it('préserve les champs optionnels absents d’un profil importé', () => {
    const draft = profileEditDraft(imported)
    expect([draft.headline, draft.companyOrSchool, draft.yearsOfExperience]).toEqual(['', '', ''])
    expect(prepareProfileEdit(imported, { ...draft, displayName: 'Awa Ndiaye Sy', skills: ['docker'] }, catalog))
      .toEqual({ payload: { display_name: 'Awa Ndiaye Sy' }, errors: {} })
  })

  it('permet de renseigner ou d’effacer des valeurs facultatives d’un profil importé', () => {
    const withCareer = { ...imported, headline: 'Ingénieure', company_or_school: 'Atelier', years_of_experience: 0 }
    expect(prepareProfileEdit(withCareer, { ...profileEditDraft(withCareer), headline: '', companyOrSchool: ' ', yearsOfExperience: '' }))
      .toEqual({ payload: { headline: null, company_or_school: null, years_of_experience: null }, errors: {} })
    expect(prepareProfileEdit(imported, { ...profileEditDraft(imported), headline: 'Ingénieure', yearsOfExperience: '0' }))
      .toEqual({ payload: { headline: 'Ingénieure', years_of_experience: 0 }, errors: {} })
  })

  it('contrôle chaque champ modifié selon les règles métier du parcours manuel', () => {
    const { errors } = prepareProfileEdit(profile, {
      ...profileEditDraft(profile),
      displayName: 'A', headline: ' ', companyOrSchool: 'a'.repeat(121), yearsOfExperience: '1.5', linkedinUrl: 'https://example.invalid',
    })
    expect(Object.keys(errors)).toEqual(['displayName', 'headline', 'companyOrSchool', 'yearsOfExperience', 'linkedinUrl'])
    expect(prepareProfileEdit(profile, { ...profileEditDraft(profile), displayName: '👋'.repeat(80), yearsOfExperience: '70' }).errors).toEqual({})
  })

  it.each(['', '71', '-1', '1e1', '8,5'])('refuse %j années sur le parcours manuel', (yearsOfExperience) => {
    expect(prepareProfileEdit(profile, { ...profileEditDraft(profile), yearsOfExperience }).errors.yearsOfExperience).toBeDefined()
  })

  it('autorise une correction sans obliger à resaisir les anciennes valeurs courtes', () => {
    const older = { ...profile, display_name: 'A', headline: 'X', company_or_school: 'Y' }
    expect(prepareProfileEdit(older, { ...profileEditDraft(older), yearsOfExperience: '10' }))
      .toEqual({ payload: { years_of_experience: 10 }, errors: {} })
  })

  it('préserve les technologies hors catalogue et contrôle les nouveaux choix', () => {
    const draft = profileEditDraft(profile)
    expect(prepareProfileEdit(profile, { ...draft, skills: ['archived-skill', 'typescript'] }, catalog))
      .toEqual({ payload: {}, errors: {} })
    expect(prepareProfileEdit(profile, { ...draft, skills: ['docker', 'docker'] }, catalog))
      .toEqual({ payload: { skills: ['docker', 'archived-skill'] }, errors: {} })
    expect(prepareProfileEdit(profile, { ...draft, skills: ['inventee'] }, catalog).errors.skills).toBeDefined()
    const largeCatalog = new Set(Array.from({ length: 30 }, (_, index) => `tech-${index}`))
    expect(prepareProfileEdit(profile, { ...draft, skills: [...largeCatalog] }, largeCatalog).errors.skills)
      .toBe('Sélectionnez au maximum 30 technologies.')
    expect(prepareProfileEdit(profile, { ...draft, skills: [] })).toEqual({ payload: {}, errors: {} })
  })
})

describe('saveProfileEdit', () => {
  it('écrit uniquement les colonnes modifiées sur le profil complet du compte courant', async () => {
    const row = { ...imported, headline: 'Développeuse', company_or_school: 'Collectif', years_of_experience: 5 }
    const { client, from, update, eq, select } = tableClient({ data: row, error: null })
    const draft = { ...profileEditDraft(imported), headline: ' Développeuse ', companyOrSchool: 'Collectif', yearsOfExperience: '5' }
    await expect(saveProfileEdit(client, imported.id, imported, draft)).resolves.toEqual({ ok: true, profile: row })
    expect(from).toHaveBeenCalledExactlyOnceWith('profiles')
    expect(update).toHaveBeenCalledExactlyOnceWith({ headline: 'Développeuse', company_or_school: 'Collectif', years_of_experience: 5 })
    expect(eq.mock.calls).toEqual([['id', imported.id], ['is_onboarded', true]])
    expect(select).toHaveBeenCalledExactlyOnceWith(PROFILE_COLUMNS)
  })

  it('ne lance aucune requête pour une saisie inchangée, invalide ou une session obsolète', async () => {
    const { client, from } = tableClient({})
    const draft = profileEditDraft(profile)
    await expect(saveProfileEdit(client, profile.id, profile, draft)).resolves.toEqual({ ok: true, profile: null })
    await expect(saveProfileEdit(client, profile.id, profile, { ...draft, displayName: '' })).resolves.toEqual({ ok: false, code: 'invalid' })
    await expect(saveProfileEdit(client, 'user-b', profile, draft)).resolves.toEqual({ ok: false, code: 'not_found' })
    await expect(saveProfileEdit(client, profile.id, { ...profile, is_onboarded: false }, draft)).resolves.toEqual({ ok: false, code: 'not_found' })
    await expect(saveProfileEdit(null, profile.id, profile, draft)).resolves.toEqual({ ok: false, code: 'unavailable' })
    expect(from).not.toHaveBeenCalled()
  })

  it.each([
    [{ code: '23514', message: 'private constraint detail' }, 'invalid'],
    [{ code: '22P02', message: 'private database detail' }, 'invalid'],
    [{ code: '22001' }, 'invalid'],
    [{ code: '42501', message: 'private permission detail' }, 'unavailable'],
    [null, 'not_found'],
  ])('renvoie un code stable pour une réponse %j', async (error, code) => {
    const { client } = tableClient({ data: null, error })
    await expect(saveProfileEdit(client, profile.id, profile, { ...profileEditDraft(profile), headline: 'Développeuse' }))
      .resolves.toEqual({ ok: false, code })
  })

  it('refuse une ligne qui ne correspond pas au profil complet demandé', async () => {
    const draft = { ...profileEditDraft(profile), headline: 'Développeuse' }
    for (const data of [{ ...profile, id: 'user-b' }, { ...profile, is_onboarded: false }]) {
      const { client } = tableClient({ data, error: null })
      await expect(saveProfileEdit(client, profile.id, profile, draft)).resolves.toEqual({ ok: false, code: 'not_found' })
    }
  })

  it('traite une interruption du réseau comme une indisponibilité', async () => {
    const { client, maybeSingle } = tableClient(null)
    maybeSingle.mockRejectedValueOnce(new TypeError('offline'))
    await expect(saveProfileEdit(client, profile.id, profile, { ...profileEditDraft(profile), yearsOfExperience: '4' }))
      .resolves.toEqual({ ok: false, code: 'unavailable' })
  })
})

function editorFixture(result: unknown) {
  const table = tableClient(result)
  const state = reactive<{ user: { id: string } | null, profile: ProfileRecord | null, signingOut: boolean }>({
    user: { id: profile.id },
    profile,
    signingOut: false,
  })
  const setProfile = vi.fn((saved: ProfileRecord) => {
    state.profile = saved
  })
  return { editor: createProfileEditor(table.client, { state, setProfile }), state, setProfile, ...table }
}

describe('createProfileEditor', () => {
  const updated = { ...profile, headline: 'Développeuse' }
  const draft = { ...profileEditDraft(profile), headline: 'Développeuse' }

  it('ouvre le profil complet du compte courant et revient au résumé après enregistrement', async () => {
    const { editor, state, setProfile } = editorFixture({ data: updated, error: null })
    expect(editor.profile.value).toEqual(profile)
    expect(editor.start()).toBe(true)
    expect(editor.editingProfile.value).toBe(state.profile)
    await expect(editor.submit(draft)).resolves.toBe(true)
    expect(setProfile).toHaveBeenCalledExactlyOnceWith(updated)
    expect(editor.editingProfile.value).toBeNull()
    expect(editor.saving.value).toBe(false)
    expect(editor.notice.value).toBe('Votre profil a été mis à jour.')
    expect(editor.start()).toBe(true)
    expect(editor.notice.value).toBe('')
    editor.dispose()
  })

  it('ignore la soumission sans édition ou pendant la déconnexion et annule sans requête', async () => {
    const { editor, state, from } = editorFixture({})
    await expect(editor.submit(draft)).resolves.toBe(false)
    state.signingOut = true
    expect(editor.start()).toBe(false)
    state.signingOut = false
    state.profile = { ...profile, is_onboarded: false }
    expect(editor.start()).toBe(false)
    state.profile = { ...profile, id: 'user-b' }
    expect(editor.start()).toBe(false)
    state.profile = profile
    expect(editor.start()).toBe(true)
    state.signingOut = true
    await expect(editor.submit(draft)).resolves.toBe(false)
    expect(editor.cancel()).toBe(true)
    expect(editor.editingProfile.value).toBeNull()
    expect(from).not.toHaveBeenCalled()
    editor.dispose()
  })

  it('conserve l’édition après une erreur et permet de réessayer', async () => {
    const { editor, maybeSingle } = editorFixture({ data: updated, error: null })
    maybeSingle.mockResolvedValueOnce({ data: null, error: { code: '42501' } })
    editor.start()
    await expect(editor.submit(draft)).resolves.toBe(false)
    expect(editor.saveError.value).toBe(profileEditMessages.unavailable)
    expect(editor.editingProfile.value).toEqual(profile)
    await expect(editor.submit(draft)).resolves.toBe(true)
    expect(editor.saveError.value).toBe('')
    expect(editor.editingProfile.value).toBeNull()
    editor.dispose()
  })

  it('revient au résumé sans requête pour une édition inchangée', async () => {
    const { editor, from, setProfile } = editorFixture({})
    editor.start()
    await expect(editor.submit(profileEditDraft(profile))).resolves.toBe(true)
    expect(editor.notice.value).toBe('Aucune modification à enregistrer.')
    expect(from).not.toHaveBeenCalled()
    expect(setProfile).not.toHaveBeenCalled()
    editor.dispose()
  })

  it('empêche les doubles soumissions et ignore la réponse après une nouvelle session', async () => {
    const { editor, state, maybeSingle, setProfile } = editorFixture({})
    const { promise, resolve } = Promise.withResolvers<unknown>()
    maybeSingle.mockReturnValueOnce(promise)
    editor.start()
    const pending = editor.submit(draft)
    expect(editor.saving.value).toBe(true)
    expect(editor.cancel()).toBe(false)
    await expect(editor.submit(draft)).resolves.toBe(false)
    expect(maybeSingle).toHaveBeenCalledTimes(1)

    state.user = null
    expect(editor.editingProfile.value).toBeNull()
    state.user = { id: profile.id }
    expect(editor.start()).toBe(true)
    resolve({ data: updated, error: null })
    await expect(pending).resolves.toBe(false)
    expect(setProfile).not.toHaveBeenCalled()
    expect(editor.editingProfile.value).toEqual(profile)
    expect(editor.notice.value).toBe('')
    editor.dispose()
  })

  it.each(['même profil', 'profil plus récent', 'autre compte'])('après navigation, traite la réponse selon le cache courant (%s)', async (context) => {
    const { editor, state, maybeSingle, setProfile } = editorFixture({})
    const { promise, resolve } = Promise.withResolvers<unknown>()
    maybeSingle.mockReturnValueOnce(promise)
    editor.start()
    const pending = editor.submit(draft)
    editor.dispose()
    if (context === 'profil plus récent') state.profile = { ...profile, headline: 'Ingénieure de données' }
    if (context === 'autre compte') state.user = { id: 'user-b' }
    resolve({ data: updated, error: null })
    await expect(pending).resolves.toBe(false)
    expect(setProfile).toHaveBeenCalledTimes(context === 'même profil' ? 1 : 0)
    expect(editor.notice.value).toBe('')
  })
})

describe('présentation du profil', () => {
  it('charge le catalogue pour l’édition manuelle ou les anciens slugs à libeller', () => {
    expect(profileNeedsTechCatalog(null)).toBe(false)
    expect(profileNeedsTechCatalog({ ...profile, skills: [] })).toBe(true)
    expect(profileNeedsTechCatalog(imported)).toBe(false)
    expect(profileNeedsTechCatalog({ ...imported, linkedin_skills: undefined })).toBe(true)
    expect(profileNeedsTechCatalog({ ...imported, linkedin_skills: undefined, skills: [] })).toBe(false)
  })

  it('affiche les années enregistrées indépendamment du calcul de l’import', () => {
    expect(profileExperienceLabel(imported)).toBe('Non renseignée')
    expect(profileExperienceLabel({ ...imported, years_of_experience: 0 })).toBe('Moins d’un an')
    expect(profileExperienceLabel({ ...imported, years_of_experience: 1 })).toBe('1 an')
    expect(profileExperienceLabel({ ...imported, years_of_experience: 9 })).toBe('9 ans')
  })

  it('présente uniquement un lien HTTPS vers LinkedIn', () => {
    expect(profileLinkedInHref(profile.linkedin_url)).toBe(profile.linkedin_url)
    for (const url of [null, '', 'adresse invalide', 'http://linkedin.com', 'https://linkedin.com.example.invalid', 'https://alias@www.linkedin.com']) {
      expect(profileLinkedInHref(url)).toBeUndefined()
    }
  })
})
