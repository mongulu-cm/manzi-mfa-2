import { createSupabaseContext, fromSupabaseUrl, type SupabaseContext } from '@supabase/server'
import { fetchLinkedInProfile, linkedinProfileUrl } from '../../utils/linkedin-profile'

type ImportEvent = Parameters<typeof getRequestURL>[0]

function requireImportToken(token: string, secretKey: string) {
  if (!token.trim() || !secretKey.startsWith('sb_secret_')) {
    throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  }
  return token.trim()
}

function authenticatedUser(context: SupabaseContext | null) {
  if (!context || !context.userClaims?.id) throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  return { context, profileId: context.userClaims.id }
}

async function authenticate(event: ImportEvent) {
  const config = useRuntimeConfig(event)
  const token = requireImportToken(config.apifyApiToken, config.supabaseSecretKey)
  const authorization = getRequestHeader(event, 'authorization') ?? ''
  const url = config.public.supabaseUrl
  const { data: context } = await createSupabaseContext(new Request(getRequestURL(event), {
    headers: { authorization },
  }), {
    auth: 'user',
    audience: 'authenticated',
    issuer: fromSupabaseUrl(url),
    env: {
      url,
      publishableKeys: { default: config.public.supabasePublishableKey },
      secretKeys: { default: config.supabaseSecretKey },
    },
  })
  return { ...authenticatedUser(context), token }
}

function requireLinkedInUrl(value: unknown) {
  const url = linkedinProfileUrl(value)
  if (!url) throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn profile URL' })
  return url
}

function isMentoringRole(value: unknown): value is 'mentor' | 'mentee' {
  return value === 'mentor' || value === 'mentee'
}

async function importInput(event: ImportEvent) {
  const { url, role, confirmed } = await readBody<{ url?: unknown, role?: unknown, confirmed?: unknown } | null>(event) ?? {}
  if (!isMentoringRole(role) || confirmed !== true) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn profile request' })
  }
  return { linkedinUrl: requireLinkedInUrl(url), role }
}

async function ensurePendingProfile(context: SupabaseContext, profileId: string) {
  const { data: profile, error: profileError } = await context.supabase.from('profiles')
    .select('is_onboarded').eq('id', profileId).not('display_name', 'is', null).maybeSingle()
  if (profileError) throw createError({ statusCode: 503, statusMessage: 'Profile unavailable' })
  if (!profile) throw createError({ statusCode: 422, statusMessage: 'Profile name is required' })
  if (profile.is_onboarded) throw createError({ statusCode: 409, statusMessage: 'Profile already completed' })
}

async function reserveImport(context: SupabaseContext, profileId: string) {
  await ensurePendingProfile(context, profileId)
  const { data: attempt, error: claimError } = await context.supabaseAdmin.rpc('claim_linkedin_profile_import', {
    p_profile_id: profileId,
  })
  if (claimError) throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  if (!attempt) throw createError({ statusCode: 429, statusMessage: 'LinkedIn import temporarily unavailable' })
  return attempt
}

function requireSavedProfile<T>(data: T | null, error: string | undefined) {
  if (data) return data
  if (error === 'profile_already_completed') {
    throw createError({ statusCode: 409, statusMessage: 'Profile already completed' })
  }
  throw createError({ statusCode: 503, statusMessage: 'Profile unavailable' })
}

async function persistImport(
  context: SupabaseContext,
  reservation: { profileId: string, attempt: string },
  input: Awaited<ReturnType<typeof importInput>>,
  imported: NonNullable<Awaited<ReturnType<typeof fetchLinkedInProfile>>>,
) {
  const { headline, company, school, experienceMonths, skills, experience, education } = imported.profile
  const { data, error } = await context.supabaseAdmin.rpc('complete_linkedin_profile', {
    p_profile_id: reservation.profileId,
    p_attempt_at: reservation.attempt,
    p_role: input.role,
    p_url: input.linkedinUrl,
    p_headline: headline,
    p_organization: company ?? school,
    p_years: experienceMonths === null ? null : Math.min(70, Math.floor(experienceMonths / 12)),
    p_details: { company, school, experienceMonths, experience, education },
    p_skills: skills,
    p_raw: imported.raw,
  })
  return requireSavedProfile(data, error?.message)
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { context, profileId, token } = await authenticate(event)
  const input = await importInput(event)
  const attempt = await reserveImport(context, profileId)
  const imported = await fetchLinkedInProfile(input.linkedinUrl, token).catch(() => {
    throw createError({ statusCode: 502, statusMessage: 'LinkedIn import failed' })
  })
  if (!imported) throw createError({ statusCode: 422, statusMessage: 'LinkedIn profile unavailable' })
  return persistImport(context, { profileId, attempt }, input, imported)
})
