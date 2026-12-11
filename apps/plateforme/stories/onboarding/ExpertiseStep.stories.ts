import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import ExpertiseStep from '../../app/components/onboarding/ExpertiseStep.vue'
import { filledInput, sampleSkills, withDraft } from './draft'

const meta = {
  title: 'Plateforme/Onboarding/Compétences',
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
    onSkip: fn(),
  },
} satisfies Meta<typeof ExpertiseStep>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const category = canvas.getByRole('button', { name: 'Frontend' })
    category.focus()
    await userEvent.keyboard('{Enter}')
    await expect(await canvas.findByRole('checkbox', { name: 'Vue.js' })).toBeVisible()
    const search = canvas.getByRole('searchbox', { name: 'Rechercher une technologie' })
    await userEvent.type(search, 'zzz')
    await expect(canvas.getByText(/Aucun résultat/)).toBeVisible()
    await userEvent.clear(search)
    await userEvent.type(search, 'vue')
    await userEvent.click(await canvas.findByRole('checkbox', { name: 'Vue.js' }))
    await userEvent.clear(search)
    await userEvent.type(search, 'docker')
    await userEvent.click(await canvas.findByRole('checkbox', { name: 'Docker' }))
    const selected = canvas.getByRole('list', { name: 'Technologies sélectionnées' })
    await expect(selected).toHaveTextContent('Vue.js')
    await expect(selected).toHaveTextContent('Docker')
    await expect(canvas.getByRole('status')).toHaveTextContent('2 technologies sélectionnées')
    await userEvent.click(canvas.getByRole('button', { name: 'Finaliser mon profil' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const Optional: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Passer cette étape' }))
    await expect(args.onSkip).toHaveBeenCalledTimes(1)
    await expect(args.onNext).not.toHaveBeenCalled()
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
    await expect(canvas.getByRole('list', { name: 'Technologies sélectionnées' })).toHaveTextContent('TypeScript')
  },
}
