import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import JobsOfferDetail from '../../app/components/jobs/JobsOfferDetail.vue'
import { jobOffers } from './fixtures'

const meta = {
  title: 'Plateforme/Offres/Détail',
  component: JobsOfferDetail,
  args: { offer: jobOffers[0]!, status: 'ready', onRetry: fn() },
} satisfies Meta<typeof JobsOfferDetail>
export default meta
type Story = StoryObj<typeof meta>

export const LienExterne: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: 'Développeuse back-end Node.js' })).toBeVisible()
    await expect(canvas.getByText('Emploi')).toBeVisible()
    await expect(canvas.getByText('Douala')).toBeVisible()
    await expect(canvas.getByText('Publiée il y a 2 jours')).toBeVisible()
    await expect(canvas.getByRole('heading', { level: 2, name: 'À propos du poste' })).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Retour aux offres' })).toHaveAttribute('href', '/offres')
    const apply = canvas.getByRole('link', { name: 'Candidater sur jobs.example.test (site externe, nouvel onglet)' })
    await expect(apply).toHaveAttribute('href', 'https://jobs.example.test/backend')
    await expect(apply).toHaveAttribute('target', '_blank')
    await expect(apply).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  },
}
export const Email: Story = {
  args: { offer: jobOffers[1]! },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Candidater par email à stages@example.test' }))
      .toHaveAttribute('href', 'mailto:stages@example.test')
  },
}
export const SansModalite: Story = {
  args: { offer: jobOffers[2]! },
  play: async ({ canvas }) => expect(canvas.getByText(/Les modalités de candidature ne sont pas renseignées/)).toBeVisible(),
}
export const Indisponible: Story = {
  args: { offer: null },
  play: async ({ canvas }) => expect(canvas.getByRole('heading', { name: 'Offre indisponible' })).toBeVisible(),
}
export const Chargement: Story = {
  args: { offer: null, status: 'loading' },
  play: async ({ canvas }) => expect(canvas.getByRole('heading', { level: 1, name: 'Offre' })).toBeInTheDocument(),
}
export const Erreur: Story = {
  args: { offer: null, status: 'error' },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: 'Offre' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
}
export const Mobile: Story = {
  render: args => ({
    components: { JobsOfferDetail },
    setup: () => ({ args }),
    template: '<div style="max-width: 320px"><JobsOfferDetail v-bind="args" /></div>',
  }),
}
