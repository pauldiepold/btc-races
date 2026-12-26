<script setup lang="ts">
import { OWN_EMOJI_CLASS } from '~~/shared/utils/threads/comment-reactions'
import { searchEmojis, type CatalogEmoji } from '~~/shared/utils/threads/emoji-catalog'
import { emojiGridTarget } from '~~/shared/utils/threads/emoji-grid'
import { addRecentEmoji, readRecentEmojis } from '~~/shared/utils/threads/recent-emojis'

// Alle Emojis mit Suche, zuletzt benutzten und Gruppen. Füllt die Höhe, die der Aufrufer vorgibt:
// das Sheet am Handy (`ThreadsCommentActions`), am Desktop das Popover (`ThreadsCommentActionsMenu`).
const props = defineProps<{
  /** Emojis, mit denen man schon reagiert hat. Ein Tipp nimmt sie zurück. */
  own: string[]
  /** Der knappe Platz über der Bildschirmtastatur gehört dann den Emojis. */
  keyboardOpen?: boolean
}>()

const emit = defineEmits<{ react: [emoji: string, active: boolean] }>()

const { catalog, failed, load } = useEmojiCatalog()
const { user } = useUserSession()

/** Spalten und Höhen in Pixeln, passend zu den Klassen unten. */
const COLUMNS = 8
const ROW_HEIGHT = 43
const TITLE_HEIGHT = 40

const RECENT = 'recent'
const ICONS: Record<string, string> = {
  [RECENT]: 'i-ph-clock',
  smileys: 'i-ph-smiley',
  people: 'i-ph-hand-waving',
  nature: 'i-ph-paw-print',
  food: 'i-ph-fork-knife',
  activities: 'i-ph-person-simple-run',
  travel: 'i-ph-car',
  objects: 'i-ph-lightbulb',
  symbols: 'i-ph-heart-straight',
  flags: 'i-ph-flag',
}

// Die Reihe bleibt, wie sie beim Öffnen war.
const recent = user.value ? readRecentEmojis(localStorage, user.value.id) : []

const groups = computed(() => {
  if (!catalog.value) return []
  const all = new Map(catalog.value.flatMap(group => group.emojis.map(e => [e.emoji, e])))
  const known = recent.flatMap(emoji => all.get(emoji) ?? [])
  return known.length ? [{ id: RECENT, label: 'Zuletzt benutzt', emojis: known }, ...catalog.value] : catalog.value
})

const search = ref('')
const searchField = useTemplateRef('searchField')

function clearSearch() {
  search.value = ''
  searchField.value?.inputRef?.focus()
}

const isSearching = computed(() => search.value.trim() !== '')
const results = computed(() => catalog.value && isSearching.value ? searchEmojis(catalog.value, search.value) : [])

interface Section {
  id: string
  /** Fehlt bei Treffern der Suche. */
  label?: string
  emojis: CatalogEmoji[]
  /** Platz des ersten Emojis, über alle Abschnitte gezählt. */
  start: number
}

const sections = computed<Section[]>(() => {
  if (isSearching.value) return results.value.length ? [{ id: 'results', emojis: results.value, start: 0 }] : []
  let start = 0
  return groups.value.map((group) => {
    const section = { ...group, start }
    start += group.emojis.length
    return section
  })
})

const status = computed(() => {
  if (!isSearching.value || !catalog.value) return ''
  const count = results.value.length
  return count ? (count === 1 ? '1 Emoji gefunden' : `${count} Emojis gefunden`) : 'Kein Emoji gefunden'
})

// ─── Gruppen anspringen ───────────────────────────────────────────────────────
const scroller = useTemplateRef<HTMLElement>('scroller')
const activeGroup = ref<string>()

const sectionElements = () => [...scroller.value?.querySelectorAll<HTMLElement>('section') ?? []]

function updateActiveGroup() {
  const box = scroller.value
  if (!box) return
  const reached = sectionElements().filter(element => element.offsetTop <= box.scrollTop + TITLE_HEIGHT)
  activeGroup.value = reached.at(-1)?.dataset.group
}

function jumpTo(section: Section) {
  const target = sectionElements().find(element => element.dataset.group === section.id)
  if (!scroller.value || !target) return
  scroller.value.scrollTop = target.offsetTop
  current.value = section.start
}

// ─── Tastatur ─────────────────────────────────────────────────────────────────
/** Nur ein Emoji ist mit Tab erreichbar, zu den anderen führen die Pfeiltasten. */
const current = ref(0)

function focusEmoji(index: number) {
  current.value = index
  scroller.value?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus()
}

function onGridKeydown(event: KeyboardEvent) {
  const index = indexOf(event)
  if (index === null || event.altKey || event.ctrlKey || event.metaKey) return
  const target = emojiGridTarget(sections.value.map(section => section.emojis.length), COLUMNS, index, event.key)
  if (target === null) return
  event.preventDefault()
  focusEmoji(target)
}

/** Vom Suchfeld zum ersten Treffer. Am Handy geht dabei die Tastatur zu. */
function onSearchKeydown(event: KeyboardEvent) {
  if (event.isComposing || (event.key !== 'Enter' && event.key !== 'ArrowDown')) return
  event.preventDefault()
  if (sections.value.length) focusEmoji(0)
  else if (event.key === 'Enter') (event.target as HTMLElement).blur()
}

