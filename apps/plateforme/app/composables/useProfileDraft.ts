import { ref, watch, type Ref } from 'vue'
import { clearProfileDraft, emptyDraft, profileDraftStateKey, profileDraftStorage, readDraft, writeDraft, type ProfileDraft } from '../utils/profile-draft'

/** Charge le brouillon du compte courant avant de pouvoir écrire pour ce compte. */
export function useProfileDraft(userId: Readonly<Ref<string | undefined>>, prefill: () => { displayName?: string | null }) {
  const nuxtApp = useNuxtApp()
  const draft = ref<ProfileDraft>(emptyDraft())
  let draftOwner: string | undefined
  watch(userId, (id) => {
    draftOwner = id
    if (id) {
      nuxtApp.runWithContext(() => {
        draft.value = useState(profileDraftStateKey(id), () => readDraft(profileDraftStorage(), id) ?? emptyDraft(prefill())).value
      })
    }
    else draft.value = emptyDraft()
  }, { immediate: true, flush: 'sync' })

  watch(draft, (value) => {
    if (draftOwner) writeDraft(profileDraftStorage(), draftOwner, value)
  }, { deep: true, flush: 'sync' })
  function clear(id: string) {
    if (draftOwner === id) draftOwner = undefined
    clearProfileDraft(profileDraftStorage(), id)
    nuxtApp.runWithContext(() => clearNuxtState(profileDraftStateKey(id)))
  }

  return { draft, clear }
}
