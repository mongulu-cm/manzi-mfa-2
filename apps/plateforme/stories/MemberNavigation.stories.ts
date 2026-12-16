import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from 'storybook/test'
import MemberNavigation from '../app/components/auth/MemberNavigation.vue'

const meta = {
  title: 'Plateforme/Navigation membre',
  component: MemberNavigation,
  args: { active: '/annuaire' },
} satisfies Meta<typeof MemberNavigation>

export default meta
type Story = StoryObj<typeof meta>

export const Annuaire: Story = {
  play: async ({ canvas }) => {
    const navigation = canvas.getByRole('navigation', { name: 'Navigation principale' })
    await expect(navigation).toBeVisible()
    const home = canvas.getByRole('link', { name: 'Annuaire' })
    await expect(home).toHaveAttribute('href', '/annuaire')
    await expect(home).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('link', { name: 'Offres', exact: true })).toHaveAttribute('href', '/offres')
    await expect(canvas.getByRole('link', { name: 'Mes offres' })).toHaveAttribute('href', '/mes-offres')
    await expect(canvas.getByRole('link', { name: 'Mon profil' })).toHaveAttribute('href', '/profil')
  },
}

export const MesOffres: Story = {
  args: { active: '/mes-offres' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Mes offres' })).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('link', { name: 'Annuaire' })).not.toHaveAttribute('aria-current')
  },
}
