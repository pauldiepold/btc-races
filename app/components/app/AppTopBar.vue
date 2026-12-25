<script setup lang="ts">
/**
 * Kopfleiste für Unterseiten: Zurück, Titel, Aktionen (Slot `actions`).
 * Mobil klebt sie oben, am Desktop ist sie eine Zeile unter der Kopfnavigation. Ohne
 * großen Titel auf der Seite ist ihr Titel die Überschrift; dann klebt sie auch dort.
 * Ohne `backLabel` ist sie der Kopf einer Hauptseite: großer Titel, mobil mit Logo
 * davor, kein Zurück, am Desktop scrollt sie mit.
 * Mit `largeTitle` sieht eine Unterseite mobil aus wie sonst und am Desktop wie eine
 * Hauptseite: Zurück über dem großen Titel, beides scrollt mit.
 * Mit `v-model:search` hat sie mobil ein Suchfeld, das Titel und Aktionen ersetzt. Am
 * Desktop zeigt die Seite stattdessen ein eigenes.
 * Mit `section` steht über ihr schon eine Begrüßung (`AppHeroPage` mit `above`): Ihr Titel ist dann eine
 * h2, mobil kleiner und ohne Logo.
 * Ohne `title` zeigt sie nur Zurück, ohne Linie. Die Überschrift bringt dann die Seite mit
 * (`AppHeroPage`).
 */
const props = defineProps<{
  title?: string
  /** Kleine Zeile unter dem Titel, nur ohne `titleElement`. */
  subtitle?: string
  /** Macht Titel und Untertitel antippbar. Den Wechsel übernimmt der Aufrufer über `subtitle`. */
  subtitleTo?: string
  /** Beschriftung von Zurück. Hauptseiten lassen sie weg. */
  backLabel?: string
  /** Ziel des Zurück-Links. Ohne Ziel entscheidet der Aufrufer über `back`. */
  backTo?: string
  /**
   * Großer Titel auf der Seite: Der Titel in der Leiste erscheint erst, wenn dieses
   * Element ganz unter ihr verschwunden ist. `null`, solange es noch lädt; ohne
   * Angabe steht der Titel immer da und ist die Überschrift der Seite.
   */
  titleElement?: HTMLElement | null
  /** Unterseite mit großem Titel am Desktop, ohne `titleElement`. Aktionen zeigt sie nur mobil. */
  largeTitle?: boolean
  /** Hauptseite, deren Überschrift schon über der Leiste steht. */
  section?: boolean
  /** Hauptseite ohne eigene Linie darunter: Die Leiste bekommt ihre mobil, sobald die Seite gescrollt ist. */
  lineOnScroll?: boolean
  /** Beschriftung des Suchfelds */
  searchLabel?: string
  searchPlaceholder?: string
}>()

defineEmits<{ back: [], subtitle: [] }>()

defineSlots<{
  /** `openSearch` als Klick-Handler an den Button hängen, der die Suche öffnet. */
  actions?: (props: { openSearch: (event: MouseEvent) => void }) => unknown
}>()

/** Suchbegriff. `null`: Feld zu, ohne Angabe gibt es keins. */
const search = defineModel<string | null>('search')
const searchOpen = computed(() => typeof search.value === 'string')

const bar = useTemplateRef<HTMLElement>('bar')
const barHeight = ref(0)
const scrolledPast = ref(false)
const isMainPage = computed(() => props.backLabel === undefined)
const isHeading = computed(() => !isMainPage.value && props.titleElement === undefined)
const titleVisible = computed(() => (isHeading.value && props.title !== undefined) || scrolledPast.value)

const scrolled = ref(false)
if (props.lineOnScroll) {
  const update = () => {
    scrolled.value = window.scrollY > 0
  }
  onMounted(() => {
    update()
    window.addEventListener('scroll', update, { passive: true })
  })
  onBeforeUnmount(() => window.removeEventListener('scroll', update))
}

