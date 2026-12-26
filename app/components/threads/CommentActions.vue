<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { commentActionMenuItems } from '~~/shared/utils/threads/comment-actions'
import type { CommentAction, CommentActionKind, CommentSelectKind } from '~~/shared/utils/threads/comment-actions'
import type { QuickReaction } from '~~/shared/utils/threads/comment-reactions'
import { anchorScrollPlan } from '~~/shared/utils/anchor-scroll'
import { sheetTimeLabel } from '~~/shared/utils/threads/comment-stream'

// Aktionen für genau EINEN geöffneten Kommentar (pro Liste höchstens einer).
// Hier als Bottom-Sheet (UDrawer); die Regeln kommen fertig als `actions`
// (buildCommentActions). Nicht `AppSheet`: Es kommt auf Touch-Geräten immer von unten, und die
// Seite scrollt nach seiner Höhe, damit der angetippte Kommentar darüber sichtbar bleibt.
// Ändern sich Fläche, Ecken oder Griff von `AppSheet`, hier nachziehen.
const props = defineProps<{
  /** Geöffneter Kommentar; `null` = geschlossen. */
  comment: CommentWithAuthor | null
  own: boolean
  actions: CommentAction[]
  /** Schnelle Emojis über den Aktionen; leer, wenn man nicht reagieren kann. */
  reactions: QuickReaction[]
  /** Alle Emojis, mit denen man schon reagiert hat. */
  ownEmojis: string[]
  /** Blase des Kommentars: Ihre Zeile bleibt hell und sichtbar. Sie bekommt den Fokus zurück. */
  anchor: HTMLElement | null
}>()

const emit = defineEmits<{
  close: []
  select: [kind: CommentSelectKind, commentId: number]
  delete: [commentId: number]
  react: [emoji: string, active: boolean, commentId: number]
}>()

// Der Kommentar wird beim Öffnen eingefroren: Polling/Refresh darf Kopfzeile
// und Aktionen während des Schließens nicht flackern lassen.
const shown = shallowRef<CommentWithAuthor | null>(null)
const shownActions = shallowRef<CommentAction[]>([])
const shownReactions = shallowRef<QuickReaction[]>([])
const shownOwnEmojis = shallowRef<string[]>([])
const shownOwn = ref(false)
const open = computed({
  get: () => props.comment !== null,
  set: (v) => {
    if (!v) emit('close')
  },
})
useSheetHistory(open)
const { confirming, skipFocusReturnAfter, reset, returnFocus } = useCommentActionFlow(() => props.anchor)
const content = useTemplateRef<HTMLElement>('content')
/** Zweiter Schritt im selben Sheet: alle Emojis. „Zurück“ schließt es ganz. */
const picking = ref(false)
const now = ref(new Date())

/** Der Kommentar bleibt hell. Gemerkt, weil die Blase beim Bearbeiten oder Löschen ersetzt wird. */
let row: HTMLElement | null = null
const spotlight = useSpotlight(() => open.value)

watch(() => props.comment?.id, (id) => {
  if (id !== undefined) {
    row = props.anchor?.closest<HTMLElement>('[data-comment-id]') ?? null
    spotlight.start(row)
    reset()
    picking.value = false
    now.value = new Date()
  }
})
watch([() => props.comment, () => props.actions, () => props.own, () => props.reactions, () => props.ownEmojis], ([c, a, o, r, e]) => {
  if (c) {
    shown.value = c
    shownActions.value = a
    shownOwn.value = o
    shownReactions.value = r
    shownOwnEmojis.value = e
  }
}, { immediate: true })

// ─── Bildschirmtastatur ───────────────────────────────────────────────────────
// Nur die Suche nach Emojis braucht sie. Das Sheet rückt darüber (wie in `AppSheet`).
const area = useAreaAboveKeyboard(open)
const contentStyle = computed(() => area.value && {
  bottom: `${area.value.bottom}px`,
  maxHeight: `calc(${area.value.height}px - 1rem - env(safe-area-inset-top))`,
})

// Safari meldet kein `focusout`, wenn das Feld verschwindet.
watch(open, (isOpen) => {
  const focused = document.activeElement
  if (!isOpen && focused instanceof HTMLInputElement && content.value?.contains(focused)) focused.blur()
})

// Beim Suchen ändern sich die Treffer, das Feld darüber soll stehen bleiben: feste Höhe.
const drawerUi = computed(() => ({
  overlay: SPOTLIGHT_OVERLAY,
  // Fläche, Ecken und Griff wie `AppSheet`.
  content: `mt-0 max-h-[91%] rounded-t-[16px] border-t border-accented bg-elevated lining-nums ring-0 ${picking.value ? 'h-[max(60%,28rem)]' : ''}`,
  handle: 'mt-2 h-1! w-9! bg-zinc-300! opacity-100! dark:bg-zinc-600!',
  header: 'sr-only',
  ...(picking.value
    ? { container: 'min-h-0 flex-1 gap-0 overflow-hidden pt-3.5', body: 'flex min-h-0 flex-col' }
    : { container: 'gap-0 pt-3.5 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]' }),
}))

async function showAllEmojis() {
  picking.value = true
  await nextTick()
  // Der angetippte Button ist weg. Nicht ins Suchfeld: Die Tastatur verdeckte sonst die Emojis.
  content.value?.focus({ preventScroll: true })
}

