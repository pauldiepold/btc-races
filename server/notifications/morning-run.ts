import { sendDailyLadvTodos } from './daily-ladv-todos'
import { sendDueReminders } from './reminders'
import type { NotifyDb } from './service'

/**
 * Der Lauf am Morgen, nach dem LADV-Sync: Erinnerungen und die täglichen LADV-Todos. Scheitert ein
 * Teil, läuft der andere trotzdem. Welcher Teil woran scheiterte, steht im Log der App. Danach wirft der
 * Lauf: Der Cron-Worker protokolliert nur den Status der Antwort und soll ihn nicht als gelungen melden.
 */
export async function sendMorningNotifications(db: NotifyDb, options: { now?: Date, siteUrl: string }) {
  const [reminders, ladvTodos] = await Promise.allSettled([
    sendDueReminders(db, options),
    sendDailyLadvTodos(db, options),
  ])
  if (reminders.status === 'fulfilled' && ladvTodos.status === 'fulfilled') {
    return { reminders: reminders.value, ladvTodos: ladvTodos.value }
  }
  const failedParts = Object.entries({ 'Erinnerungen': reminders, 'Tägliche LADV-Todos': ladvTodos }).flatMap(([part, result]) => {
    if (result.status === 'fulfilled') return []
    console.error(`[Morgenlauf] ${part}:`, result.reason)
    return [part]
  })
  throw new Error(`Gescheitert: ${failedParts.join(', ')}`)
}
