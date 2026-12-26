export const CANCEL_REASON_MAX_LENGTH = 500

/** Name der Aktion im Verwalten-Menü, zugleich Titel des Sheets. */
export function cancelReasonAction(reason: string | null): string {
  return reason ? 'Absage-Grund bearbeiten' : 'Absage-Grund ergänzen'
}
