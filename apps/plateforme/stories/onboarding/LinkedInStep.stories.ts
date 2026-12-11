import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import LinkedInStep from '../../app/components/onboarding/LinkedInStep.vue'

const meta = {
  title: 'Plateforme/Onboarding/Import LinkedIn',
  component: LinkedInStep,
  args: { headingId: 'step-title', modelValue: 'https://www.linkedin.com/in/exemple', privacyUrl: 'https://manzi-mfa-2.mongulu.cm/confidentialite', error: '', saving: false, onSubmit: fn() },
} satisfies Meta<typeof LinkedInStep>

export default meta
type Story = StoryObj<typeof meta>

export const Submit: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('link', { name: /Confidentialité/ })).toBeVisible()
    const submit = canvas.getByRole('button', { name: 'Préparer la relecture' })
    await expect(submit).toBeEnabled()
    await userEvent.click(submit)
    await expect(args.onSubmit).toHaveBeenCalledTimes(1)
  },
}

export const Loading: Story = { args: { saving: true } }
export const Error: Story = { args: { error: 'Vérifiez l’adresse de votre profil LinkedIn.' } }
