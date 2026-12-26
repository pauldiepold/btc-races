import { berlinDay } from '~~/shared/utils/event/deadlines'

/**
 * Zeitpunkt für alles, was sich mit dem Kalendertag ändert („Heute“, Fristen). Er springt erst
 * weiter, wenn in Berlin ein neuer Tag beginnt.
 *
 * Nachgesehen wird jede Minute statt mit einem Timer bis Mitternacht: Der bliebe stehen,
 * solange das Gerät schläft. Kommt die App nach vorn, wird sofort nachgesehen.
 */
export function useToday() {
  const today = shallowRef(new Date())

  function check() {
    const now = new Date()
    if (berlinDay(now) !== berlinDay(today.value)) today.value = now
  }

  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    check()
    timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
  })
  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', check)
  })

  return today
}
