import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, waitFor, within } from 'storybook/test'
import ProfileEditForm from '../../app/components/profile/ProfileEditForm.vue'
import { profileEditMessages, type ProfileRecord } from '../../app/utils/profile'

const profile: ProfileRecord = {
  id: 'user-a',
  display_name: 'Awa Ndiaye',
  avatar_url: null,
  created_at: '2026-12-01T00:00:00Z',
  role: 'mentor',
  headline: 'Ingénieure cloud',
  company_or_school: 'Mongulu',
  years_of_experience: 8,
  linkedin_url: null,
  skills: ['typescript', 'ancienne-tech'],
  is_onboarded: true,
}

const meta = {
  title: 'Plateforme/Profil/Modification',
  component: ProfileEditForm,
  args: {
    profile,
    skills: [
      { slug: 'typescript', label: 'TypeScript', category: 'langage' },
      { slug: 'docker', label: 'Docker', category: 'cloud-devops' },
    ],
    catalogStatus: 'ready',
    onSave: fn(),
    onCancel: fn(),
    onRetryCatalog: fn(),
  },
} satisfies Meta<typeof ProfileEditForm>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const technologies = canvas.getByLabelText('Technologies')
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(technologies)
    await userEvent.type(await body.findByPlaceholderText('Rechercher une technologie'), 'Dock')
    await userEvent.click(await body.findByRole('option', { name: 'Docker' }))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(args.onSave).toHaveBeenCalledWith(expect.objectContaining({ skills: ['typescript', 'docker'] })))
    await expect(canvas.getByText(/ancienne-tech/)).toBeVisible()
  },
}

export const Validation: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const name = canvas.getByRole('textbox', { name: /Nom/ })
    await userEvent.clear(name)
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(name).toHaveFocus())
    await expect(name).toHaveAccessibleDescription(/Indiquez votre nom/)
    await expect(args.onSave).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler' }))
    await expect(args.onCancel).toHaveBeenCalledOnce()
  },
}

export const Imported: Story = {
  args: {
    profile: {
      ...profile,
      headline: null,
      company_or_school: null,
      years_of_experience: null,
      linkedin_details: { company: null, school: null, experienceMonths: null, experience: [], education: [] },
      linkedin_skills: ['Rust'],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    const years = canvas.getByRole('textbox', { name: 'Années d’expérience' })
    await expect(years).toHaveValue('')
    await expect(years).not.toBeRequired()
    await userEvent.type(years, '3')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(args.onSave).toHaveBeenCalledWith(expect.objectContaining({ yearsOfExperience: '3' })))
  },
}

export const CatalogLoading: Story = { args: { catalogStatus: 'loading', skills: [] } }

export const CatalogUnavailable: Story = {
  args: { catalogStatus: 'error', skills: [] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Recharger les technologies' }))
    await expect(args.onRetryCatalog).toHaveBeenCalledOnce()
    await expect(canvas.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
  },
}

export const Saving: Story = {
  args: { saving: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Annuler' })).toBeDisabled()
    await expect(canvas.getByRole('textbox', { name: /Nom/ })).toBeDisabled()
  },
}

export const SaveError: Story = {
  args: { saveError: profileEditMessages.unavailable },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Vos modifications sont conservées.')
    await expect(canvas.getByRole('textbox', { name: /Nom/ })).toHaveValue(profile.display_name)
    await expect(canvas.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
  },
}
