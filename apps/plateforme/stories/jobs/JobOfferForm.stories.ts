import type { Meta, StoryObj } from '@storybook/vue3'
import { defineComponent, h, ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import JobOfferForm from '../../app/components/jobs/JobOfferForm.vue'
import { emptyJobOffer, jobOfferMessages, jobOfferPublishMessages, type JobOfferInput } from '../../app/utils/job-offers'

const filled: JobOfferInput = {
  type: 'alternance',
  title: 'Développeur·se Vue.js',
  company: 'Mongulu',
  location: 'Douala ou à distance',
  description: 'Rejoindre une équipe produit pour construire la plateforme de mentorat de la communauté.',
  applyUrl: 'https://example.com/jobs/1',
  applyEmail: '',
}

const meta = {
  title: 'Plateforme/Offres/Formulaire de publication',
  component: JobOfferForm,
  // Rendu avec une offre réactive, comme la page /offres/publier.
  render: args => defineComponent({
    setup() {
      const offer = ref<JobOfferInput>({ ...(args.modelValue as JobOfferInput) })
      return () => h(JobOfferForm, {
        ...args,
        'modelValue': offer.value,
        'onUpdate:modelValue': (value: JobOfferInput) => {
          offer.value = value
        },
      })
    },
  }),
  args: { modelValue: emptyJobOffer(), onSubmit: fn() },
} satisfies Meta<typeof JobOfferForm>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Publier l’offre' }))
    const title = canvas.getByRole('textbox', { name: /Titre du poste/ })
    await waitFor(() => expect(title).toHaveAccessibleDescription(new RegExp(jobOfferMessages.title.slice(0, 20))))
    await expect(canvas.getByText(jobOfferMessages.applyChannel)).toBeVisible()
    await expect(args.onSubmit).not.toHaveBeenCalled()
  },
}

export const FillAndSubmit: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const group = canvas.getByRole('radiogroup', { name: 'Type de contrat' })
    const stage = canvas.getByRole('radio', { name: 'Stage' })
    const target = stage.closest('label')!
    await expect(group).toContainElement(stage)
    await expect(target.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    await expect(target.getBoundingClientRect().width).toBeGreaterThanOrEqual(44)
    await userEvent.click(target)
    await expect(stage).toBeChecked()
    const description = canvas.getByRole('textbox', { name: /Description du poste/ })
    await expect(description).toHaveAccessibleDescription(/30 à 5\s000 caractères/)
    await userEvent.type(canvas.getByRole('textbox', { name: /Titre du poste/ }), 'Stage Data Analyst')
    await userEvent.type(canvas.getByRole('textbox', { name: /Nom de l’entreprise/ }), 'Mongulu')
    await userEvent.type(canvas.getByRole('textbox', { name: /Ville \/ Pays/ }), 'Yaoundé')
    await userEvent.type(description, 'Stage de six mois en analyse de données produit.')
    await userEvent.type(canvas.getByRole('textbox', { name: /Adresse e-mail de candidature/ }), 'jobs@example.com')
    await userEvent.click(canvas.getByRole('button', { name: 'Publier l’offre' }))
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1))
  },
}

export const InvalidLink: Story = {
  args: { modelValue: { ...filled, applyUrl: 'http://example.com' } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Publier l’offre' }))
    const link = canvas.getByRole('textbox', { name: /Lien de candidature/ })
    await waitFor(() => expect(link).toHaveAccessibleDescription(/https:\/\//))
    await waitFor(() => expect(link).toHaveFocus())
    await expect(args.onSubmit).not.toHaveBeenCalled()
  },
}

export const Publishing: Story = {
  args: { modelValue: filled, loading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /Publier l’offre/ })).toBeDisabled()
  },
}

export const ServerError: Story = {
  args: { modelValue: filled, error: jobOfferPublishMessages.unavailable },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(/n’a pas pu être confirmée/)
    await expect(canvas.getByRole('textbox', { name: /Titre du poste/ })).toHaveValue(filled.title)
  },
}

export const LongContent: Story = {
  args: {
    modelValue: {
      ...filled,
      title: 'Ingénieur·e logiciel senior full-stack TypeScript, Vue.js et Node.js pour plateforme de mentorat',
      company: 'Collectif Mongulu — Association des professionnels camerounais de la tech',
      description: 'Missions : '.concat('concevoir, développer et maintenir des fonctionnalités produit. '.repeat(20)),
      applyEmail: 'recrutement.equipe-produit@example.com',
    },
  },
}
