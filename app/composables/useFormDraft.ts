import { createPendingSends, draftLabel, removeDraft, writeDraft, type DraftRules, type DraftState } from '~~/shared/utils/form-draft'

/** Über Seitenwechsel hinweg. Nur im Browser benutzt, der Server sendet nichts und fragt nicht danach. */
const pendingSends = createPendingSends()

interface SendOptions<T> {
  request: () => Promise<T>
  /** Führt nach Erfolg weiter. */
  leave: (result: T) => Promise<unknown>
  /** Toast statt `leave`: Wer die Seite während des Sendens verlassen hat, bleibt, wo er ist. */
  sentTitle: string
  failedTitle: string
}

/**
 * Werte eines Formulars samt Entwurf auf dem Gerät. `source` ist der Ausgangszustand: beim Erstellen
 * leer, beim Bearbeiten der gespeicherte Stand. `null`, solange er fehlt oder man dort nicht
 * schreiben darf. Ändert er sich, folgen ihm die Werte nach `rules.follow`.
 *
 * `key` ist die Ablage, ohne Mitglied `null`. Die Regeln je Formular stehen in `rules`
 * (`thread-draft.ts`, `event-draft.ts`), hier hängen sie an Browser und Seite.
 */
export function useFormDraft<Values extends object, Base, Draft extends { savedAt: string }>(
  source: MaybeRefOrGetter<Values | null>,
  { key, rules }: { key: string | null, rules: DraftRules<Values, Base, Draft> },
) {
  const toast = useToast()
  const start = () => toValue(source)

  const values = reactive(rules.empty()) as Values
  const base = shallowRef<Base | null>(null)
  const shownAt = ref<string | null>(null)
  /** Auch, wenn die Sendung von einem früheren Besuch der Seite stammt. */
  const isSending = ref(false)

  let filling = false
  let isStored = false
  let isSent = false
  let left = false

  const form = (): DraftState<Values, Base> => ({ values: { ...values }, base: base.value, shownAt: shownAt.value })

  function show(next: DraftState<Values, Base>, saved: Values) {
    filling = true
    Object.assign(values, next.values)
    filling = false
    base.value = next.base
    shownAt.value = next.shownAt
    if (rules.isSame(values, saved)) forget()
  }

  function forget() {
    if (key && isStored) removeDraft(localStorage, key)
    isStored = false
  }

  // Erst nach dem Einhängen: Der Server kennt den Entwurf nicht.
  let isLookupDue = false

  function lookUpDraft() {
    const current = start()
    if (!isLookupDue || !key || !current) return
    isLookupDue = false
    const draft = rules.read(localStorage, key)
    if (!draft) return
    isStored = true
    show(rules.resume(form(), draft, current), current)
  }

  /** Die Eingabe ist noch von einem früheren Besuch unterwegs. Bis das Ergebnis da ist, bleibt das Formular gesperrt. */
  async function awaitPendingSend() {
    const outcome = key && pendingSends.outcome(key)
    if (!outcome) return
    isSending.value = true
    const sent = await outcome
    isSending.value = false
    if (sent) discard()
  }

  onMounted(() => {
    isLookupDue = true
    lookUpDraft()
    awaitPendingSend()
  })

  watch(start, (current) => {
    if (!current || isSent) return
    show(rules.follow(form(), current, new Date()), current)
    lookUpDraft()
  }, { immediate: true })

  // `sync`: Jeder Buchstabe liegt sofort auf dem Gerät, auch wenn die App gleich danach weg ist.
  watch(values, () => {
    const current = start()
    if (filling || isSent || !key || !current) return
    const { form: next, draft } = rules.record(form(), current, new Date())
    base.value = next.base
    if (draft) isStored = writeDraft(localStorage, key, draft)
    else forget()
  }, { flush: 'sync' })

  // Beim Senden nicht: Dann meldet `send` das Ergebnis.
  onBeforeUnmount(() => {
    left = true
    if (isStored && !isSending.value && start()) toast.add({ title: 'Entwurf gespeichert', color: 'success' })
  })

  /** Zurück zum Ausgangszustand, beim Bearbeiten zur aktuellen Fassung. */
  function discard() {
    const current = start()
    if (current) show(rules.fresh(current), current)
  }

  /** Nach Erfolg ist der Entwurf weg. Ein Fehler lässt ihn liegen, meldet sich als Toast und liefert `false`. */
  async function send<T>({ request, leave, sentTitle, failedTitle }: SendOptions<T>): Promise<boolean> {
    isSending.value = true
    let result: T
    try {
      result = await (key ? pendingSends.run(key, request) : request())
    }
    catch (err: unknown) {
      toast.add({
        title: failedTitle,
        description: fetchErrorMessage(err, 'Prüfe deine Verbindung und versuche es noch einmal.'),
        color: 'error',
      })
      return false
    }
    finally {
      isSending.value = false
    }
    isSent = true
    forget()
    if (left) toast.add({ title: sentTitle, color: 'success' })
    else await leave(result)
    return true
  }

  const notice = computed(() => {
    const current = start()
    if (!shownAt.value || !current) return null
    return {
      label: draftLabel(shownAt.value, new Date()),
      isOutdated: rules.isOutdated?.(base.value, current) ?? false,
    }
  })

  return { values, notice, isSending, discard, send }
}
