import { isProfileExperienceYears } from '../../../../layers/mongulu/app/types/profile'

export function normalizeLinkedInReviewText(value: unknown): string | null {
  if (typeof value !== 'string' || value.includes('\0')) return null
  const text = value.trim()
  return Array.from(text).length <= 120 ? text : null
}

export function isLinkedInReviewExperience(value: unknown): value is number | null {
  return value === null || isProfileExperienceYears(value)
}
