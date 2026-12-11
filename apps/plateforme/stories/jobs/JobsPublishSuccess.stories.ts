import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from 'storybook/test'
import JobsPublishSuccess from '../../app/components/jobs/JobsPublishSuccess.vue'
import { jobOffers } from './fixtures'

const meta = {
  title: 'Plateforme/Offres/Publication réussie',
  component: JobsPublishSuccess,
  args: { offer: jobOffers[0]! },
} satisfies Meta<typeof JobsPublishSuccess>
export default meta
type Story = StoryObj<typeof meta>

export const Confirmation: Story = {
  play: async ({ canvas }) => {
    const message = canvas.getByRole('status')
    await expect(message).toHaveTextContent('Votre offre est publiée.')
    await expect(message).toHaveFocus()
    await expect(canvas.getByRole('link', { name: 'Voir mon offre' })).toHaveAttribute('href', `/offres/${jobOffers[0]!.id}?depuis=mes-offres`)
    await expect(canvas.getByRole('link', { name: 'Mes offres', exact: true })).toHaveAttribute('href', '/mes-offres')
  },
}
