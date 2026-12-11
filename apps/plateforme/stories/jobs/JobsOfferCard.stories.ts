import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from 'storybook/test'
import JobsOfferCard from '../../app/components/jobs/JobsOfferCard.vue'
import { jobOffers, longCompanyOffer } from './fixtures'

const meta = {
  title: 'Plateforme/Offres/Carte',
  component: JobsOfferCard,
  args: { offer: jobOffers[0]! },
} satisfies Meta<typeof JobsOfferCard>
export default meta
type Story = StoryObj<typeof meta>

export const Emploi: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Emploi')).toBeVisible()
    await expect(canvas.getByRole('heading', { level: 2, name: 'Développeuse back-end Node.js' })).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Voir l’offre : Développeuse back-end Node.js' })).toHaveAttribute('href', `/offres/${jobOffers[0]!.id}`)
    await expect(canvas.getByText('Il y a 2 jours')).toBeVisible()
    await expect(canvas.getByText('Entreprise Exemple')).toBeVisible()
  },
}
export const Stage: Story = {
  args: { offer: jobOffers[1]! },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Stage')).toBeVisible()
    await expect(canvas.getByText('Il y a 5 jours')).toBeVisible()
  },
}
export const Alternance: Story = {
  args: { offer: jobOffers[2]! },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Alternance')).toBeVisible()
    await expect(canvas.getByText('Hier')).toBeVisible()
  },
}
export const ContenuLong: Story = {
  args: { offer: { ...jobOffers[0]!, title: 'Ingénieure logiciel senior spécialisée en architecture distribuée et en observabilité des plateformes', company: 'Une entreprise partenaire au nom particulièrement long du Collectif', location: 'Douala, Yaoundé ou télétravail depuis le Cameroun' } },
}
export const Mobile: Story = {
  args: { offer: longCompanyOffer },
  render: args => ({
    components: { JobsOfferCard },
    setup: () => ({ args }),
    template: '<div style="max-width: 320px"><JobsOfferCard v-bind="args" /></div>',
  }),
  play: async ({ canvas }) => {
    const card = canvas.getByRole('article')
    await expect(canvas.getByText(longCompanyOffer.company)).toBeVisible()
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
  },
}
