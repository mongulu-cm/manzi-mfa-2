import { createSupabaseContext, fromSupabaseUrl, type SupabaseContext } from '@supabase/server'
import type { LinkedInReviewEdits } from '../../shared/types/linkedin-review'
import type { LinkedInReviewData } from './linkedin-profile-review'

type ImportEvent = Parameters<typeof getRequestURL>[0]

export async function requireLinkedInImportUser(event: ImportEvent) {
  const config = useRuntimeConfig(event)
  const secret = config.supabaseSecretKey
  if (!secret.startsWith('sb_secret_')) throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })

  const authorization = getRequestHeader(event, 'authorization') ?? ''
  const url = config.public.supabaseUrl
  const { data: context, error } = await createSupabaseContext(new Request(getRequestURL(event), {
    headers: { authorization },
  }), {
    auth: 'user',
    audience: 'authenticated',
    issuer: fromSupabaseUrl(url),
    env: {
      url,
      publishableKeys: { default: config.public.supabasePublishableKey },
      secretKeys: { default: secret },
    },
  })
  const status = error?.status ?? 0
  if (status >= 500) {
    console.warn({ event: 'linkedin_import_auth_unavailable', status })
    throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  }
  if (!context?.userClaims?.id) throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  return { context, profileId: context.userClaims.id, secret }
}

export async function requirePendingLinkedInProfile(context: SupabaseContext, profileId: string): Promise<string> {
  const { data: profile, error: profileError } = await context.supabase.from('profiles')
    .select('is_onboarded, display_name').eq('id', profileId).maybeSingle()
  if (profileError) throw createError({ statusCode: 503, statusMessage: 'Profile unavailable' })
  if (profile?.is_onboarded) throw createError({ statusCode: 409, statusMessage: 'Profile already completed' })
  if (!profile?.display_name?.trim()) throw createError({ statusCode: 422, statusMessage: 'Profile name is required' })
  return profile.display_name
}

export async function reserveLinkedInImport(context: SupabaseContext, profileId: string): Promise<string> {
  const { data: attempt, error } = await context.supabaseAdmin.rpc('claim_linkedin_profile_import', {
    p_profile_id: profileId,
  })
  if (error) {
    console.warn({ event: 'linkedin_import_claim_failed', code: error.code })
    throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  }
  if (!attempt) throw createError({ statusCode: 429, statusMessage: 'LinkedIn import temporarily unavailable' })
  return attempt
}

export function expiredLinkedInReview() {
  return createError({ statusCode: 410, statusMessage: 'LinkedIn review expired' })
}

export async function completeLinkedInImport(
  context: SupabaseContext,
  profileId: string,
  review: LinkedInReviewData,
  edits: LinkedInReviewEdits,
) {
  const { data, error } = await context.supabaseAdmin.rpc('complete_linkedin_profile', {
    p_profile_id: profileId,
    p_attempt_at: review.attempt,
    p_role: review.input.role,
    p_url: review.input.linkedinUrl,
    p_headline: edits.headline || null,
    p_organization: edits.companyOrSchool || null,
    p_years: edits.yearsOfExperience,
    p_details: review.details,
    p_skills: edits.skills,
    p_raw: review.raw,
  })
  if (data) return data
  if (error?.message === 'linkedin_import_expired') {
    // Une confirmation concurrente peut avoir consommé la réservation.
    await requirePendingLinkedInProfile(context, profileId)
    throw expiredLinkedInReview()
  }
  if (error?.message === 'profile_already_completed') {
    throw createError({ statusCode: 409, statusMessage: 'Profile already completed' })
  }
  throw createError({ statusCode: 503, statusMessage: 'Profile unavailable' })
}
