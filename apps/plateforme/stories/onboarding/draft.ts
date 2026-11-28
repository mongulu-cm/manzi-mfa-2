import { defineComponent, h, ref, type Component } from 'vue'
import type { ProfileCompletionInput } from '../../../../layers/mongulu/app/types/profile'
import type { TechSkill } from '../../app/utils/profile'

export const emptyInput: ProfileCompletionInput = {
  role: null, displayName: '', headline: '', companyOrSchool: '', yearsOfExperience: null, linkedinUrl: '', skills: [],
}

export const filledInput: ProfileCompletionInput = {
  role: 'mentor',
  displayName: 'Awa Ndiaye',
  headline: 'Architecte cloud',
  companyOrSchool: 'Mongulu',
  yearsOfExperience: 8,
  linkedinUrl: 'https://www.linkedin.com/in/awa-exemple',
  skills: ['typescript', 'docker'],
}

export const sampleSkills: TechSkill[] = [
  { slug: 'typescript', label: 'TypeScript', category: 'langage' },
  { slug: 'python', label: 'Python', category: 'langage' },
  { slug: 'vuejs', label: 'Vue.js', category: 'frontend' },
  { slug: 'react', label: 'React', category: 'frontend' },
  { slug: 'docker', label: 'Docker', category: 'cloud-devops' },
  { slug: 'kubernetes', label: 'Kubernetes', category: 'cloud-devops' },
]

/** Rend un composant d'étape avec un brouillon réactif, comme la page /onboarding. */
export function withDraft(component: Component) {
  return (args: Record<string, unknown>) => defineComponent({
    setup() {
      // Les args Storybook sont des proxys : structuredClone les refuse.
      const initial = args.modelValue as ProfileCompletionInput
      const input = ref<ProfileCompletionInput>({ ...initial, skills: [...initial.skills] })
      return () => h(component, {
        ...args,
        'modelValue': input.value,
        'onUpdate:modelValue': (value: ProfileCompletionInput) => {
          input.value = value
        },
      })
    },
  })
}
