/**
 * Maus/Trackpad als Haupteingabe (`(hover: hover) and (pointer: fine)`).
 * SSR-sicher (dort `false`) und reagiert auf Geräte-/Modus-Wechsel.
 */
export function useFinePointer() {
  const fine = ref(false)
  onMounted(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const update = () => {
      fine.value = mq.matches
    }
    update()
    mq.addEventListener('change', update)
    onBeforeUnmount(() => mq.removeEventListener('change', update))
  })
  return fine
}
