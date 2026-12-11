import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import { MAX_PROFILE_SKILLS } from '../../../../layers/mongulu/app/types/profile'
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

const largeCatalog = Array.from({ length: MAX_PROFILE_SKILLS + 1 }, (_, index) => ({
  slug: `tech-${index + 1}`,
  label: `Technologie ${index + 1}`,
  category: 'langage' as const,
}))

export const AtSelectionLimit: Story = {
  args: {
    modelValue: { ...filledInput, skills: largeCatalog.slice(0, MAX_PROFILE_SKILLS).map(skill => skill.slug) },
    skills: largeCatalog,
  },
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox', { name: 'Rechercher une technologie' })
    const lastChoice = `Technologie ${MAX_PROFILE_SKILLS + 1}`
    await userEvent.type(search, lastChoice)
    await expect(await canvas.findByRole('checkbox', { name: lastChoice, exact: true })).toBeDisabled()
    await userEvent.clear(search)
    const selectedChoice = `Technologie ${MAX_PROFILE_SKILLS}`
    await userEvent.type(search, selectedChoice)
    await userEvent.click(await canvas.findByRole('checkbox', { name: selectedChoice, exact: true }))
    await userEvent.clear(search)
    await userEvent.type(search, lastChoice)
    const available = await canvas.findByRole('checkbox', { name: lastChoice, exact: true })
    await expect(available).toBeEnabled()
    await userEvent.click(available)
    await expect(available).toBeChecked()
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