watch([isSearching, results, catalog], async () => {
  current.value = 0
  await nextTick()
  if (scroller.value) scroller.value.scrollTop = 0
  updateActiveGroup()
})

// ─── Auswählen ────────────────────────────────────────────────────────────────
/** Ein Handler für alle: Es sind fast zweitausend Emojis. */
function indexOf(event: Event): number | null {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-index]') : null
  return button ? Number(button.dataset.index) : null
}

function onClick(event: MouseEvent) {
  const index = indexOf(event)
  if (index === null) return
  const { emoji } = sections.value.flatMap(section => section.emojis)[index]!
  const active = !props.own.includes(emoji)
  if (active && user.value) addRecentEmoji(localStorage, user.value.id, emoji)
  emit('react', emoji, active)
}
</script>

<template>
  <div class="flex min-h-0 flex-col">
    <!-- Ab 16 px Schrift zoomt iOS beim Fokus nicht hinein. -->
    <UInput
      ref="searchField"
      v-model="search"
      type="search"
      enterkeyhint="search"
      autocomplete="off"
      icon="i-ph-magnifying-glass"
      aria-label="Emoji suchen"
      placeholder="Emoji suchen"
      class="w-full shrink-0"
      :ui="{ base: 'h-11 bg-accented pr-3 pl-10.5 text-base md:text-base [&::-webkit-search-cancel-button]:hidden', leadingIcon: 'text-muted', trailing: 'pe-0' }"
      @keydown="onSearchKeydown"
    >
      <template
        v-if="search"
        #trailing
      >
        <UButton
          icon="i-ph-x"
          aria-label="Suche leeren"
          color="neutral"
          variant="link"
          class="size-11 justify-center"
          @click="clearSearch"
        />
      </template>
    </UInput>
    <p
      role="status"
      class="sr-only"
    >
      {{ status }}
    </p>

    <!-- `data-vaul-no-drag`: Wischen scrollt hier, das Sheet schließt man am Griff. -->
    <div
      ref="scroller"
      data-vaul-no-drag
      class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
      @scroll.passive="updateActiveGroup"
      @click="onClick"
      @keydown="onGridKeydown"
    >
      <AppEmptyState
        v-if="failed"
        role="alert"
        icon="i-ph-wifi-slash"
        title="Emojis konnten nicht geladen werden"
        class="py-6!"
      >
        <UButton
          label="Erneut versuchen"
          color="neutral"
          variant="outline"
          @click="load"
        />
      </AppEmptyState>

      <div
        v-else-if="!catalog"
        aria-busy="true"
        class="grid grid-cols-8 pt-10"
      >
        <span
          v-for="n in COLUMNS * 6"
          :key="n"
          class="flex h-10.75 items-center justify-center"
        >
          <USkeleton class="size-7 rounded-full" />
        </span>
      </div>

      <AppEmptyState
        v-else-if="!sections.length"
        accent
        icon="i-ph-smiley-sad"
        title="Kein Emoji gefunden"
        description="Versuch es mit einem anderen Wort."
        class="py-6!"
      />

      <!-- `content-visibility`: Der Browser zeichnet nur die sichtbaren Gruppen. Die Höhe steht fest, damit nichts springt. -->
      <template v-else>
        <section
          v-for="section in sections"
          :key="section.id"
          :data-group="section.id"
          :aria-label="section.label ?? 'Treffer'"
          :style="{
            contentVisibility: 'auto',
            containIntrinsicHeight: `${(section.label ? TITLE_HEIGHT : 8) + Math.ceil(section.emojis.length / COLUMNS) * ROW_HEIGHT}px`,
          }"
          :class="section.label ? '' : 'pt-2'"
        >
          <h3
            v-if="section.label"
            class="h-10 pt-4 text-sm leading-5 tracking-normal text-muted"
          >
            {{ section.label }}
          </h3>
          <div class="grid grid-cols-8">
            <button
              v-for="(item, i) in section.emojis"
              :key="item.emoji"
              type="button"
              :data-index="section.start + i"
              :tabindex="section.start + i === current ? 0 : -1"
              :aria-label="item.label"
              :aria-pressed="own.includes(item.emoji) || undefined"
              class="flex h-10.75 items-center justify-center rounded-md font-emoji text-[28px] leading-none hover:bg-accented focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              :class="own.includes(item.emoji) ? OWN_EMOJI_CLASS : ''"
            >
              {{ item.emoji }}
            </button>
          </div>
        </section>
      </template>
    </div>

    <nav
      v-if="!failed && !isSearching && !keyboardOpen"
      aria-label="Gruppen"
      class="flex h-12 shrink-0 border-t border-accented"
    >
      <button
        v-for="section in sections"
        :key="section.id"
        type="button"
        :aria-label="section.label"
        :aria-current="section.id === activeGroup || undefined"
        class="flex min-w-0 flex-1 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        :class="section.id === activeGroup ? 'text-primary' : 'text-muted'"
        @click="jumpTo(section)"
      >
        <UIcon
          :name="ICONS[section.id]!"
          class="size-5.5"
        />
      </button>
    </nav>
  </div>
</template>
