import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import DirectoryList from '../../app/components/directory/DirectoryList.vue'
import type { DirectoryMember } from '../../app/utils/directory'

const mentor: DirectoryMember = {
  id: '1', display_name: 'Amina N.', role: 'mentor', headline: 'Architecte cloud',
  company_or_school: 'Mongulu', years_of_experience: 8, skills: ['TypeScript', 'Docker'],
  bio: 'J’accompagne les premières expériences en développement web.', avatar_url: null, selected: false,
}
const mentee: DirectoryMember = {
  ...mentor, id: '2', role: 'mentee', display_name: 'Eric M.', headline: 'Développeur web',
  company_or_school: 'Université de Douala', years_of_experience: 0, bio: null,
}
const meta = {
  title: 'Plateforme/Annuaire',
  component: DirectoryList,
  args: {
    viewerRole: 'mentee', members: [mentor, mentee], status: 'ready', selecting: '', failed: '',
    page: 1, hasNext: false, onSelect: fn(), onSearch: fn(), onPaginate: fn(),
  },
} satisfies Meta<typeof DirectoryList>
export default meta
type Story = StoryObj<typeof meta>

export const VueMentore: Story = {
  name: 'Vue du mentoré',
  play: async ({ canvas, args, userEvent }) => {
    await expect(canvas.getAllByRole('button', { name: /Choisir/ })).toHaveLength(1)
    await userEvent.click(canvas.getByRole('button', { name: /Choisir ce mentor, Amina/ }))
    await expect(args.onSelect).toHaveBeenCalledWith(mentor)
    await userEvent.type(canvas.getByRole('searchbox'), 'Docker{Enter}')
    await expect(args.onSearch).toHaveBeenCalledWith({ query: 'Docker', role: null })
    await userEvent.click(canvas.getByRole('button', { name: 'Mentors' }))
    await expect(args.onSearch).toHaveBeenCalledWith({ query: 'Docker', role: 'mentor' })
  },
}
export const Mentor: Story = {
  name: 'Vue du mentor',
  args: { viewerRole: 'mentor', members: [mentor] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button', { name: /Choisir/ })).toBeNull()
    await expect(canvas.queryByRole('group', { name: 'Filtrer par rôle' })).toBeNull()
  },
}
export const Chargement: Story = { args: { status: 'loading', members: [] } }
export const Vide: Story = { args: { members: [] } }
export const Erreur: Story = {
  args: { status: 'error', members: [] },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.onPaginate).toHaveBeenCalledWith(1)
    await expect(canvas.getByRole('region', { name: 'Résultats de la recherche' })).toHaveFocus()
  },
}
export const SelectionEnCours: Story = { args: { selecting: mentor.id } }
export const SelectionRefusee: Story = { args: { failed: mentor.id } }
export const Selection: Story = { args: { members: [{ ...mentor, selected: true }] } }
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1' } },
  args: {
    members: [{ ...mentor, display_name: 'A'.repeat(80), skills: ['X'.repeat(120)], headline: null, company_or_school: null, years_of_experience: null }],
    hasNext: true,
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Suivante' }))
    await expect(args.onPaginate).toHaveBeenCalledWith(2)
  },
}
