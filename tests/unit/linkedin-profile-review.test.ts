import { AuthError, createSupabaseContext, type SupabaseContext } from '@supabase/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LinkedInReviewResponse } from '../../apps/plateforme/shared/types/linkedin-review'

vi.mock('@supabase/server', async importOriginal => ({
  ...await importOriginal<typeof import('@supabase/server')>(),
  createSupabaseContext: vi.fn(),
}))

const profileId = '00000000-0000-4000-8000-000000000001'
const supabaseUrl = 'https://supabase.example.invalid'
const linkedinUrl = 'https://www.linkedin.com/in/awa-test'
const attempt = '2026-12-11T10:00:00.001234+00:00'
const raw = [{
  id: 'fixture-provider-id',
  linkedinUrl,
  headline: 'Développeuse',
  experience: [{
    position: 'Développeuse',
    companyName: 'Studio',
    startDate: { year: 2020, month: 'Jan', text: 'Jan 2020' },
    endDate: { year: 2021, month: 'Jun', text: 'Jun 2021' },
    description: 'provider-only-description',
  }],
  education: [{
    schoolName: 'École',
    degree: 'Master',
    startDate: { year: 2020, month: 'Feb', text: 'Feb 2020' },
    endDate: { year: 2020, month: 'Mar', text: 'Mar 2020' },
  }],
  skills: [{ name: 'Vue.js' }, { name: 'TypeScript' }],
}]
const profile = { is_onboarded: false, display_name: 'Awa' }
const savedProfile = { ...profile, id: profileId, role: 'mentee', is_onboarded: true }
const edits = { headline: 'Développeuse web', companyOrSchool: 'Mon studio', yearsOfExperience: 2, skills: ['Vue.js'] }
const runtime = {
  apifyApiToken: 'fixture-apify-token',
  supabaseSecretKey: 'sb_secret_fixture-only',
  public: { supabaseUrl, supabasePublishableKey: 'sb_publishable_fixture-only' },
}

const runtimeConfig = vi.fn()
const lookupProfile = vi.fn()
const selectProfileId = vi.fn()
const rpc = vi.fn()
const upstream = vi.fn()

function useProfileIdentity(id: string) {
  const context = {
    userClaims: { id },
    supabase: {
      from: () => ({ select: () => ({ eq: selectProfileId }) }),
    },
    supabaseAdmin: { rpc },
  }
  vi.mocked(createSupabaseContext).mockResolvedValue({ data: context as unknown as SupabaseContext, error: null })
}

function request(body: unknown, authorization: string | null = 'Bearer fixture-signed-user-token') {
  return { body, authorization, responseHeaders: new Headers() }
}

type FixtureEvent = ReturnType<typeof request>
let startReview: (event: FixtureEvent) => Promise<LinkedInReviewResponse>
let confirmReview: (event: FixtureEvent) => Promise<unknown>

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
  const [start, confirm] = await Promise.all([
    import('../../apps/plateforme/server/api/profile/linkedin.post'),
    import('../../apps/plateforme/server/api/profile/linkedin/confirm.post'),
  ])
  startReview = start.default as unknown as typeof startReview
  confirmReview = confirm.default as unknown as typeof confirmReview
})

