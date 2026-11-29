import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  profileCompletionMessages,
  validateProfileCompletion,
  type ProfileCompletionInput,
} from '../../layers/mongulu/app/types/profile'
import {
  completeProfile,
  groupSkills,
  loadTechSkills,
  ProfileSaveError,
  profileMessages,
  profileSaveMessage,
  saveProfile,
  type TechSkill,
} from '../../apps/plateforme/app/utils/profile'

const valid: ProfileCompletionInput = {
  role: 'mentor',
  displayName: 'Awa Ndiaye',
  headline: 'Architecte cloud',
  companyOrSchool: 'Mongulu',
  yearsOfExperience: 8,
  linkedinUrl: '',
  skills: ['typescript'],
}

describe('validateProfileCompletion', () => {
  it('accepte un profil complet, avec ou sans champs facultatifs', () => {
    expect(validateProfileCompletion(valid)).toEqual({})
    expect(validateProfileCompletion({ ...valid, role: 'mentee', yearsOfExperience: 0, skills: [] })).toEqual({})
    expect(validateProfileCompletion({ ...valid, linkedinUrl: ' https://www.linkedin.com/in/awa ' })).toEqual({})
  })

  it('exige le rôle', () => {
    expect(validateProfileCompletion({ ...valid, role: null })).toEqual({ role: profileCompletionMessages.role })
    expect(validateProfileCompletion({ ...valid, role: 'admin' as never }).role).toBe(profileCompletionMessages.role)
  })

  it.each([
    ['displayName', '', 'displayName'],
    ['displayName', '  A  ', 'displayName'],
    ['displayName', 'a'.repeat(81), 'displayName'],
    ['headline', '   ', 'headline'],
    ['headline', 'a'.repeat(121), 'headline'],
    ['companyOrSchool', 'X', 'companyOrSchool'],
    ['companyOrSchool', 'a'.repeat(121), 'companyOrSchool'],
  ] as const)('refuse %s = %j', (field, value, expected) => {
    expect(validateProfileCompletion({ ...valid, [field]: value })).toEqual({ [expected]: profileCompletionMessages[expected] })
  })

  it('compte les caractères Unicode et ignore les espaces de bord', () => {
    expect(validateProfileCompletion({ ...valid, displayName: '👋'.repeat(80) })).toEqual({})
    expect(validateProfileCompletion({ ...valid, headline: '  Dev  ' })).toEqual({})
  })

  it.each([null, -1, 71, 2.5, Number.NaN])('refuse %s années d’expérience', (years) => {
    expect(validateProfileCompletion({ ...valid, yearsOfExperience: years })).toEqual({ yearsOfExperience: profileCompletionMessages.yearsOfExperience })
  })

  it.each(['http://linkedin.com/in/awa', 'https://example.com/in/awa', 'linkedin.com/in/awa'])('refuse le LinkedIn %s', (url) => {
    expect(validateProfileCompletion({ ...valid, linkedinUrl: url })).toEqual({ linkedinUrl: profileCompletionMessages.linkedinUrl })
  })

  it('contrôle la stack contre le référentiel chargé', () => {
    const knownSkills = new Set(['typescript', 'vuejs'])
    expect(validateProfileCompletion({ ...valid, skills: ['vuejs'] }, { knownSkills })).toEqual({})
    expect(validateProfileCompletion({ ...valid, skills: ['cobol'] }, { knownSkills })).toEqual({ skills: profileCompletionMessages.skills })
    expect(validateProfileCompletion({ ...valid, skills: ['cobol'] })).toEqual({})
    expect(validateProfileCompletion({ ...valid, skills: Array.from({ length: 31 }, (_, i) => `s${i}`) }).skills)
      .toBe('Sélectionnez au maximum 30 technologies.')
  })

  it('limite la validation aux champs d’une étape', () => {
    const empty = { ...valid, role: null, displayName: '', headline: '' }
    expect(validateProfileCompletion(empty, { fields: ['headline', 'companyOrSchool'] })).toEqual({ headline: profileCompletionMessages.headline })
  })

  it('ne recopie jamais la valeur saisie dans les messages', () => {
    const errors = validateProfileCompletion({ ...valid, displayName: 'x', linkedinUrl: 'secret-value' })
    expect(JSON.stringify(errors)).not.toContain('secret-value')
  })
})

