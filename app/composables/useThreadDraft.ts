import {
  draftKey,
  followSaved,
  freshForm,
  isDraftOutdated,
  readDraft,
  recordInput,
  resumeDraft,
} from '~~/shared/utils/thread-draft'
import { isSameThreadText, type ThreadFormValues } from '~~/shared/utils/thread-form'

/** Formular eines Beitrags samt Entwurf, beim Bearbeiten mit `threadId`. Siehe `useFormDraft`. */
export function useThreadDraft(source: MaybeRefOrGetter<ThreadFormValues | null>, threadId?: string) {
  const { user } = useUserSession()
  return useFormDraft(source, {
    key: user.value ? draftKey(user.value.id, threadId) : null,
    rules: {
      empty: (): ThreadFormValues => ({ roomSlug: null, title: '', body: '' }),
      isSame: isSameThreadText,
      fresh: freshForm,
      follow: followSaved,
      read: readDraft,
      resume: (form, draft, saved) => resumeDraft(form, draft, saved, user.value?.role),
      record: (form, saved, now) => recordInput(form, saved, { isNew: !threadId, now }),
      isOutdated: isDraftOutdated,
    },
  })
}
