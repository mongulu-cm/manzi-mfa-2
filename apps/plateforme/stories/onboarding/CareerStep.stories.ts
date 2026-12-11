import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn, waitFor } from 'storybook/test'
import CareerStep from '../../app/components/onboarding/CareerStep.vue'
import { emptyInput, filledInput, withDraft } from './draft'

const meta = {
  title: 'Plateforme/Onboarding/Parcours',
  component: CareerStep,
  render: withDraft(CareerStep),
  args: { modelValue: { ...emptyInput, role: 'mentee', displayName: 'Awa' }, headingId: 'step-title', onNext: fn(), onBack: fn() },
} satisfies Meta<typeof CareerStep>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer vers les compétences' }))
    await expect(await canvas.findByText(/Indiquez votre métier/)).toBeVisible()
    await expect(canvas.getByText(/Indiquez un nombre d’années/)).toBeVisible()
    await expect(canvas.getByText(/Indiquez votre entreprise ou votre école/)).toBeVisible()
    await waitFor(() => expect(canvas.getByRole('textbox', { name: /Métier/ })).toHaveFocus())
    await expect(args.onNext).not.toHaveBeenCalled()
  },
}

export const Completed: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: /Métier/ }), 'Étudiante en informatique')
    await userEvent.type(canvas.getByRole('spinbutton', { name: /Années d’expérience/ }), '0')
    await userEvent.type(canvas.getByRole('textbox', { name: /Entreprise ou école/ }), 'Université de Douala')
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer vers les compétences' }))
    await expect(args.onNext).toHaveBeenCalledTimes(1)
  },
}

export const InvalidLinkedIn: Story = {
  args: { modelValue: { ...filledInput, linkedinUrl: 'linkedin.com/in/awa' } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Continuer vers les compétences' }))
    await waitFor(() => expect(canvas.getByRole('textbox', { name: /Profil LinkedIn/ })).toHaveAccessibleDescription(/commençant par https/))
    await expect(args.onNext).not.toHaveBeenCalled()
  },
}

export const Mentor: Story = { args: { modelValue: filledInput } }
export const LongValues: Story = {
  args: { modelValue: { ...filledInput, headline: 'Responsable de l’ingénierie plateforme et de la fiabilité des systèmes distribués', companyOrSchool: 'Société africaine de services numériques et d’infrastructures cloud' } },
}