function rpcClient(result: unknown) {
  const rpc = vi.fn(async () => result)
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('completeProfile', () => {
  it('appelle complete_profile avec les champs normalisés', async () => {
    const row = { id: 'u1', is_onboarded: true }
    const { client, rpc } = rpcClient({ data: row, error: null })
    await expect(completeProfile(client, { ...valid, linkedinUrl: '  ' })).resolves.toBe(row)
    expect(rpc).toHaveBeenCalledWith('complete_profile', {
      p_role: 'mentor',
      p_display_name: 'Awa Ndiaye',
      p_headline: 'Architecte cloud',
      p_company_or_school: 'Mongulu',
      p_years_of_experience: 8,
      p_linkedin_url: null,
      p_skills: ['typescript'],
    })
  })

  it.each([
    [{ code: 'P0001', message: 'profile_already_completed' }, 'already_completed'],
    [{ code: 'P0001', message: 'autre' }, 'unavailable'],
    [{ code: 'P0002', message: 'profile_not_found' }, 'not_found'],
    [{ code: '23514', message: 'unknown_skill' }, 'invalid'],
    [{ code: '22P02', message: 'invalid input' }, 'invalid'],
    [{ code: '22001', message: 'too long' }, 'invalid'],
    [{ code: '42501', message: 'denied' }, 'unavailable'],
    [{ message: 'Failed to fetch' }, 'unavailable'],
  ])('traduit l’erreur %j en %s', async (error, code) => {
    const { client } = rpcClient({ data: null, error })
    await expect(completeProfile(client, valid)).rejects.toMatchObject({ name: 'ProfileSaveError', code })
  })

  it('signale une réponse vide ou un rejet réseau comme indisponibilité', async () => {
    await expect(completeProfile(rpcClient({ data: null, error: null }).client, valid)).rejects.toMatchObject({ code: 'unavailable' })
    const client = { rpc: vi.fn().mockRejectedValue(new TypeError('network')) } as unknown as SupabaseClient
    await expect(completeProfile(client, valid)).rejects.toMatchObject({ code: 'unavailable' })
  })

  it('n’expose aucune valeur saisie dans l’erreur', async () => {
    const { client } = rpcClient({ data: null, error: { code: '23514', message: 'Awa Ndiaye' } })
    const error = await completeProfile(client, valid).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ProfileSaveError)
    expect(String((error as Error).message)).toBe('profile_save_invalid')
  })

  it('associe un message utilisateur à chaque code', () => {
    expect(profileSaveMessage('invalid')).toBe(profileMessages.invalid)
    expect(profileSaveMessage('already_completed')).toBe(profileMessages.alreadyCompleted)
    expect(profileSaveMessage('not_found')).toBe(profileMessages.notFound)
    expect(profileSaveMessage('unavailable')).toBe(profileMessages.save)
  })
})

describe('saveProfile', () => {
  it('retourne le profil enregistré', async () => {
    const row = { id: 'u1', is_onboarded: true }
    await expect(saveProfile(rpcClient({ data: row, error: null }).client, valid)).resolves.toEqual({ ok: true, profile: row })
  })

  it('retourne le code d’erreur sans lever d’exception', async () => {
    await expect(saveProfile(rpcClient({ data: null, error: { code: 'P0002' } }).client, valid)).resolves.toEqual({ ok: false, code: 'not_found' })
    await expect(saveProfile(null, valid)).resolves.toEqual({ ok: false, code: 'unavailable' })
  })

  it('traite une erreur inattendue comme une indisponibilité', async () => {
    const client = {
      rpc: vi.fn(() => {
        throw new Error('boom')
      }),
    } as unknown as SupabaseClient
    await expect(saveProfile(client, valid)).resolves.toEqual({ ok: false, code: 'unavailable' })
  })
})

describe('référentiel de technologies', () => {
  function tableClient(result: unknown) {
    const query = { select: vi.fn(), order: vi.fn(), then: undefined as unknown }
    query.select.mockReturnValue(query)
    let orders = 0
    query.order.mockImplementation(() => (++orders === 3 ? Promise.resolve(result) : query))
    const from = vi.fn(() => query)
    return { client: { from } as unknown as SupabaseClient, from, query }
  }

  it('charge les technologies actives triées', async () => {
    const skills: TechSkill[] = [{ slug: 'vuejs', label: 'Vue.js', category: 'frontend' }]
    const { client, from, query } = tableClient({ data: skills, error: null })
    await expect(loadTechSkills(client)).resolves.toBe(skills)
    expect(from).toHaveBeenCalledWith('tech_skills')
    expect(query.select).toHaveBeenCalledWith('slug, label, category')
    expect(query.order.mock.calls.map(([column]) => column)).toEqual(['category', 'sort_order', 'label'])
  })

  it('signale un référentiel indisponible', async () => {
    await expect(loadTechSkills(tableClient({ data: null, error: { message: 'down' } }).client)).rejects.toThrow('tech_skills_unavailable')
    await expect(loadTechSkills(null)).rejects.toThrow('tech_skills_unavailable')
  })

  it('regroupe par catégorie dans l’ordre d’affichage et omet les catégories vides', () => {
    const groups = groupSkills([
      { slug: 'docker', label: 'Docker', category: 'cloud-devops' },
      { slug: 'typescript', label: 'TypeScript', category: 'langage' },
      { slug: 'go', label: 'Go', category: 'langage' },
    ])
    expect(groups.map(group => [group.category, group.label, group.skills.map(skill => skill.slug)])).toEqual([
      ['langage', 'Langages', ['typescript', 'go']],
      ['cloud-devops', 'Cloud et DevOps', ['docker']],
    ])
  })
})
