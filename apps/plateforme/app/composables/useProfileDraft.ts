import { emptyDraft, profileDraftStateKey, profileDraftStorage, readDraft, writeDraft, type ProfileDraft } from '../utils/profile-draft'

/** Brouillon du profil : en mémoire, recopié en sessionStorage, jamais envoyé avant la fin. */
export function useProfileDraft(userId: string, prefill: { displayName?: string | null }) {
  const draft = useState<ProfileDraft>(profileDraftStateKey(userId), () => readDraft(profileDraftStorage(), userId) ?? emptyDraft(prefill))
  watch(draft, (value) => {
    if (value) writeDraft(profileDraftStorage(), userId, value)
  }, { deep: true })
  return draft
}
