import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import JobsDeleteOffer from '../../app/components/jobs/JobsDeleteOffer.vue'

const meta = {
  title: 'Plateforme/Offres/Suppression',
  component: JobsDeleteOffer,
  args: { title: 'Stage DevOps de six mois', onDelete: fn() },
} satisfies Meta<typeof JobsDeleteOffer>
export default meta
type Story = StoryObj<typeof meta>

export const Confirmation: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Supprimer l’offre' }))
    await expect(canvas.getByRole('group', { name: 'Confirmer la suppression de « Stage DevOps de six mois »' })).toBeVisible()
    await expect(args.onDelete).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Oui, supprimer' }))
    await expect(args.onDelete).toHaveBeenCalledOnce()
  },
}
export const Annulation: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Supprimer l’offre' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler' }))
    await expect(canvas.getByRole('button', { name: 'Supprimer l’offre' })).toBeVisible()
    await expect(args.onDelete).not.toHaveBeenCalled()
  },
}
export const EnCours: Story = { args: { busy: true } }
export const Erreur: Story = {
  args: { error: 'L’action n’a pas abouti. Vérifiez votre connexion et réessayez.' },
  play: async ({ canvas }) => expect(canvas.getByRole('alert')).toBeVisible(),
}
