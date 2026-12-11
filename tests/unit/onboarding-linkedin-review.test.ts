import { describe, expect, it } from 'vitest'
import type { LinkedInReviewPreview } from '../../apps/plateforme/shared/types/linkedin-review'
import { linkedInReviewEdits, validateLinkedInReview } from '../../apps/plateforme/app/components/onboarding/linkedin-review'

const preview: LinkedInReviewPreview = {
  displayName: 'Diane Ndiaye',
  headline: 'Développeuse',
  companyOrSchool: null,
  yearsOfExperience: null,
  skills: ['Rust', 'Python', 'SQL'],
  details: { company: null, school: null, experienceMonths: null, experience: [], education: [] },
}

describe('corrections de l’import LinkedIn', () => {
  it('permet de laisser les champs absents vides et de retirer toutes les compétences', () => {
    const edits = linkedInReviewEdits(preview)
    expect(edits).toEqual({ headline: 'Développeuse', companyOrSchool: '', yearsOfExperience: null, skills: preview.skills })
    edits.skills = []
    expect(validateLinkedInReview(edits, preview.skills)).toEqual({})
  })

  it('reprend les corrections et la sélection après renouvellement du même import', () => {
    const edits = {
      ...linkedInReviewEdits(preview),
      headline: '',
      companyOrSchool: 'Collectif Mongulu',
      yearsOfExperience: 0,
      skills: ['Rust'],
    }
    const refreshed = { ...preview, headline: 'Ingénieure', companyOrSchool: 'Cap', yearsOfExperience: 2, skills: ['Rust', 'Python', 'Docker'] }
    expect(linkedInReviewEdits(refreshed, { preview, edits })).toEqual({ ...edits, skills: ['Rust', 'Docker'] })
    expect(linkedInReviewEdits(refreshed, { preview, edits: linkedInReviewEdits(preview) })).toEqual({
      headline: refreshed.headline,
      companyOrSchool: refreshed.companyOrSchool,
      yearsOfExperience: refreshed.yearsOfExperience,
      skills: refreshed.skills,
    })
  })

  it('applique les bornes et exige une sélection parmi les compétences importées', () => {
    const edits = linkedInReviewEdits(preview)
    expect(validateLinkedInReview({
      ...edits, headline: 'é'.repeat(121), companyOrSchool: 'A\0B', yearsOfExperience: 71, skills: ['Go'],
    }, preview.skills)).toEqual({
      headline: expect.any(String), companyOrSchool: expect.any(String), yearsOfExperience: expect.any(String), skills: expect.any(String),
    })
    expect(validateLinkedInReview({ ...edits, companyOrSchool: 'A'.repeat(121), yearsOfExperience: -1 }, preview.skills)).toEqual({
      companyOrSchool: expect.any(String), yearsOfExperience: expect.any(String),
    })
    expect(validateLinkedInReview({ ...edits, headline: '\0', yearsOfExperience: 1.5, skills: ['SQL', 'SQL'] }, preview.skills)).toEqual({
      headline: expect.any(String), yearsOfExperience: expect.any(String), skills: expect.any(String),
    })
  })
})
