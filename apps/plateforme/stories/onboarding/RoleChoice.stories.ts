import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import RoleChoice from '../../app/components/onboarding/RoleChoice.vue'
import { emptyInput, withDraft } from './draft'

const meta = {
  title: 'Plateforme/Onboarding/Choix du rôle',
  component: RoleChoice,
  render: withDraft(RoleChoice),
  args: { modelValue: emptyInput, headingId: 'step-title', onNext: fn() },
} satisfies Meta<typeof RoleChoice>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer' }))
    await expect(await canvas.findByText('Choisissez votre rôle.')).toBeVisible()
    await expect(args.onNext).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('radio', { name: /Je souhaite devenir mentor/ }))
    await expect(canvas.getByRole('radio', { name: /Je souhaite devenir mentor/ })).toBeChecked()
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const Keyboard: Story = {
  play: async ({ canvas, userEvent, args }) => {
    canvas.getByRole('radio', { name: /Je cherche un mentor/ }).focus()
    await userEvent.keyboard(' ')
    await expect(canvas.getByRole('radio', { name: /Je cherche un mentor/ })).toBeChecked()
    // Reka déplace le focus avec les flèches ; Espace sélectionne la carte ciblée.
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard(' ')
    await expect(canvas.getByRole('radio', { name: /Je souhaite devenir mentor/ })).toBeChecked()
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const Selected: Story = { args: { modelValue: { ...emptyInput, role: 'mentee' } } }
