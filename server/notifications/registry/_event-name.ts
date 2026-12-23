/** Event-Name für Pushes, beim mehrtägigen mit Zeitraum: „Trainingslager (1.–5. Mai 2026)“. */
export function eventNameWithPeriod({ eventName, eventPeriod }: { eventName: string, eventPeriod?: string }): string {
  return eventPeriod ? `${eventName} (${eventPeriod})` : eventName
}
