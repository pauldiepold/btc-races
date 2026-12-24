<script setup lang="ts">
import { UDrawer, UModal } from '#components'

/**
 * Sheet für alles, was sich über die Seite legt: unter `lg` ein Drawer von unten,
 * sonst ein zentrierter Dialog. „Zurück“ schließt zuerst das oberste Sheet.
 * Inhalt im Standard-Slot (scrollt), feste Buttons im Slot `footer`. Der erfährt über
 * `keyboardOpen`, ob die Bildschirmtastatur offen ist, und kann dann Platz machen.
 *
 * `open` muss dem Schließen folgen: Ein Sheet kann es nicht ablehnen.
 */
const props = defineProps<{
  title: string
  description?: string
  /**
   * Wohin der Fokus beim Schließen geht. Nur nötig, wenn das Sheet aus einem anderen
   * heraus geöffnet wurde: Sein Auslöser ist dann nicht mehr da.
   */
  returnFocus?: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

useSheetHistory(open)

// Die Form steht beim Öffnen fest. Ein Wechsel mittendrin (Tablet gedreht) würde den
// Inhalt neu aufbauen und Eingaben verwerfen.
const isDialog = ref(false)
watch(open, (isOpen) => {
  if (isOpen && import.meta.client) isDialog.value = window.matchMedia('(min-width: 64rem)').matches
}, { immediate: true })

// ─── Scrollen und Wischen ─────────────────────────────────────────────────────
// Scrollt der Inhalt, gehört jede Geste darauf dem Scrollen; geschlossen wird dann
// an Griff und Titel. Passt er ganz hinein, lässt sich das Sheet überall wegwischen.
const scroller = useTemplateRef<HTMLElement>('scroller')
const inner = useTemplateRef<HTMLElement>('inner')
const scrollable = ref(false)

watch([scroller, inner], ([box, content], _, onCleanup) => {
  if (!box || !content) return
  const observer = new ResizeObserver(() => {
    scrollable.value = box.scrollHeight > box.clientHeight + 1
  })
  observer.observe(box)
  observer.observe(content)
  onCleanup(() => observer.disconnect())
})

/** Für Aufrufer, die den Inhalt austauschen: Der nächste Schritt soll oben beginnen. */
defineExpose({ scrollToTop: () => scroller.value?.scrollTo({ top: 0 }) })

// ─── Bildschirmtastatur ───────────────────────────────────────────────────────
const area = useAreaAboveKeyboard(open)

const contentStyle = computed(() => {
  if (!area.value) return undefined
  const { top, height, bottom } = area.value
  return isDialog.value
    ? { top: `${top + height / 2}px`, maxHeight: `calc(${height}px - 2rem)` }
    : { bottom: `${bottom}px`, maxHeight: `calc(${height}px - 1rem - env(safe-area-inset-top))` }
})

function focusedInside() {
  const focused = document.activeElement
  return focused instanceof HTMLElement && scroller.value?.contains(focused) ? focused : null
}

// Das kleinere Sheet kann das Feld verdecken, in dem gerade getippt wird.
watch(() => area.value?.height, () => focusedInside()?.scrollIntoView({ block: 'nearest' }), { flush: 'post' })

// Tastatur gleich beim Schließen einklappen. Safari meldet sonst kein `focusout`,
// wenn das Feld verschwindet, und die Navigation bliebe ausgeblendet.
watch(open, (isOpen) => {
  if (!isOpen) focusedInside()?.blur()
})

// ─── Gemeinsames für beide Formen ─────────────────────────────────────────────
const contentProps = computed(() => ({
  style: contentStyle.value,
  // `noBodyStyles` (unten) schaltet das in Nuxt UI ab. Der Body ist trotzdem gesperrt,
  // das Sheet erbt das, und jeder Tipp landet auf dem Hintergrund (= schließen).
  disableOutsidePointerEvents: true,
  // Fokus auf das Sheet selbst: vaul setzt sonst gar keinen (die Fokusfalle griffe
  // nicht), reka den Schließen-Button. `autofocus` im Inhalt hat Vorrang.
  onOpenAutoFocus: (event: Event) => {
    event.preventDefault()
    ;(event.target as HTMLElement).focus({ preventScroll: true })
  },
  onCloseAutoFocus: (event: Event) => {
    const target = props.returnFocus?.()
    if (!target) return
    event.preventDefault()
    target.focus({ preventScroll: true })
  },
}))

const sharedUi = {
  overlay: 'bg-black/62 motion-reduce:animate-none!',
  // `contents`: Titel, Beschreibung und Schließen-Button liegen in einem gemeinsamen Raster.
  header: 'grid min-h-0 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-0 p-0 pt-1 pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(0.25rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))]',
  wrapper: 'contents',
  title: 'min-w-0 py-1.5 font-display text-xl leading-snug font-semibold tracking-tight text-highlighted',
  description: 'col-span-2 row-start-2 mt-1 pr-3 text-base text-default wrap-anywhere',
  body: 'flex min-h-0 flex-auto flex-col overflow-hidden p-0 sm:p-0',
  footer: 'block shrink-0 p-0 sm:px-0',
  close: 'static col-start-2 row-start-1 size-11 justify-center p-0 text-default',
}

// Griff, Ecken und Höhe laut Design-Spec. Wo vaul oder Nuxt UI Vorrang hätten, mit `!`.
const drawerUi = {
  ...sharedUi,
  content: 'mt-0 max-h-[91%] rounded-t-[16px] border-t border-accented bg-elevated lining-nums ring-0 motion-reduce:animate-none! motion-reduce:transition-none!',
  handle: 'mt-2 h-1! w-9! bg-zinc-300! opacity-100! dark:bg-zinc-600!',
  // Den sicheren Rand unten halten Fußbereich oder Inhalt ein, nicht der Container.
  container: 'min-h-0 gap-0 overflow-hidden p-0',
  actions: 'col-start-2 row-start-1',
}
const dialogUi = {
  ...sharedUi,
  content: 'divide-y-0 bg-elevated lining-nums motion-reduce:animate-none!',
}

const variantProps = computed(() => isDialog.value
  ? { ui: dialogUi }
  // `noBodyStyles`: Sonst fixiert vaul in Safari den Body, und die gemerkte
  // Scroll-Position der Seite wäre beim Navigieren aus dem Sheet verloren.
  : { ui: drawerUi, noBodyStyles: true, shouldScaleBackground: false },
)

// Bei offener Tastatur liegt der Home-Balken darunter.
const bottomPadding = computed(() =>
  isDialog.value || area.value ? 'pb-4' : 'pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.25rem))]',
)
</script>

<template>
  <component
    :is="isDialog ? UModal : UDrawer"
    v-model:open="open"
    :title="title"
    :description="description"
    :content="contentProps"
    close-icon="i-ph-x"
    :close="{ ui: { leadingIcon: 'size-[22px]' } }"
    v-bind="variantProps"
  >
    <template
      v-if="$slots.default"
      #body
    >
      <div
        ref="scroller"
        class="min-h-0 flex-auto overflow-y-auto overscroll-contain"
        :class="scrollable ? '' : 'touch-none'"
        :data-vaul-no-drag="scrollable || undefined"
      >
        <div
          ref="inner"
          class="pt-1 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]"
          :class="$slots.footer ? 'pb-2' : bottomPadding"
        >
          <slot />
        </div>
      </div>
    </template>
    <template
      v-if="$slots.footer"
      #footer
    >
      <div
        class="flex flex-col gap-2 border-t pt-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]"
        :class="[bottomPadding, scrollable ? 'border-default' : 'border-transparent']"
      >
        <slot
          name="footer"
          :keyboard-open="!!area"
        />
      </div>
    </template>
  </component>
</template>
