/**
 * Speichert eine Antwort, die sofort angezeigt wird. Anfragen laufen nacheinander;
 * tippt man schneller, als gespeichert wird, zählt am Ende der letzte Tipp.
 */
export function createAnswerSaver<T>({ stored, save, reload, show, onError }: {
  /** Antwort laut den geladenen Daten */
  stored: () => T | null
  save: (answer: T) => Promise<unknown>
  /** Lädt die Daten neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
  /** Diese Antwort statt der geladenen anzeigen, `null`: wieder die geladene. */
  show: (answer: T | null) => void
  onError: (error: unknown) => void
}) {
  let shown: T | null = null
  let running = false

  function display(answer: T | null) {
    shown = answer
    show(answer)
  }

  const current = () => shown ?? stored()

  async function run(confirmed: T | null) {
    // Nach einem Fehler ist offen, ob die Antwort trotzdem ankam.
    let uncertain = false

    for (;;) {
      const answer = shown
      let failure: { error: unknown } | null = null

      if (uncertain || answer !== confirmed) {
        try {
          await save(answer!)
          confirmed = answer
          uncertain = false
        }
        catch (error) {
          failure = { error }
          uncertain = true
        }
        if (shown !== answer) continue
      }

      const reloaded = await reload()
      if (reloaded) {
        confirmed = stored()
        uncertain = false
      }
      if (shown !== answer) continue

      if (failure && confirmed !== answer) onError(failure.error)
      display(reloaded ? null : confirmed)
      return
    }
  }

  return {
    async choose(answer: T) {
      const previous = current()
      if (answer === previous) return
      display(answer)
      if (running) return
      running = true
      try {
        await run(previous)
      }
      finally {
        running = false
      }
    },

    /** Die Seite hat neue Daten: Sie gelten wieder, sofern gerade nichts gespeichert wird. */
    release() {
      if (!running) display(null)
    },
  }
}
