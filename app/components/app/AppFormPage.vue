<script setup lang="ts">
/**
 * Inhalt einer Unterseite mit fester Hauptaktion: Das Formular scrollt mit der Seite, der Slot
 * `footer` klebt am unteren Rand der Spalte und rückt mit der Bildschirmtastatur hoch. Buttons
 * darin sind mobil so breit wie die Spalte, am Desktop stehen sie rechts. Was über ihnen stehen soll
 * (am Desktop links daneben), kommt in den Slot `notice`. Bei offener Tastatur fehlt es.
 *
 * Die Seite bringt die Kopfleiste (`AppTopBar`) mit und setzt `mobileNav: false` in ihren
 * Meta-Angaben. Mehrzeilige Felder mit `AppGrowingTextarea`.
 */
const footer = useTemplateRef<HTMLElement>('footer')
const footerHeight = ref(0)
let resizeObserver: ResizeObserver | null = null
onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    footerHeight.value = footer.value?.offsetHeight ?? 0
  })
  resizeObserver.observe(footer.value!, { box: 'border-box' })
})

const area = useAreaAboveKeyboard(ref(true))

// Der Fußbereich rückt über die Tastatur, und am Ende der Seite kommt gleich viel Platz dazu.
const bottomOffset = computed(() => area.value ? `${area.value.bottom}px` : undefined)

// Was der Browser oder `AppGrowingTextarea` ins Bild holt, soll nicht hinter dem Fußbereich landen.
watch([footerHeight, area], ([height, above]) => {
  document.documentElement.style.scrollPaddingBottom = `${height + (above?.bottom ?? 0)}px`
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  document.documentElement.style.scrollPaddingBottom = ''
})
</script>

<template>
  <div
    class="mx-auto flex min-h-[calc(100dvh-var(--app-top-bar-bottom))] w-full max-w-(--app-column-width) flex-col"
    :style="{ paddingBottom: bottomOffset }"
  >
    <!-- `scroll-mt`: Mit der Tastatur Angesteuertes soll nicht unter der Kopfleiste landen. -->
    <div class="flex-1 py-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:pt-8 [&_:is(button,input,a)]:scroll-mt-32">
      <slot />
    </div>
    <div
      ref="footer"
      class="sticky bottom-0 z-30 flex flex-col gap-2 border-t border-default bg-default pt-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:flex-row lg:justify-end lg:pb-4"
      :class="area ? 'pb-3' : 'pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.25rem))]'"
      :style="{ bottom: bottomOffset }"
    >
      <!-- Die Umgebung steht immer da, sonst lesen Screenreader eine neue Zeile nicht vor. -->
      <div
        class="contents"
        aria-live="polite"
      >
        <div
          v-if="$slots.notice && !area"
          class="mb-1 lg:mr-auto lg:mb-0 lg:self-center"
        >
          <slot name="notice" />
        </div>
      </div>
      <slot name="footer" />
    </div>
  </div>
</template>
