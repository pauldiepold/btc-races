<script setup lang="ts">
/**
 * Kopfleiste für Unterseiten: Zurück, Titel, Aktionen (Slot `actions`).
 * Mobil klebt sie oben, am Desktop ist sie eine Zeile unter der Kopfnavigation.
 */
const props = defineProps<{
  title: string
  backLabel: string
  /** Ziel des Zurück-Links. Ohne Ziel entscheidet der Aufrufer über `back`. */
  backTo?: string
  /**
   * Großer Titel auf der Seite: Der Titel in der Leiste erscheint erst, wenn dieses
   * Element ganz unter ihr verschwunden ist. `null`, solange es noch lädt; ohne
   * Angabe steht der Titel immer da.
   */
  titleElement?: HTMLElement | null
}>()

defineEmits<{ back: [] }>()

const bar = useTemplateRef<HTMLElement>('bar')
const barHeight = ref(0)
const scrolledPast = ref(false)
const titleVisible = computed(() => props.titleElement === undefined || scrolledPast.value)

const backAriaLabel = computed(() =>
  props.backLabel.startsWith('Zurück') ? props.backLabel : `Zurück: ${props.backLabel}`,
)

// Höhe messen statt annehmen: Der sichere Rand ändert sich beim Drehen des Geräts.
let resizeObserver: ResizeObserver | null = null
onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    barHeight.value = bar.value?.offsetHeight ?? 0
  })
  resizeObserver.observe(bar.value!, { box: 'border-box' })
})
onBeforeUnmount(() => resizeObserver?.disconnect())

watch([() => props.titleElement, barHeight], ([element, height], _, onCleanup) => {
  if (!element || !height) {
    scrolledPast.value = false
    return
  }
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1)!
      scrolledPast.value = !entry.isIntersecting && entry.boundingClientRect.bottom <= height
    },
    { rootMargin: `-${height}px 0px 0px 0px` },
  )
  observer.observe(element)
  onCleanup(() => observer.disconnect())
})
</script>

<template>
  <header
    ref="bar"
    class="sticky top-0 z-40 h-(--app-top-bar-height) border-b bg-default pt-[env(safe-area-inset-top)] transition-colors duration-150 motion-reduce:transition-none lg:static lg:h-auto lg:border-0 lg:pt-14 lg:pb-6"
    :class="titleVisible ? 'border-default' : 'border-transparent'"
  >
    <div class="mx-auto flex h-full w-full items-center gap-1 pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(0.25rem,env(safe-area-inset-left))] lg:max-w-(--app-column-width) lg:px-1.5">
      <AppTopBarButton
        :to="backTo"
        icon="i-ph-arrow-left"
        :label="backLabel"
        :aria-label="backAriaLabel"
        @click="$emit('back')"
      />
      <!-- Der echte Titel ist die Überschrift der Seite, daher hier nicht noch einmal vorlesen. -->
      <p
        aria-hidden="true"
        class="min-w-0 flex-1 truncate font-display text-[17px] font-semibold text-highlighted transition-opacity duration-150 motion-reduce:transition-none lg:invisible"
        :class="titleVisible ? 'opacity-100' : 'opacity-0'"
      >
        {{ title }}
      </p>
      <slot name="actions" />
    </div>
  </header>
</template>