const backAriaLabel = computed(() =>
  props.backLabel?.startsWith('Zurück') ? props.backLabel : `Zurück: ${props.backLabel}`,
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

const heading = useTemplateRef<HTMLElement>('heading')
defineExpose({
  /** Die Überschrift einer Unterseite, als Ziel für den Fokus, wenn das Bedienelement auf der Seite weg ist. */
  focusTarget: () => heading.value,
})

const searchField = useTemplateRef('searchField')
let searchTrigger: HTMLElement | null = null

function openSearch(event: MouseEvent) {
  searchTrigger = event.currentTarget as HTMLElement
  search.value = ''
  // iOS öffnet die Tastatur nur, wenn das Feld noch im Tipp selbst den Fokus bekommt.
  // Deshalb steht es immer im Dokument.
  searchField.value?.inputRef?.focus({ preventScroll: true })
}

async function closeSearch() {
  search.value = null
  await nextTick()
  searchTrigger?.focus({ preventScroll: true })
}

const blurSearch = () => searchField.value?.inputRef?.blur()

// Auch wenn die Seite das Feld schließt, muss die Tastatur weg.
watch(searchOpen, open => !open && blurSearch())

// Android lässt den Fokus im Feld, wenn man nur die Tastatur schließt. Die Navigation bliebe weg.
const searchFocused = ref(false)
const areaAboveKeyboard = useAreaAboveKeyboard(searchFocused)
watch(areaAboveKeyboard, (area, before) => before && !area && blurSearch())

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
    data-sticky-bar="top"
    class="stage-bar-mobile sticky top-0 z-40 h-(--app-top-bar-height) border-b bg-default pt-[env(safe-area-inset-top)] transition-colors duration-150 motion-reduce:transition-none"
    :class="[
      titleVisible || scrolled ? 'border-default' : 'border-transparent',
      isHeading && !largeTitle
        ? 'lg:top-(--ui-header-height) lg:h-13 lg:pt-0'
        : ['lg:static lg:h-auto lg:border-0', isMainPage || largeTitle ? 'lg:pt-12 lg:pb-2.5' : 'lg:pt-14 lg:pb-6'],
    ]"
  >
    <div
      class="relative mx-auto flex h-full w-full items-center pr-[max(0.25rem,env(safe-area-inset-right))] lg:max-w-(--app-column-width)"
      :class="isMainPage
        ? 'pl-[max(1rem,env(safe-area-inset-left))] lg:gap-1.5 lg:px-4'
        : ['gap-1 pl-[max(0.25rem,env(safe-area-inset-left))] lg:px-1.5', largeTitle ? 'lg:flex-col lg:items-start lg:gap-3.5' : '']"
    >
      <UIcon
        v-if="isMainPage && !section"
        name="i-btc-logo"
        aria-hidden="true"
        class="mr-2 -ml-1 size-9 shrink-0 text-yellow-500 lg:hidden"
      />
      <component
        :is="section ? 'h2' : 'h1'"
        v-if="isMainPage"
        class="min-w-0 flex-1 truncate leading-[1.15] tracking-[-0.025em] text-default lg:text-[30px]"
        :class="section ? 'text-xl' : 'text-2xl'"
      >
        {{ title }}
      </component>
      <AppTopBarButton
        v-else
        :to="backTo"
        icon="i-ph-arrow-left"
        :label="backLabel!"
        :aria-label="backAriaLabel"
        :class="largeTitle ? 'lg:h-9' : ''"
        @click="$emit('back')"
      />
      <div
        v-if="isHeading"
        class="relative min-w-0 flex-1"
        :class="largeTitle ? 'lg:max-w-full lg:flex-none lg:px-2.5' : ''"
      >
        <h1
          v-if="title !== undefined"
          ref="heading"
          tabindex="-1"
          class="truncate text-[17px] leading-tight font-semibold text-highlighted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :class="largeTitle ? 'lg:text-[30px] lg:leading-[1.15] lg:font-bold lg:tracking-[-0.025em] lg:text-default' : ''"
        >
          {{ title }}
        </h1>
        <!-- `exact`: Mit Strg oder Cmd öffnet der Browser wie üblich einen neuen Tab. -->
        <a
          v-if="subtitle && subtitleTo"
          :href="subtitleTo"
          class="flex items-center gap-0.5 text-sm leading-tight text-muted transition-colors after:absolute after:-inset-y-1 after:inset-x-0 hover:text-default focus-visible:outline-2 focus-visible:outline-primary"
          @click.exact.prevent="$emit('subtitle')"
        >
          <span class="truncate">{{ subtitle }}</span>
          <UIcon
            name="i-ph-caret-right"
            class="size-3.5 shrink-0"
          />
        </a>
        <p
          v-else-if="subtitle"
          class="truncate text-sm leading-tight text-muted"
        >
          {{ subtitle }}
        </p>
      </div>
      <!-- Der echte Titel ist die Überschrift der Seite, daher hier nicht noch einmal vorlesen. -->
      <p
        v-else-if="!isMainPage"
        aria-hidden="true"
        class="min-w-0 flex-1 truncate font-display text-[17px] font-semibold text-highlighted transition-opacity duration-150 motion-reduce:transition-none lg:invisible"
        :class="titleVisible ? 'opacity-100' : 'opacity-0'"
      >
        {{ title }}
      </p>
      <div
        class="flex shrink-0 items-center"
        :class="[isMainPage ? 'lg:gap-1.5' : 'gap-1', largeTitle ? 'lg:hidden' : '', searchOpen ? 'max-lg:invisible' : '']"
      >
        <slot
          name="actions"
          :open-search="openSearch"
        />
      </div>

      <!-- Liegt über Titel und Aktionen. Der Titel bleibt darunter die Überschrift der Seite. -->
      <div
        v-if="search !== undefined"
        role="search"
        :aria-hidden="!searchOpen"
        class="absolute inset-0 flex items-center bg-default pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:hidden"
        :class="searchOpen ? '' : 'pointer-events-none opacity-0'"
      >
        <!-- Ab 16 px Schrift zoomt iOS beim Fokus nicht hinein. -->
        <UInput
          ref="searchField"
          :model-value="search ?? ''"
          type="search"
          enterkeyhint="search"
          icon="i-ph-magnifying-glass"
          :aria-label="searchLabel"
          :placeholder="searchPlaceholder"
          :tabindex="searchOpen ? undefined : -1"
          class="min-w-0 flex-1"
          :ui="{ base: 'h-11 bg-muted pr-3 pl-[42px] text-base [&::-webkit-search-cancel-button]:hidden', leadingIcon: 'text-muted' }"
          @update:model-value="search = $event ?? ''"
          @focus="searchFocused = true"
          @blur="searchFocused = false"
          @keydown.enter="blurSearch"
        />
        <AppTopBarButton
          icon="i-ph-x"
          label="Suche schließen"
          :tabindex="searchOpen ? undefined : -1"
          @click="closeSearch"
        />
      </div>
    </div>
  </header>
</template>
