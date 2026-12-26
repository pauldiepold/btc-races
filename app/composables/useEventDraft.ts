import { eventDraftKey, eventDraftRules } from '~~/shared/utils/event/event-draft'
import type { EventFormValues, ManualEventType } from '~~/shared/utils/event/event-form'

/** Formular eines Events samt Entwurf, beim Erstellen je Art, beim Bearbeiten je Event. Siehe `useFormDraft`. */
export function useEventDraft(
  source: MaybeRefOrGetter<EventFormValues | null>,
  subject: { type: ManualEventType } | { eventId: string },
) {
  const { user } = useUserSession()
  return useFormDraft(source, {
    key: user.value ? eventDraftKey(user.value.id, subject) : null,
    rules: eventDraftRules,
  })
}
