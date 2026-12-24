/**
 * Ruft `poll` regelmäßig auf (~30 s), solange die Komponente eingehängt ist. Pausiert bei
 * unsichtbarem Tab (Page-Visibility-API) und holt bei Rückkehr sofort nach. Fehler fängt `poll` selbst ab.
 */
export function usePolling(poll: () => unknown, options: { intervalMs?: number } = {}) {
  const intervalMs = options.intervalMs ?? 30_000
  let timer: ReturnType<typeof setInterval> | null = null

  function start() {
    if (timer) return
    timer = setInterval(() => {
      if (!document.hidden) poll()
    }, intervalMs)
  }

  function stop() {
    if (!timer) return
    clearInterval(timer)
    timer = null
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stop()
    }
    else {
      poll()
      start()
    }
  }

  onMounted(() => {
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onUnmounted(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })
}
