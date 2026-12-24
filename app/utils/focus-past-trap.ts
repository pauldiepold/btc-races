/**
 * Setzt den Fokus aus einem offenen Sheet oder Menü heraus, noch im selben Tipp. Nur dann öffnet
 * iOS die Tastatur. Die Fokusfalle (Reka `FocusScope`) lauscht am `document` und holte ihn sonst
 * sofort zurück. Der Aufrufer schließt das Overlay gleich danach, ohne Fokus-Rückgabe.
 */
export function focusPastTrap(el: HTMLElement) {
  const block = (event: Event) => event.stopImmediatePropagation()
  window.addEventListener('focusin', block, true)
  window.addEventListener('focusout', block, true)
  // Das Eingabefeld klebt am unteren Rand und ist immer zu sehen.
  el.focus({ preventScroll: true })
  window.removeEventListener('focusin', block, true)
  window.removeEventListener('focusout', block, true)
}
