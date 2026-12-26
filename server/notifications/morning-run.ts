import { sendDailyLadvTodos } from './daily-ladv-todos'
import { sendDueReminders } from './reminders'
import type { NotifyDb } from './service'

/**
 * Der Lauf am Morgen, nach dem LADV-Sync: Erinnerungen und die täglichen LADV-Todos. Scheitert ein
 * Teil, läuft der andere trotzdem. Danach wirft der Lauf, damit der Fehler im Log des Cron-Workers steht.
 */
export async function sendMorningNotifications(db: NotifyDb, options: { now?: Date, siteUrl: string }) {
  const [reminders, ladvTodos] = await Promise.allSettled([
    sendDueReminders(db, options),
    sendDailyLadvTodos(db, options),
  ])
  if (reminders.status === 'fulfilled' && ladvTodos.status === 'fulfilled') {
    return { reminders: reminders.value, ladvTodos: ladvTodos.value }
  }
  const failures = Object.entries({ 'Erinnerungen': reminders, 'Tägliche LADV-Todos': ladvTodos })
    .flatMap(([part, result]) => result.status === 'rejected' ? [{ part, reason: result.reason }] : [])
  throw new AggregateError(failures.map(({ reason }) => reason), `Gescheitert: ${failures.map(({ part }) => part).join(', ')}`)
}
