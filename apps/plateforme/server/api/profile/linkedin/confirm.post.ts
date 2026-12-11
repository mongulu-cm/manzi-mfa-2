import { completeLinkedInImport, expiredLinkedInReview, requireLinkedInImportUser, requirePendingLinkedInProfile } from '../../../utils/linkedin-profile-import'
import { openLinkedInReviewReceipt, validateLinkedInReviewEdits } from '../../../utils/linkedin-profile-review'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { context, profileId, secret } = await requireLinkedInImportUser(event)
  const body = await readBody<{ receipt?: unknown, edits?: unknown } | null>(event)
  const review = await openLinkedInReviewReceipt(body?.receipt, secret, profileId)
  if (!review) throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn review' })
  if (review.expiresAt <= Date.now()) throw expiredLinkedInReview()
  const edits = validateLinkedInReviewEdits(body?.edits, review.skills)
  if (!edits) throw createError({ statusCode: 400, statusMessage: 'Invalid LinkedIn review edits' })

  await requirePendingLinkedInProfile(context, profileId)
  return completeLinkedInImport(context, profileId, review, edits)
})
