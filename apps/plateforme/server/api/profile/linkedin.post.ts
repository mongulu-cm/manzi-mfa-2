import { linkedinProfileUrl } from '../../../../../layers/mongulu/app/types/profile'
import type { LinkedInReviewResponse } from '../../../shared/types/linkedin-review'
import { requireLinkedInImportUser, requirePendingLinkedInProfile, reserveLinkedInImport } from '../../utils/linkedin-profile-import'
import { createLinkedInReviewReceipt } from '../../utils/linkedin-profile-review'
import { fetchLinkedInProfile, linkedinImportToken } from '../../utils/linkedin-profile'

export default defineEventHandler(async (event): Promise<LinkedInReviewResponse> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const token = linkedinImportToken(useRuntimeConfig(event))
  if (!token) throw createError({ statusCode: 503, statusMessage: 'LinkedIn import unavailable' })
  const { context, profileId, secret } = await requireLinkedInImportUser(event)
  const { url, role } = await readBody<{ url?: unknown, role?: unknown } | null>(event) ?? {}
  if (role !== 'mentor' && role !== 'mentee') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn profile request' })
  }
  const linkedinUrl = linkedinProfileUrl(url)
  if (!linkedinUrl) throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn profile URL' })

  const displayName = await requirePendingLinkedInProfile(context, profileId)
  const attempt = await reserveLinkedInImport(context, profileId)
  const imported = await fetchLinkedInProfile(linkedinUrl, token).catch(() => {
    throw createError({ statusCode: 502, statusMessage: 'LinkedIn import failed' })
  })
  if (!imported) throw createError({ statusCode: 422, statusMessage: 'LinkedIn profile unavailable' })

  const { headline, company, school, experienceMonths, experience, education, skills } = imported.profile
  const details = { company, school, experienceMonths, experience, education }
  const receipt = await createLinkedInReviewReceipt({
    attempt, input: { linkedinUrl, role }, details, skills, raw: imported.raw,
  }, secret, profileId)
  if (!receipt) throw createError({ statusCode: 502, statusMessage: 'LinkedIn import failed' })
  return {
    receipt,
    preview: {
      displayName,
      headline,
      companyOrSchool: company ?? school,
      yearsOfExperience: experienceMonths === null ? null : Math.min(70, Math.floor(experienceMonths / 12)),
      skills,
      details,
    },
  }
})
