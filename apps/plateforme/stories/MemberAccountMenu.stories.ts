import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, waitFor, within } from 'storybook/test'
import MemberAccountMenu from '../app/components/auth/MemberAccountMenu.vue'

const meta = {
  title: 'Plateforme/Menu du compte',
  component: MemberAccountMenu,
  args: { name: 'Membre Exemple', profileAvailable: true, onSignOut: fn() },
} satisfies Meta<typeof MemberAccountMenu>

export default meta
type Story = StoryObj<typeof meta>

export const Compte: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    canvas.getByRole('button', { name: 'Menu du compte' }).focus()
    await userEvent.keyboard('{Enter}')
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('menuitem', { name: 'Mon profil' })).toBeVisible())
    await userEvent.click(body.getByRole('menuitem', { name: 'Se déconnecter' }))
    await expect(args.onSignOut).toHaveBeenCalledTimes(1)
  },
}

export const ProfilIncomplet: Story = {
  args: { profileAvailable: false, name: null },
}
