import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import JobsOfferList from '../../app/components/jobs/JobsOfferList.vue'
import { jobOffers } from './fixtures'

const meta = {
  title: 'Plateforme/Offres/Liste',
  component: JobsOfferList,
  args: { 'offers': jobOffers, 'status': 'ready', 'type': null, 'onUpdate:type': fn(), 'onRetry': fn() },
} satisfies Meta<typeof JobsOfferList>
export default meta
type Story = StoryObj<typeof meta>

export const Toutes: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
    await expect(canvas.getByRole('button', { name: 'Toutes' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: 'Stage' }))
    await expect(args['onUpdate:type']).toHaveBeenCalledWith('stage')
  },
}
export const FiltreStage: Story = {
  args: { offers: [jobOffers[1]!], type: 'stage' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Stage' })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1)
  },
}
export const Chargement: Story = {
  args: { status: 'loading', offers: [] },
  play: async ({ canvas }) => expect(canvas.getByText('Chargement des offres…')).toBeInTheDocument(),
}
export const Vide: Story = {
  args: { offers: [] },
  play: async ({ canvas }) => expect(canvas.getByText('Aucune offre active pour le moment. Revenez bientôt.')).toBeVisible(),
}
export const VideFiltre: Story = {
  args: { offers: [], type: 'alternance' },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Aucune offre de type « Alternance » pour le moment.')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Voir toutes les offres' }))
    await expect(args['onUpdate:type']).toHaveBeenCalledWith(null)
  },
}
export const Erreur: Story = {
  args: { status: 'error', offers: [] },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.onRetry).toHaveBeenCalled()
  },
}
export const Mobile: Story = {
  render: args => ({
    components: { JobsOfferList },
    setup: () => ({ args }),
    template: '<div style="max-width: 320px"><JobsOfferList v-bind="args" /></div>',
  }),
}
