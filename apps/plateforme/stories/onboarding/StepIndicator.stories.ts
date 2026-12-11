import type { Meta, StoryObj } from '@storybook/vue3'
import { expect } from 'storybook/test'
import StepIndicator from '../../app/components/onboarding/StepIndicator.vue'
import { onboardingSteps } from '../../app/utils/profile-draft'

const meta = {
  title: 'Plateforme/Onboarding/Progression',
  component: StepIndicator,
  args: { steps: onboardingSteps('manual'), current: 'parcours', showTotal: true },
} satisfies Meta<typeof StepIndicator>
export default meta
type Story = StoryObj<typeof meta>

export const Parcours: Story = {
  play: async ({ canvas }) => {
    const current = canvas.getByText('Parcours', { exact: true }).closest('li')
    await expect(current).toHaveAttribute('aria-current', 'step')
    await expect(canvas.getByText('Étape 4 sur 5 · Parcours')).not.toHaveAttribute('aria-hidden')
    await expect(canvas.getAllByText('(terminée)')).toHaveLength(3)
  },
}
export const Role: Story = {
  args: { current: 'role', steps: onboardingSteps(null), showTotal: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Rôle', { exact: true }).closest('li')).toHaveAttribute('aria-current', 'step')
    await expect(canvas.queryByText('(terminée)')).not.toBeInTheDocument()
  },
}
export const Relecture: Story = {
  args: { current: 'relecture', steps: onboardingSteps('linkedin') },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Relecture', { exact: true }).closest('li')).toHaveAttribute('aria-current', 'step')
    await expect(canvas.getAllByText('(terminée)')).toHaveLength(3)
  },
}
