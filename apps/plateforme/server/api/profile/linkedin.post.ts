import { createSupabaseContext, fromSupabaseUrl } from '@supabase/server'
import { fetchLinkedInProfile, linkedinProfileUrl } from '../../utils/linkedin-profile'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const config = useRuntimeConfig(event)
  if (!config.apifyApiToken.trim() || !config.supabaseSecretKey.startsWith('sb_secret_')) {
    throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  }

  const authorization = getRequestHeader(event, 'authorization')
  if (!authorization) throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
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
  const profileId = context?.userClaims?.id
  if (!context || !profileId) throw createError({ statusCode: 401, statusMessage: 'Authentication required' })

  const body = await readBody<{ url?: unknown, role?: unknown, confirmed?: unknown } | null>(event)
  const linkedinUrl = linkedinProfileUrl(body?.url)
  if (!linkedinUrl || (body?.role !== 'mentor' && body?.role !== 'mentee') || body?.confirmed !== true) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn profile request' })
  }

  const { data: profile, error: profileError } = await context.supabase.from('profiles')
    .select('display_name, is_onboarded').eq('id', profileId).maybeSingle()
  if (profileError) throw createError({ statusCode: 503, statusMessage: 'Profile unavailable' })
  if (!profile?.display_name?.trim()) throw createError({ statusCode: 422, statusMessage: 'Profile name is required' })
  if (profile.is_onboarded) throw createError({ statusCode: 409, statusMessage: 'Profile already completed' })

  const { data: attempt, error: claimError } = await context.supabaseAdmin.rpc('claim_linkedin_profile_import', {
    p_profile_id: profileId,
  })
  if (claimError) throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  if (!attempt) throw createError({ statusCode: 429, statusMessage: 'LinkedIn import temporarily unavailable' })

  const imported = await fetchLinkedInProfile(linkedinUrl, config.apifyApiToken.trim()).catch(() => {
    throw createError({ statusCode: 502, statusMessage: 'LinkedIn import failed' })
  })
  if (!imported) throw createError({ statusCode: 422, statusMessage: 'LinkedIn profile unavailable' })
  const { headline, company, school, experienceMonths, skills, experience, education } = imported.profile
  const { data, error } = await context.supabaseAdmin.rpc('complete_linkedin_profile', {
    p_profile_id: profileId,
    p_attempt_at: attempt,
    p_role: body.role,
    p_url: linkedinUrl,
    p_headline: headline,
    p_organization: company ?? school,
    p_years: experienceMonths === null ? null : Math.min(70, Math.floor(experienceMonths / 12)),
    p_details: { company, school, experienceMonths, experience, education },
    p_skills: skills,
    p_raw: imported.raw,
  })
  if (error?.message === 'profile_already_completed') {
    throw createError({ statusCode: 409, statusMessage: 'Profile already completed' })
  }
  if (error || !data) throw createError({ statusCode: 503, statusMessage: 'Profile unavailable' })
  return data
})
