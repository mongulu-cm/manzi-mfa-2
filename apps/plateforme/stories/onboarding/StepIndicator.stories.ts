import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from 'storybook/test'
import StepIndicator from '../../app/components/onboarding/StepIndicator.vue'

const steps = [{ id: 'identite', title: 'Identité' }, { id: 'parcours', title: 'Parcours' }, { id: 'expertise', title: 'Expertise' }]

const meta = {
  title: 'Plateforme/Onboarding/Progression',
  component: StepIndicator,
  args: { steps, current: 'parcours' },
} satisfies Meta<typeof StepIndicator>
export default meta
type Story = StoryObj<typeof meta>

export const Parcours: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Étape 2 sur 3 — Parcours')).toBeVisible()
    await expect(canvas.getByText('Parcours').closest('li')).toHaveAttribute('aria-current', 'step')
    await expect(canvas.getByText('(terminée)')).toBeInTheDocument()
  },
}
export const Identite: Story = {
  args: { current: 'identite' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Identité').closest('li')).toHaveAttribute('aria-current', 'step')
    await expect(canvas.queryByText('(terminée)')).not.toBeInTheDocument()
  },
}
export const Expertise: Story = {
  args: { current: 'expertise' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Expertise').closest('li')).toHaveAttribute('aria-current', 'step')
    await expect(canvas.getAllByText('(terminée)')).toHaveLength(2)
  },
}
