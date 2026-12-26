import { eventTypeCapabilities } from '../event/event-types/capabilities'
import type { EventCategory, EventType } from '../registration/registration'
import { emailGreeting } from './email-texts'

/** Die neuen Events, die ein Mitglied in seiner Wochenübersicht sieht: nur gewählte Event-Arten, keine selbst angelegten. */
export function overviewEventsFor<T extends { eventType: EventType, createdBy: number | null }>(
  events: readonly T[],
  { userId, eventCategories = [] }: { userId: number, eventCategories?: readonly EventCategory[] },
): T[] {
  return events.filter(({ eventType, createdBy }) =>
    createdBy !== userId && eventCategories.includes(eventTypeCapabilities[eventType].category))
}

/** „Neues Event: Sportfest“, „Neue Events: Sportfest, Bahntraining und 3 weitere“ */
export function weeklyOverviewSubject(names: readonly string[]): string {
  if (names.length <= 1) return ['Neues Event', ...names].join(': ')
  if (names.length === 2) return `Neue Events: ${names.join(' und ')}`
  const more = names.length - 2
  return `Neue Events: ${names.slice(0, 2).join(', ')} und ${more} ${more === 1 ? 'weiteres' : 'weitere'}`
}

/** Überschrift und Einleitung der E-Mail, passend zur Zahl der Events. */
export function weeklyOverviewTexts(eventCount: number, firstName: string | undefined): { title: string, intro: string } {
  const [title, news] = eventCount === 1
    ? ['Neues Event', 'dieses Event ist neu dabei.']
    : ['Neue Events', 'diese Events sind neu dabei.']
  return { title, intro: `${emailGreeting(firstName)} ${news}` }
}
