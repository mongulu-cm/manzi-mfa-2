import * as Sentry from '@sentry/nuxt'
import { loadTechSkills, type TechSkill } from '../utils/profile'

export function useTechSkills() {
  const skills = useState<TechSkill[]>('tech-skills', () => [])
  const status = useState<'idle' | 'loading' | 'ready' | 'error'>('tech-skills-status', () => 'idle')

  async function load() {
    if (['loading', 'ready'].includes(status.value)) return
    status.value = 'loading'
    try {
      skills.value = await loadTechSkills(useNuxtApp().$supabase)
      status.value = 'ready'
    }
    catch {
      status.value = 'error'
      Sentry.captureMessage('tech_skills_unavailable', { level: 'warning' })
    }
  }

  function retry() {
    status.value = 'idle'
    return load()
  }

  return { skills, status, load, retry }
}
