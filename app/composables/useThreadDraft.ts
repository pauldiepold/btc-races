import { draftKey, draftLabel, isDraftOutdated, readDraft, removeDraft, restoreDraft, writeDraft } from '~~/shared/utils/thread-draft'
import { isSameThreadText, type ThreadFormValues, type ThreadText } from '~~/shared/utils/thread-form'

const textOf = ({ title, body }: ThreadText): ThreadText => ({ title, body })

/**
 * Werte des Formulars samt Entwurf auf dem Gerät. `source` ist der Ausgangszustand: beim Schreiben
 * leer, beim Bearbeiten (`threadId`) der gespeicherte Stand. `null`, solange er fehlt oder man dort
 * nicht schreiben darf. Ändert er sich, folgen die Werte, solange nichts eingegeben wurde.
 *
 * Anfragen, die den Entwurf erledigen, laufen durch `send`.
 */
export function useThreadDraft(source: MaybeRefOrGetter<ThreadFormValues | null>, threadId?: string) {
  const toast = useToast()
  const { user } = useUserSession()
  const key = user.value ? draftKey(user.value.id, threadId) : null
  const start = () => toValue(source)

  const values = reactive<ThreadFormValues>({ roomSlug: null, title: '', body: '' })
  /** Stand, von dem die Eingabe ausging. */
  const base = shallowRef<ThreadText | null>(null)
  /** Zeitpunkt in der Zeile über den Feldern, `null` ohne diese Zeile. */
  const shownAt = ref<string | null>(null)

  let filling = false
  let isStored = false
  let isSending = false
  let isSent = false

  function fill(next: ThreadFormValues) {
    filling = true
    Object.assign(values, next)
    filling = false
  }

  function forget() {
    if (key && isStored) removeDraft(localStorage, key)
    isStored = false
  }

  function beginWith(state: ThreadFormValues) {
    fill(state)
    base.value = textOf(state)
    shownAt.value = null
    forget()
  }

  // Erst nach dem Einhängen: Der Server kennt den Entwurf nicht.
  let isLookupDue = false

  function lookUpDraft() {
    const current = start()
    if (!isLookupDue || !key || !current) return
    isLookupDue = false
    const draft = readDraft(localStorage, key)
    if (!draft) return
    isStored = true
    const restored = restoreDraft(draft, current, user.value?.role)
    if (!restored) return forget()
    fill(restored)
    if (draft.base) base.value = draft.base
    shownAt.value = draft.savedAt
  }

  onMounted(() => {
    isLookupDue = true
    lookUpDraft()
  })

  watch(start, (current) => {
    if (!current || isSent) return
    if (base.value && isSameThreadText(base.value, current)) return
    if (!base.value || isSameThreadText(values, base.value) || isSameThreadText(values, current)) beginWith(current)
    // Der Beitrag hat sich unter der Eingabe geändert.
    else shownAt.value ??= new Date().toISOString()
    lookUpDraft()
  }, { immediate: true })

  // `sync`: Jeder Buchstabe liegt sofort auf dem Gerät, auch wenn die App gleich danach weg ist.
  watch(values, () => {
    const current = start()
    if (filling || isSent || !key || !current) return
    // Ein Raum allein ist noch kein Entwurf.
    if (isSameThreadText(values, current)) {
      base.value = textOf(current)
      forget()
      return
    }
    isStored = writeDraft(localStorage, key, {
      ...values,
      savedAt: new Date().toISOString(),
      base: threadId ? base.value : null,
    })
  }, { flush: 'sync' })

  // Beim Senden nicht: Das Ergebnis meldet die Seite.
  onBeforeUnmount(() => {
    if (isStored && !isSending && start()) toast.add({ title: 'Entwurf gespeichert', color: 'success' })
  })

  /** Zurück zum Ausgangszustand, beim Bearbeiten zur aktuellen Fassung. */
  function discard() {
    const current = start()
    if (current) beginWith(current)
  }

  /** Nach Erfolg ist der Entwurf weg. Ein Fehler lässt ihn liegen und kommt beim Aufrufer an. */
  async function send<T>(request: () => Promise<T>): Promise<T> {
    isSending = true
    try {
      const result = await request()
      isSent = true
      forget()
      return result
    }
    finally {
      isSending = false
    }
  }

  const notice = computed(() => {
    const current = start()
    if (!shownAt.value || !current) return null
    return {
      label: draftLabel(shownAt.value, new Date()),
      isOutdated: isDraftOutdated(base.value, current),
    }
  })

  return { values, notice, discard, send }
}