beforeEach(() => {
  vi.resetAllMocks()
  runtimeConfig.mockReturnValue(runtime)
  lookupProfile.mockResolvedValue({ data: profile, error: null })
  selectProfileId.mockReturnValue({ maybeSingle: lookupProfile })
  useProfileIdentity(profileId)
  rpc.mockResolvedValue({ data: attempt, error: null })
  upstream.mockImplementation(async () => Response.json(raw))
  vi.stubGlobal('useRuntimeConfig', runtimeConfig)
  vi.stubGlobal('getRequestURL', () => new URL('https://plateforme.example.invalid/api/profile/linkedin'))
  vi.stubGlobal('getRequestHeader', (event: FixtureEvent) => event.authorization)
  vi.stubGlobal('readBody', async (event: FixtureEvent) => event.body)
  vi.stubGlobal('setResponseHeader', (event: FixtureEvent, name: string, value: string) => event.responseHeaders.set(name, value))
  vi.stubGlobal('createError', (details: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(details.statusMessage), details))
  vi.stubGlobal('fetch', upstream)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const previewEvent = () => request({ url: 'https://fr.linkedin.com/in/awa-test/?trk=example', role: 'mentee' })

describe('aperçu de l’import LinkedIn', () => {
  it('vérifie la session et réserve la tentative avant de demander les données à Apify', async () => {
    upstream.mockImplementationOnce(async () => {
      expect(rpc).toHaveBeenCalledExactlyOnceWith('claim_linkedin_profile_import', { p_profile_id: profileId })
      return Response.json(raw)
    })
    const event = previewEvent()
    const result = await startReview(event)

    expect(event.responseHeaders.get('Cache-Control')).toBe('no-store')
    const [authRequest, options] = vi.mocked(createSupabaseContext).mock.calls[0]!
    expect(authRequest.headers.get('authorization')).toBe(event.authorization)
    expect(options).toMatchObject({ auth: 'user', audience: 'authenticated', issuer: `${supabaseUrl}/auth/v1` })
    expect(selectProfileId).toHaveBeenCalledExactlyOnceWith('id', profileId)
    expect(upstream).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('api.apify.com'), expect.objectContaining({
      body: expect.stringContaining(linkedinUrl),
    }))
    expect(result).toEqual({
      receipt: expect.stringMatching(/^v1\.[A-Za-z0-9_-]+$/),
      preview: {
        displayName: 'Awa',
        headline: 'Développeuse',
        companyOrSchool: 'Studio',
        yearsOfExperience: 1,
        skills: ['Vue.js', 'TypeScript'],
        details: {
          company: 'Studio',
          school: 'École',
          experienceMonths: 16,
          experience: [{ title: 'Développeuse', company: 'Studio', start: 'Jan 2020', end: 'Jun 2021' }],
          education: [{ school: 'École', degree: 'Master', field: null, start: 'Feb 2020', end: 'Mar 2020' }],
        },
      },
    })
    const packet = Buffer.from(result.receipt.slice(3), 'base64url')
    expect(packet.includes(Buffer.from('provider-only-description'))).toBe(false)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('prépare aussi un aperçu sans données publiques de parcours', async () => {
    upstream.mockResolvedValueOnce(Response.json([{ id: 'fixture-provider-id', linkedinUrl }]))
    await expect(startReview(previewEvent())).resolves.toMatchObject({
      preview: { displayName: 'Awa', headline: null, companyOrSchool: null, yearsOfExperience: null, skills: [] },
    })
  })

  it.each([null, { role: 'invalid', url: linkedinUrl }, { role: 'mentee', url: 'https://example.invalid/in/awa' }])(
    'refuse une demande invalide avant tout appel facturé',
    async (body) => {
      await expect(startReview(request(body))).rejects.toMatchObject({ statusCode: 400 })
      expect(rpc).not.toHaveBeenCalled()
      expect(upstream).not.toHaveBeenCalled()
    },
  )

  it.each([
    { value: null, statusCode: 422 },
    { value: { ...profile, display_name: ' ' }, statusCode: 422 },
    { value: savedProfile, statusCode: 409 },
  ])('exige un profil incomplet avec un nom', async ({ value, statusCode }) => {
    lookupProfile.mockResolvedValueOnce({ data: value, error: null })
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode })
    expect(rpc).not.toHaveBeenCalled()
    expect(upstream).not.toHaveBeenCalled()
  })

  it('refuse une tentative trop rapprochée sans relancer Apify', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null })
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode: 429 })
    expect(upstream).not.toHaveBeenCalled()
  })

  it('journalise uniquement le code en cas d’échec de la réservation', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    rpc.mockResolvedValueOnce({ data: null, error: { code: '08006', message: 'private details' } })
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
    expect(warn).toHaveBeenCalledExactlyOnceWith({ event: 'linkedin_import_claim_failed', code: '08006' })
    expect(upstream).not.toHaveBeenCalled()
  })

  it('renvoie un échec générique si Apify est indisponible', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    upstream.mockRejectedValueOnce(new Error('private details'))
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode: 502, statusMessage: 'LinkedIn import failed' })
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('refuse un retour absent ou trop volumineux', async () => {
    upstream.mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([{ ...raw[0], description: 'a'.repeat(1024 * 1024) }]))
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode: 422 })
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode: 502 })
    expect(rpc.mock.calls.map(([command]) => command)).toEqual([
      'claim_linkedin_profile_import', 'claim_linkedin_profile_import',
    ])
  })

  it('préserve le recours au formulaire manuel quand Apify est désactivé', async () => {
    runtimeConfig.mockReturnValueOnce({ ...runtime, apifyApiToken: '' })
    await expect(startReview(previewEvent())).rejects.toMatchObject({ statusCode: 503 })
    expect(createSupabaseContext).not.toHaveBeenCalled()
    expect(upstream).not.toHaveBeenCalled()
  })
})

