import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import MethodChoice from '../../app/components/onboarding/MethodChoice.vue'

const meta = {
  title: 'Plateforme/Onboarding/Méthode',
  component: MethodChoice,
  args: { headingId: 'step-title', importStatus: 'ready', onManual: fn(), onLinkedin: fn(), onRetry: fn() },
} satisfies Meta<typeof MethodChoice>
export default meta
type Story = StoryObj<typeof meta>

export const Choice: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const manual = canvas.getByRole('button', { name: 'Remplir le formulaire' })
    manual.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onManual).toHaveBeenCalledTimes(1)
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Importer depuis LinkedIn' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onLinkedin).toHaveBeenCalledTimes(1)
  },
}

export const Loading: Story = { args: { importStatus: 'loading' } }

export const ImportUnavailable: Story = {
  args: { importStatus: 'error' },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('button', { name: 'Remplir le formulaire' })).toBeEnabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Vérifier à nouveau' }))
    await expect(args.onRetry).toHaveBeenCalledTimes(1)
  },
}
