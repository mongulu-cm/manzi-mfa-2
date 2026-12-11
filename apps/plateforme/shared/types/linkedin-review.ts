export interface LinkedInDetails {
  company: string | null
  school: string | null
  experienceMonths: number | null
  experience: { title: string | null, company: string | null, start: string | null, end: string | null }[]
  education: { school: string | null, degree: string | null, field: string | null, start: string | null, end: string | null }[]
}

export interface LinkedInReviewPreview {
  displayName: string
  headline: string | null
  companyOrSchool: string | null
  yearsOfExperience: number | null
  skills: string[]
  details: LinkedInDetails
}

export interface LinkedInReviewResponse {
  receipt: string
  preview: LinkedInReviewPreview
}

export interface LinkedInReviewEdits {
  headline: string
  companyOrSchool: string
  yearsOfExperience: number | null
  skills: string[]
}

export interface LinkedInReviewConfirmation {
  receipt: string
  edits: LinkedInReviewEdits
}
