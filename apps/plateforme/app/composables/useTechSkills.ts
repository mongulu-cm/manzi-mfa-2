import { loadTechSkills, type TechSkill } from '../utils/profile'

export function useTechSkills() {
  const skills = useState<TechSkill[]>('tech-skills', () => [])
  const status = useState<'idle' | 'loading' | 'ready' | 'error'>('tech-skills-status', () => 'idle')

  async function load() {
    if (status.value === 'loading' || status.value === 'ready') return
    status.value = 'loading'
    try {
      const client = useNuxtApp().$supabase
      if (!client) throw new Error('supabase_unavailable')
      skills.value = await loadTechSkills(client)
      status.value = 'ready'
    }
    catch {
      status.value = 'error'
    }
  }

  function retry() {
    status.value = 'idle'
    return load()
  }

  return { skills, status, load, retry }
}
