import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import JobsLoadState from '../../app/components/jobs/JobsLoadState.vue'

const meta = {
  title: 'Plateforme/Offres/États',
  component: JobsLoadState,
  args: {
    status: 'loading',
    loadingLabel: 'Chargement des offres…',
    errorMessage: 'Les offres n’ont pas pu être chargées.',
    skeletons: ['h-20', 'h-20'],
    loadingClass: 'grid gap-4',
    onRetry: fn(),
  },
} satisfies Meta<typeof JobsLoadState>
export default meta
type Story = StoryObj<typeof meta>

export const Chargement: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Chargement des offres…')
    await expect(canvas.queryByRole('alert')).toBeNull()
  },
}
export const Erreur: Story = {
  args: { status: 'error' },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
}