// `no-body-styles` setzt in Nuxt UI `disableOutsidePointerEvents: false`. Der
// Scroll-Lock sperrt den Body trotzdem per `pointer-events: none`, das Sheet erbt
// das, und jeder Tipp landet auf dem Overlay (= schließen). Daher wieder an.
const drawerContent = computed(() => ({
  style: contentStyle.value,
  disableOutsidePointerEvents: true,
  // vaul setzt beim Öffnen keinen Fokus, die Fokusfalle griffe dann nicht (wie in `AppSheet`).
  onOpenAutoFocus: (event: Event) => {
    event.preventDefault()
    ;(event.target as HTMLElement).focus({ preventScroll: true })
  },
  // Reka fokussiert sonst, was beim Öffnen aktiv war, also die Blase, auch nach „Antworten“.
  onCloseAutoFocus: (event: Event) => {
    event.preventDefault()
    returnFocus()
  },
}))

const items = computed(() => commentActionMenuItems(shownActions.value))

/** Sichtbar nur vor dem Löschen, sonst für Screenreader. */
const header = computed(() => {
  const c = shown.value
  if (!c) return ''
  const who = shownOwn.value ? 'Dein Kommentar' : (c.authorName ?? 'Unbekannt')
  const when = sheetTimeLabel(c.createdAt, now.value)
  return `${who} · ${when}`
})

function pick(kind: CommentActionKind) {
  if (kind === 'delete') {
    confirming.value = true
    return
  }
  const c = shown.value
  if (!c) return
  skipFocusReturnAfter(kind)
  emit('select', kind, c.id)
}

function react(emoji: string, active: boolean) {
  if (shown.value) emit('react', emoji, active, shown.value.id)
}

function confirmDelete() {
  const c = shown.value
  if (!c) return
  skipFocusReturnAfter('delete')
  emit('delete', c.id)
}

// ─── Kommentar nicht verdecken ────────────────────────────────────────────────
const MARGIN = 12
let spacer: HTMLElement | null = null

function removeSpacer() {
  spacer?.remove()
  spacer = null
}

function sheetHeight(): number {
  const el = content.value?.closest('[data-slot="content"]') as HTMLElement | null
  return el?.getBoundingClientRect().height ?? 0
}

function keepAnchorVisible() {
  const h = sheetHeight()
  if (!row?.isConnected || !h) return
  const rect = row.getBoundingClientRect()
  const { delta, missing } = anchorScrollPlan({
    anchorTop: rect.top,
    anchorBottom: rect.bottom,
    sheetHeight: h,
    viewportHeight: window.innerHeight,
    margin: MARGIN,
    visibleTop: stickyTop(),
    scrollY: window.scrollY,
    scrollHeight: document.documentElement.scrollHeight,
    spacerHeight: spacer?.offsetHeight ?? 0,
  })
  if (delta <= 0) return
  if (missing > 0) {
    if (!spacer) {
      spacer = document.createElement('div')
      spacer.setAttribute('aria-hidden', 'true')
      document.body.appendChild(spacer)
    }
    spacer.style.height = `${Math.ceil(missing)}px`
  }
  spotlight.scrollBy(delta)
}

function onAfterEnter() {
  keepAnchorVisible()
}

// Bestätigung und Auswahl ändern die Sheet-Höhe → erneut prüfen.
watch([confirming, picking], () => nextTick(keepAnchorVisible))

function onAfterLeave() {
  removeSpacer()
  shown.value = null
  confirming.value = false
  picking.value = false
}

onBeforeUnmount(removeSpacer)
</script>

<template>
  <UDrawer
    v-model:open="open"
    :should-scale-background="false"
    no-body-styles
    :content="drawerContent"
    :handle="true"
    :title="picking ? 'Mit Emoji reagieren' : header"
    :description="picking ? undefined : 'Aktionen für diesen Kommentar'"
    :ui="drawerUi"
    @after:enter="onAfterEnter"
    @after:leave="onAfterLeave"
  >
    <template #body>
      <div
        ref="content"
        :tabindex="picking ? -1 : undefined"
        :class="picking ? 'flex min-h-0 flex-1 flex-col outline-none' : ''"
      >
        <ThreadsCommentDeleteConfirm
          v-if="confirming"
          :subject="header"
          class="px-1"
          @cancel="confirming = false"
          @confirm="confirmDelete"
        />

        <ThreadsEmojiPicker
          v-else-if="picking"
          :own="shownOwnEmojis"
          :keyboard-open="!!area"
          class="flex-1"
          @react="react"
        />

        <template v-else>
          <ThreadsQuickReactions
            v-if="shownReactions.length"
            :reactions="shownReactions"
            class="mx-auto mb-2.5"
            @react="react"
            @more="showAllEmojis"
          />
          <ul class="flex flex-col">
            <li
              v-for="item in items"
              :key="item.kind"
            >
              <UButton
                :icon="item.icon"
                color="neutral"
                variant="ghost"
                block
                class="h-12.5 justify-start gap-3.5 px-2 text-base"
                :class="item.color === 'error' ? 'text-error' : ''"
                :ui="{ leadingIcon: ['size-5.5', item.color === 'error' ? 'text-error' : (item.iconClass ?? '')] }"
                @click="pick(item.kind)"
              >
                <span class="flex-1 text-left">{{ item.label }}</span>
                <span
                  v-if="item.hint"
                  class="text-sm font-normal text-muted"
                >
                  {{ item.hint }}
                </span>
              </UButton>
            </li>
          </ul>
        </template>
      </div>
    </template>
  </UDrawer>
</template>
