import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, waitFor } from 'storybook/test'
import IdentityStep from '../../app/components/onboarding/IdentityStep.vue'
import { emptyInput, withDraft } from './draft'

const meta = {
  title: 'Plateforme/Onboarding/Identité',
  component: IdentityStep,
  render: withDraft(IdentityStep),
  args: { modelValue: { ...emptyInput, role: 'mentee', displayName: 'Awa Ndiaye' }, headingId: 'step-title', onNext: fn(), onBack: fn() },
} satisfies Meta<typeof IdentityStep>
export default meta
type Story = StoryObj<typeof meta>

export const Prefilled: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('textbox', { name: /Nom/ })).toHaveValue('Awa Ndiaye')
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
    await userEvent.click(canvas.getByRole('button', { name: 'Retour' }))
    await expect(args.onBack).toHaveBeenCalledTimes(1)
  },
}

export const MissingName: Story = {
  args: { modelValue: { ...emptyInput, role: 'mentee' } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer' }))
    const field = canvas.getByRole('textbox', { name: /Nom/ })
    await waitFor(() => expect(field).toHaveAccessibleDescription(/Indiquez votre nom/))
    await waitFor(() => expect(field).toHaveFocus())
    await expect(args.onNext).not.toHaveBeenCalled()
  },
}

export const LongName: Story = {
  args: { modelValue: { ...emptyInput, role: 'mentor', displayName: 'Marie-Christine Ngo Mbappé Essomba épouse Nkoulou-Abessolo' } },
}
