import type { Meta, StoryObj } from '@storybook/vue3'
import { expect, fn } from 'storybook/test'
import { defineComponent, h, ref } from 'vue'
import type { LinkedInReviewEdits, LinkedInReviewPreview } from '../../shared/types/linkedin-review'
import LinkedInReview from '../../app/components/onboarding/LinkedInReview.vue'
import { linkedInReviewEdits } from '../../app/components/onboarding/linkedin-review'

const preview: LinkedInReviewPreview = {
  displayName: 'Awa Ndiaye',
  headline: 'Développeuse web',
  companyOrSchool: 'Atelier de Douala',
  yearsOfExperience: 3,
  skills: ['Rust', 'TypeScript'],
  details: {
    company: 'Atelier de Douala', school: 'Université de Douala', experienceMonths: 38,
    experience: [{ title: 'Développeuse web', company: 'Atelier de Douala', start: 'Jan 2023', end: 'Present' }],
    education: [{ school: 'Université de Douala', degree: 'Licence', field: 'Informatique', start: 'Sep 2019', end: 'Jun 2022' }],
  },
}

const meta = {
  title: 'Plateforme/Onboarding/Relecture LinkedIn',
  component: LinkedInReview,
  args: {
    headingId: 'step-title',
    preview,
    role: 'mentor',
    privacyUrl: 'https://manzi-mfa-2.mongulu.cm/confidentialite',
    saving: false,
    expired: false,
    error: '',
    modelValue: linkedInReviewEdits(preview),
    onSubmit: fn(),
    onRefresh: fn(),
  },
  render: args => defineComponent({
    setup() {
      const model = ref<LinkedInReviewEdits>({ ...args.modelValue, skills: [...args.modelValue.skills] })
      return () => h(LinkedInReview, {
        ...args,
        'modelValue': model.value,
        'onUpdate:modelValue': (value: LinkedInReviewEdits) => { model.value = value },
      })
    },
  }),
} satisfies Meta<typeof LinkedInReview>
export default meta
type Story = StoryObj<typeof meta>

export const CorrectBeforeConfirming: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const headline = canvas.getByRole('textbox', { name: 'Métier' })
    await expect(headline).toHaveValue('Développeuse web')
    await userEvent.clear(headline)
    await userEvent.type(headline, 'Ingénieure web')
    await userEvent.click(canvas.getByRole('button', { name: 'Compétences importées' }))
    const rust = await canvas.findByRole('checkbox', { name: 'Rust' })
    await expect(rust).toBeChecked()
    await userEvent.click(rust)
    await expect(canvas.getByRole('status')).toHaveTextContent('1 sur 2 à conserver')
    await userEvent.click(canvas.getByRole('button', { name: 'Postes et formations importés' }))
    await expect(canvas.getByRole('heading', { level: 3, name: 'Parcours importé de LinkedIn' })).toBeVisible()
    await expect(canvas.getByRole('heading', { level: 4, name: /^Postes$/ })).toBeVisible()
    await expect(canvas.getByText(/Si votre profil de mentor est actif/)).toBeVisible()
    await expect(canvas.getByRole('link', { name: /Confidentialité/ })).toBeVisible()
    await expect(args.onSubmit).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Confirmer et créer mon profil' }))
    await expect(args.onSubmit).toHaveBeenCalledTimes(1)
    await expect(headline).toHaveValue('Ingénieure web')
  },
}

export const Expired: Story = {
  args: { expired: true, modelValue: { ...linkedInReviewEdits(preview), headline: 'Ingénieure web' } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('button', { name: 'Confirmer et créer mon profil' })).toBeDisabled()
    await expect(canvas.getByRole('textbox', { name: 'Métier' })).toHaveValue('Ingénieure web')
    await userEvent.click(canvas.getByRole('button', { name: 'Relancer l’import' }))
    await expect(args.onRefresh).toHaveBeenCalledTimes(1)
  },
}

const emptyPreview = {
  ...preview,
  headline: null,
  companyOrSchool: null,
  yearsOfExperience: null,
  skills: [],
  details: { company: null, school: null, experienceMonths: null, experience: [], education: [] },
}
export const SparseMentee: Story = {
  args: { role: 'mentee', preview: emptyPreview, modelValue: linkedInReviewEdits(emptyPreview) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/seuls les autres mentorés/)).toBeVisible()
  },
}
