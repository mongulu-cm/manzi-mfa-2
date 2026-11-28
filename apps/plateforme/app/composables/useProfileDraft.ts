import { emptyDraft, readDraft, writeDraft, type ProfileDraft } from '../utils/profile-draft'

const storage = () => (import.meta.client ? globalThis.sessionStorage : undefined)

/** Brouillon du profil : en mémoire, recopié en sessionStorage, jamais envoyé avant la fin. */
export function useProfileDraft(userId: string, prefill: { displayName?: string | null }) {
  const draft = useState<ProfileDraft>(`profile-draft:${userId}`, () => readDraft(storage(), userId) ?? emptyDraft(prefill))
  watch(draft, value => writeDraft(storage(), userId, value), { deep: true })
  return draft
}
