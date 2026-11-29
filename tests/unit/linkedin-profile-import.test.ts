import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchLinkedInProfile, linkedinImportToken, pendingLinkedInProfileError, summarizeLinkedInProfile } from '../../apps/plateforme/server/utils/linkedin-profile'
import { linkedinProfileUrl } from '../../layers/mongulu/app/types/profile'

it('utilise une clé Supabase secrète et un jeton Apify non vide', () => {
  expect(linkedinImportToken({ apifyApiToken: ' token ', supabaseSecretKey: 'sb_secret_test' })).toBe('token')
  expect(linkedinImportToken({ apifyApiToken: ' ', supabaseSecretKey: 'sb_secret_test' })).toBeUndefined()
  expect(linkedinImportToken({ apifyApiToken: 'token', supabaseSecretKey: 'sb_publishable_test' })).toBeUndefined()
})

it('exige un profil incomplet avec un nom avant de lancer l’import', () => {
  expect(pendingLinkedInProfileError(null)?.statusCode).toBe(422)
  expect(pendingLinkedInProfileError({ is_onboarded: false, display_name: ' \t ' })?.statusCode).toBe(422)
  expect(pendingLinkedInProfileError({ is_onboarded: true, display_name: 'Awa' })?.statusCode).toBe(409)
  expect(pendingLinkedInProfileError({ is_onboarded: false, display_name: ' Awa ' })).toBeUndefined()
})

const url = 'https://www.linkedin.com/in/awa-test'
const date = (month: string, year: number) => ({ month, year, text: `${month} ${year}` })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('import LinkedIn', () => {
  it('normalise le lien avant de le transmettre à Apify', () => {
    expect(linkedinProfileUrl(' https://fr.linkedin.com/in/awa-test/?trk=test#skills ')).toBe(url)
    expect(linkedinProfileUrl('https://linkedin.com/in/%C3%89milie')).toBe('https://www.linkedin.com/in/%C3%89milie')
  })

  it.each([null, 'https://linkedin.com.evil.invalid/in/awa', 'http://linkedin.com/in/awa', 'https://user@linkedin.com/in/awa',
    'https://linkedin.com:1234/in/awa', 'https://evil.invalid/in/awa', 'https://linkedin.com/company/demo',
    'https://linkedin.com/in/a%2Fb', 'https://linkedin.com/in/%ff', 'not-a-url', 'a'.repeat(501)])('refuse %s', (value) => {
    expect(linkedinProfileUrl(value)).toBeNull()
  })

  it('compte les mois uniques hors études et conserve les compétences réellement déclarées', () => {
    const result = summarizeLinkedInProfile({
      headline: 'Titre de secours',
      currentPosition: [{ companyName: 'Entreprise de secours' }],
      experience: [
        { position: 'Développeuse', companyName: 'Studio', startDate: date('Jan', 2022), endDate: { text: 'Present' } },
        { position: 'Stage', startDate: date('Mar', 2021), endDate: date('Mar', 2022) },
        { position: 'Sans dates', startDate: null },
      ],
      education: [
        { schoolName: 'Ancienne école', startDate: { year: 2019 }, endDate: { year: 2020 } },
        { schoolName: 'École', degree: 'Master', startDate: date('Sep', 2020), endDate: date('Jun', 2022) },
      ],
      skills: [{ name: ' Vue.js ' }, { name: 'vue.js' }, { name: 'TypeScript' }, {}, null],
    }, new Date('2023-01-31T12:00:00Z'))
    expect(result).toMatchObject({
      headline: 'Développeuse',
      company: 'Studio',
      school: 'École',
      experienceMonths: 7,
      skills: ['Vue.js', 'TypeScript'],
    })
    expect(result.experience[0]).toMatchObject({ title: 'Développeuse', end: 'Present' })
    expect(result.education[1]).toMatchObject({ school: 'École', degree: 'Master' })
  })

  it('distingue un parcours vide de zéro mois et accepte un titre sans poste courant', () => {
    expect(summarizeLinkedInProfile(null)).toEqual({
      headline: null, company: null, school: null, experienceMonths: null, skills: [], experience: [], education: [],
    })
    expect(summarizeLinkedInProfile({ headline: 'Illustratrice', currentPosition: [{ companyName: 'Studio' }] }))
      .toMatchObject({ headline: 'Illustratrice', company: 'Studio', experienceMonths: null })
  })

  it('conserve la réponse intégrale et appelle le mode sans recherche d’e-mail', async () => {
    const raw = [{ id: 'profile-id', linkedinUrl: url, headline: 'Développeuse', unrelated: { original: true } }]
    const fetchMock = vi.fn(async () => Response.json(raw))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchLinkedInProfile(url, 'mock-token')).resolves.toMatchObject({ raw, profile: { headline: 'Développeuse' } })
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/LpVuK3Zozwuipa5bp/run-sync-get-dataset-items?timeout=60&maxTotalChargeUsd=0.01'), expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ profileScraperMode: 'Profile details no email ($4 per 1k)', queries: [url] }),
    }))
  })

  it.each([
    { raw: [] },
    { raw: [{ id: 'other-profile-id', linkedinUrl: 'https://www.linkedin.com/in/autre' }] },
    { raw: [{ id: 'profile-id', linkedinUrl: url, error: 'not-available' }] },
    { raw: { error: 'not-found' } },
  ])('rejette une réponse incompatible', async ({ raw }) => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(raw)))
    await expect(fetchLinkedInProfile(url, 'mock-token')).resolves.toBeNull()
  })

  it('remplace une erreur du prestataire par un code générique', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ message: 'private details' }, { status: 429 })))
    await expect(fetchLinkedInProfile(url, 'mock-token')).rejects.toThrow('linkedin_actor_unavailable')
    expect(warn).toHaveBeenCalledWith({ event: 'linkedin_apify_http_error', status: 429 })
  })

  it('journalise une erreur réseau sans inclure l’exception du prestataire', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private details')))
    await expect(fetchLinkedInProfile(url, 'mock-token')).rejects.toThrow('linkedin_actor_unavailable')
    expect(warn).toHaveBeenCalledWith({ event: 'linkedin_apify_request_failed', timeout: false, reason: 'unknown' })
  })

  it('suit un renvoi vers un dataset Apify sur la même origine', async () => {
    const location = 'https://api.apify.com/v2/datasets/TestDataset/items'
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 303, headers: { location } }))
      .mockResolvedValueOnce(Response.json([{ id: 'profile-id', linkedinUrl: url }]))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchLinkedInProfile(url, 'mock-token')).resolves.toBeTruthy()
    expect(fetchMock).toHaveBeenNthCalledWith(2, location, expect.objectContaining({
      headers: { Authorization: 'Bearer mock-token' },
    }))
  })

  it('ne transmet pas le token à une autre origine', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, {
      status: 302, headers: { location: 'https://example.invalid/v2/datasets/TestDataset/items' },
    }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchLinkedInProfile(url, 'mock-token')).rejects.toThrow('linkedin_actor_unavailable')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('journalise une réponse invalide sans inclure son contenu', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => new Response('private details')))
    await expect(fetchLinkedInProfile(url, 'mock-token')).rejects.toThrow('linkedin_actor_unavailable')
    expect(warn).toHaveBeenCalledWith({ event: 'linkedin_apify_invalid_json' })
  })
})
