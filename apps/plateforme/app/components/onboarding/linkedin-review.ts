import type { LinkedInReviewEdits, LinkedInReviewPreview } from '../../../shared/types/linkedin-review'
import { isLinkedInReviewExperience, normalizeLinkedInReviewText } from '../../../shared/utils/linkedin-review'

/** Reprend les corrections d'un même import si son aperçu doit être renouvelé. */
export function linkedInReviewEdits(
  preview: LinkedInReviewPreview,
  previous?: { preview: LinkedInReviewPreview, edits: LinkedInReviewEdits },
): LinkedInReviewEdits {
  const editedHeadline = previous && previous.edits.headline !== (previous.preview.headline ?? '')
  const editedCompany = previous && previous.edits.companyOrSchool !== (previous.preview.companyOrSchool ?? '')
  const editedYears = previous && previous.edits.yearsOfExperience !== previous.preview.yearsOfExperience
  const removedSkills = new Set(previous?.preview.skills.filter(skill => !previous.edits.skills.includes(skill)))

  return {
    headline: editedHeadline ? previous.edits.headline : (preview.headline ?? ''),
    companyOrSchool: editedCompany ? previous.edits.companyOrSchool : (preview.companyOrSchool ?? ''),
    yearsOfExperience: editedYears ? previous.edits.yearsOfExperience : preview.yearsOfExperience,
    skills: preview.skills.filter(skill => !removedSkills.has(skill)),
  }
}

export function validateLinkedInReview(edits: LinkedInReviewEdits, importedSkills: readonly string[]) {
  const errors: Partial<Record<keyof LinkedInReviewEdits, string>> = {}
  if (normalizeLinkedInReviewText(edits.headline) === null) {
    errors.headline = 'Indiquez un métier de 120 caractères maximum.'
  }
  if (normalizeLinkedInReviewText(edits.companyOrSchool) === null) {
    errors.companyOrSchool = 'Indiquez un nom de 120 caractères maximum.'
  }
  if (!isLinkedInReviewExperience(edits.yearsOfExperience)) {
    errors.yearsOfExperience = 'Indiquez un nombre entier entre 0 et 70.'
  }
  const original = new Set(importedSkills)
  if (new Set(edits.skills).size !== edits.skills.length || edits.skills.some(skill => !original.has(skill))) {
    errors.skills = 'Sélectionnez uniquement les compétences importées.'
  }
  return errors
}
