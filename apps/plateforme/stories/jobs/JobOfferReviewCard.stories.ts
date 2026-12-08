import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import JobOfferReviewCard from '../../app/components/jobs/JobOfferReviewCard.vue'
import type { JobOfferRecord } from '../../app/utils/job-offers'

const offer: JobOfferRecord = {
  id: 'o1',
  author_id: 'u2',
  type: 'alternance',
  title: 'Développeur·se Vue.js',
  company: 'Mongulu',
  location: 'Douala ou à distance',
  description: 'Rejoindre une équipe produit pour construire la plateforme de mentorat.\n\nProfil : curieux·se et autonome.',
  apply_url: 'https://example.com/jobs/1',
  apply_email: 'jobs@example.com',
  status: 'pending',
  reviewed_by: null,
  reviewed_at: null,
  created_at: '2026-12-08T10:00:00Z',
  updated_at: '2026-12-08T10:00:00Z',
}

const meta = {
  title: 'Plateforme/Offres/Offre à valider',
  component: JobOfferReviewCard,
  args: { offer, own: false, busy: null, onApprove: fn(), onDelete: fn() },
} satisfies Meta<typeof JobOfferReviewCard>
export default meta
type Story = StoryObj<typeof meta>

export const Approve: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: offer.title })).toBeVisible()
    await expect(canvas.getByText('jobs@example.com')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Valider et publier' }))
    await expect(args.onApprove).toHaveBeenCalledTimes(1)
  },
}

export const DeleteWithConfirmation: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Supprimer' }))
    await expect(args.onDelete).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Supprimer' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Oui, supprimer' }))
    await expect(args.onDelete).toHaveBeenCalledTimes(1)
  },
}

export const OwnOffer: Story = {
  args: { own: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button', { name: 'Valider et publier' })).toBeNull()
    await expect(canvas.getByText('Un autre mentor doit valider votre offre.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Supprimer' })).toBeEnabled()
  },
}

export const Approving: Story = {
  args: { busy: 'approve' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /Supprimer/ })).toBeDisabled()
  },
}
