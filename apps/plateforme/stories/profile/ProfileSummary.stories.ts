import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, within } from 'storybook/test'
import ProfileSummary from '../../app/components/profile/ProfileSummary.vue'

const profile = {
  id: 'user-a',
  display_name: 'Awa Ndiaye',
  avatar_url: null,
  created_at: '2026-11-28',
  role: 'mentor' as const,
  headline: 'Architecte cloud',
  company_or_school: 'Mongulu',
  years_of_experience: 8,
  linkedin_url: 'https://www.linkedin.com/in/awa-exemple',
  skills: ['docker', 'typescript'],
  is_onboarded: true,
}

const meta = {
  title: 'Plateforme/Profil/Résumé',
  component: ProfileSummary,
  args: { profile, email: 'awa@example.invalid', skillLabels: { docker: 'Docker', typescript: 'TypeScript' } },
} satisfies Meta<typeof ProfileSummary>
export default meta
type Story = StoryObj<typeof meta>

export const Mentor: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Mentor')).toBeVisible()
    await expect(canvas.getByText('8 ans')).toBeVisible()
    await expect(canvas.getByText('TypeScript')).toBeVisible()
    await expect(canvas.getByText('awa@example.invalid')).toBeVisible()
    const link = canvas.getByRole('link', { name: 'Voir le profil LinkedIn (nouvel onglet)' })
    await expect(link).toHaveAttribute('href', profile.linkedin_url)
    await expect(link).toHaveAttribute('target', '_blank')
  },
}
export const Mentee: Story = {
  args: { profile: { ...profile, role: 'mentee', headline: 'Étudiante en informatique', company_or_school: 'Université de Douala', years_of_experience: 0, linkedin_url: null, skills: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Mentoré')).toBeVisible()
    await expect(canvas.getByText('Moins d’un an')).toBeVisible()
    await expect(canvas.getByText('Non renseigné')).toBeVisible()
    await expect(canvas.getByText('Aucune technologie renseignée')).toBeVisible()
  },
}
export const UnknownLabels: Story = {
  args: { skillLabels: {}, profile: { ...profile, years_of_experience: 1 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('docker')).toBeVisible()
    await expect(canvas.getByText('1 an')).toBeVisible()
  },
}
export const Imported: Story = {
  args: {
    profile: {
      ...profile,
      company_or_school: 'Collectif Mongulu',
      years_of_experience: 4,
      linkedin_skills: ['Rust'],
      linkedin_details: {
        company: 'Atelier numérique',
        school: 'Université de Douala',
        experienceMonths: 7,
        experience: [{ title: 'Architecte cloud', company: 'Atelier numérique', start: 'Apr 2026', end: 'Present' }],
        education: [{ school: 'Université de Douala', degree: 'Master', field: 'Informatique', start: '2023', end: '2025' }],
      },
    },
  },
  play: async ({ canvas }) => {
    const career = within(canvas.getByRole('region', { name: 'Parcours professionnel' }))
    await expect(career.getByText('Collectif Mongulu')).toBeVisible()
    await expect(career.getByText('4 ans')).toBeVisible()
    await expect(canvas.getByText('Rust')).toBeVisible()
    const history = within(canvas.getByRole('region', { name: 'Parcours importé de LinkedIn' }))
    await expect(history.getByText('7 mois')).toBeVisible()
    await expect(history.getByRole('heading', { name: 'Postes' })).toBeVisible()
    await expect(history.getByText('avr. 2026 – Aujourd’hui')).toBeVisible()
    await expect(history.getByRole('heading', { name: 'Formations' })).toBeVisible()
  },
}
export const MissingData: Story = {
  args: {
    email: undefined,
    profile: { ...profile, headline: null, company_or_school: null, years_of_experience: null, linkedin_url: null, skills: null },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Adresse e-mail non disponible')).toBeVisible()
    await expect(canvas.queryByRole('link', { name: /Voir le profil LinkedIn/ })).not.toBeInTheDocument()
  },
}
export const LongValues: Story = {
  args: {
    email: 'une.adresse.particulierement.longue.pour.verifier.le-retour-a-la-ligne@example.invalid',
    profile: {
      ...profile,
      display_name: 'Membre du collectif avec plusieurs prénoms et un nom particulièrement long',
      headline: 'Responsable de l’ingénierie plateforme et de la fiabilité des systèmes distribués',
      company_or_school: 'ServicesNumeriquesEtInfrastructuresCloud'.repeat(3),
    },
  },
}
