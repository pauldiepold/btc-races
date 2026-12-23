/** Öffnet die Datumsauswahl des Browsers. Am Desktop reicht ein Klick auf das Feld dafür nicht. */
export function openPicker(target: EventTarget | null) {
  try {
    (target as HTMLInputElement).showPicker()
  }
  catch {
    // Ältere Browser: Das Feld lässt sich weiter per Tastatur ausfüllen.
  }
}
