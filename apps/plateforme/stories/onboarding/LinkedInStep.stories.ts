import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import LinkedInStep from '../../app/components/onboarding/LinkedInStep.vue'

const meta = {
  title: 'Plateforme/Onboarding/Import LinkedIn',
  component: LinkedInStep,
  args: { headingId: 'step-title', modelValue: 'https://www.linkedin.com/in/exemple', error: '', saving: false, onSubmit: fn() },
} satisfies Meta<typeof LinkedInStep>

export default meta
type Story = StoryObj<typeof meta>

export const Confirm: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const submit = canvas.getByRole('button', { name: 'Importer et créer mon profil' })
    await expect(submit).toBeDisabled()
    await userEvent.click(canvas.getByRole('checkbox', { name: /J’autorise l’import/ }))
    await userEvent.click(submit)
    await expect(args.onSubmit).toHaveBeenCalledWith(true)
  },
}

export const Loading: Story = { args: { saving: true } }
export const Error: Story = { args: { error: 'Vérifiez l’adresse de votre profil LinkedIn.' } }
