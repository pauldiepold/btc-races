import { areaAboveKeyboard, type VisibleArea } from '~~/shared/utils/visible-area'

/** Sichtbare Fläche über der Bildschirmtastatur; `null` ohne Tastatur. Misst nur, solange `active` gilt. */
export function useAreaAboveKeyboard(active: Ref<boolean>) {
  const area = shallowRef<VisibleArea | null>(null)

  watch(active, (isActive, _, onCleanup) => {
    const viewport = import.meta.client ? window.visualViewport : null
    if (!isActive || !viewport) return
    const update = () => {
      area.value = areaAboveKeyboard({
        layoutHeight: window.innerHeight,
        height: viewport.height,
        offsetTop: viewport.offsetTop,
        scale: viewport.scale,
      })
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    onCleanup(() => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      area.value = null
    })
  }, { immediate: true })

  return area
}
