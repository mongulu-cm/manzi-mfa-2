import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import ExpertiseStep from '../../app/components/onboarding/ExpertiseStep.vue'
import { filledInput, sampleSkills, withDraft } from './draft'

const meta = {
  title: 'Plateforme/Onboarding/Expertise',
  component: ExpertiseStep,
  render: withDraft(ExpertiseStep),
  args: {
    modelValue: { ...filledInput, skills: [] },
    headingId: 'step-title',
    skills: sampleSkills,
    status: 'ready',
    onNext: fn(),
    onBack: fn(),
    onRetry: fn(),
  },
} satisfies Meta<typeof ExpertiseStep>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('group', { name: 'Frontend' })).toBeVisible()
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Vue.js' }))
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Docker' }))
    await expect(canvas.getByRole('checkbox', { name: 'Vue.js' })).toBeChecked()
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Vue.js' }))
    await expect(canvas.getByRole('checkbox', { name: 'Vue.js' })).not.toBeChecked()
    await expect(canvas.getByRole('checkbox', { name: 'Docker' })).toBeChecked()
    await userEvent.click(canvas.getByRole('button', { name: 'Finaliser mon profil' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const WithoutStack: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Finaliser mon profil' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const Loading: Story = { args: { status: 'loading', skills: [] } }

export const CatalogUnavailable: Story = {
  args: { status: 'error', skills: [] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.onRetry).toHaveBeenCalledTimes(1)
    await userEvent.click(canvas.getByRole('button', { name: 'Finaliser mon profil' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const Saving: Story = { args: { saving: true, modelValue: filledInput } }

export const SaveError: Story = {
  args: { modelValue: filledInput, saveError: 'Votre profil n’a pas été enregistré. Vos réponses sont conservées : vérifiez votre connexion et réessayez.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Vos réponses sont conservées')
    await expect(canvas.getByRole('checkbox', { name: 'TypeScript' })).toBeChecked()
  },
}