describe('confirmation de l’import LinkedIn', () => {
  it('enregistre les corrections et les données d’origine dans la tentative réservée', async () => {
    const review = await startReview(previewEvent())
    const event = request({
      receipt: review.receipt,
      edits: { ...edits, headline: '  Développeuse web  ' },
      profileId: 'untrusted-request-id',
      role: 'mentor',
      raw: ['untrusted-request-value'],
    })
    rpc.mockResolvedValueOnce({ data: savedProfile, error: null })
    runtimeConfig.mockReturnValueOnce({ ...runtime, apifyApiToken: '' })
    await expect(confirmReview(event)).resolves.toEqual(savedProfile)

    expect(event.responseHeaders.get('Cache-Control')).toBe('no-store')
    expect(selectProfileId).toHaveBeenNthCalledWith(2, 'id', profileId)
    expect(rpc).toHaveBeenCalledTimes(2)
    expect(rpc).toHaveBeenNthCalledWith(2, 'complete_linkedin_profile', {
      p_profile_id: profileId,
      p_attempt_at: attempt,
      p_role: 'mentee',
      p_url: linkedinUrl,
      p_headline: edits.headline,
      p_organization: edits.companyOrSchool,
      p_years: edits.yearsOfExperience,
      p_details: review.preview.details,
      p_skills: edits.skills,
      p_raw: raw,
    })
    expect(upstream).toHaveBeenCalledTimes(1)

    lookupProfile.mockResolvedValueOnce({ data: savedProfile, error: null })
    await expect(confirmReview(event)).rejects.toMatchObject({ statusCode: 409 })
    expect(rpc).toHaveBeenCalledTimes(2)
  })

  it('permet de laisser les champs facultatifs vides', async () => {
    const { receipt } = await startReview(previewEvent())
    rpc.mockResolvedValueOnce({ data: savedProfile, error: null })
    await confirmReview(request({ receipt, edits: { headline: '', companyOrSchool: ' ', yearsOfExperience: null, skills: [] } }))
    expect(rpc).toHaveBeenLastCalledWith('complete_linkedin_profile', expect.objectContaining({
      p_headline: null, p_organization: null, p_years: null, p_skills: [],
    }))
  })

  it('exige une authentification signée et la clé serveur', async () => {
    vi.mocked(createSupabaseContext).mockResolvedValueOnce({
      data: null,
      error: new AuthError('private auth details', 'MISSING_CREDENTIALS', 401),
    })
    await expect(confirmReview(request({}, null))).rejects.toMatchObject({ statusCode: 401 })
    runtimeConfig.mockReturnValueOnce({ ...runtime, supabaseSecretKey: '' })
    await expect(confirmReview(request({}))).rejects.toMatchObject({ statusCode: 503 })
    expect(rpc).not.toHaveBeenCalled()
    expect(upstream).not.toHaveBeenCalled()
  })

  it('signale une panne du service d’authentification sans exposer de détails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(createSupabaseContext).mockResolvedValueOnce({
      data: null,
      error: new AuthError('private auth details', 'JWKS_FETCH_FAILED', 500),
    })
    await expect(confirmReview(request({}))).rejects.toMatchObject({
      statusCode: 503,
      statusMessage: 'LinkedIn import unavailable',
    })
    expect(warn).toHaveBeenCalledExactlyOnceWith({ event: 'linkedin_import_auth_unavailable', status: 500 })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('refuse les reçus mal formés, altérés ou émis pour un autre compte', async () => {
    const { receipt } = await startReview(previewEvent())
    const altered = receipt.slice(0, 3) + (receipt[3] === 'A' ? 'B' : 'A') + receipt.slice(4)
    const invalid = [null, {}, { receipt: 'v2.example' }, { receipt: 'v1.a' }, { receipt: receipt + '!' },
      { receipt: altered }, { receipt: 'v1.' + 'a'.repeat(1400000) }]
    for (const body of invalid) {
      await expect(confirmReview(request(body))).rejects.toMatchObject({ statusCode: 400 })
    }
    useProfileIdentity('00000000-0000-4000-8000-000000000002')
    await expect(confirmReview(request({ receipt, edits }))).rejects.toMatchObject({ statusCode: 400 })
    expect(lookupProfile).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('refuse une confirmation au terme des trente minutes', async () => {
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    const { receipt } = await startReview(previewEvent())
    vi.spyOn(Date, 'now').mockReturnValue(now + 30 * 60_000)
    await expect(confirmReview(request({ receipt, edits }))).rejects.toMatchObject({ statusCode: 410 })
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('valide les champs modifiés sans accepter des compétences non importées', async () => {
    const { receipt } = await startReview(previewEvent())
    const invalid = [null, [], {}, { ...edits, headline: 'é'.repeat(121) }, { ...edits, headline: 'a\0b' },
      { ...edits, companyOrSchool: 0 }, { ...edits, yearsOfExperience: 2.5 }, { ...edits, yearsOfExperience: -1 },
      { ...edits, yearsOfExperience: 71 }, { ...edits, yearsOfExperience: '1' }, { ...edits, skills: 'Vue.js' },
      { ...edits, skills: ['Vue.js', 'TypeScript', 'Unlisted'] }, { ...edits, skills: ['Unlisted'] }]
    for (const value of invalid) {
      await expect(confirmReview(request({ receipt, edits: value }))).rejects.toMatchObject({ statusCode: 400 })
    }
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it.each([
    { message: 'linkedin_import_expired', statusCode: 410 },
    { message: 'profile_already_completed', statusCode: 409 },
    { message: 'private details', statusCode: 503 },
  ])('interprète les échecs RPC sans révéler les détails de la base', async ({ message, statusCode }) => {
    const { receipt } = await startReview(previewEvent())
    rpc.mockResolvedValueOnce({ data: null, error: { message } })
    const result = confirmReview(request({ receipt, edits }))
    await expect(result).rejects.toMatchObject({ statusCode })
    await expect(result).rejects.not.toThrow('private details')
    expect(upstream).toHaveBeenCalledTimes(1)
  })

  it('arrête la confirmation si le profil du membre est indisponible', async () => {
    const { receipt } = await startReview(previewEvent())
    lookupProfile.mockResolvedValueOnce({ data: null, error: { message: 'private details' } })
    await expect(confirmReview(request({ receipt, edits }))).rejects.toMatchObject({ statusCode: 503 })
    expect(rpc).toHaveBeenCalledTimes(1)
  })
})
