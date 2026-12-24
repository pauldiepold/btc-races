<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { commentActionMenuItems } from '~~/shared/utils/comment-actions'
import type { CommentAction, CommentActionKind, CommentSelectKind } from '~~/shared/utils/comment-actions'
import type { QuickReaction } from '~~/shared/utils/comment-reactions'
import { anchorScrollPlan } from '~~/shared/utils/anchor-scroll'
import { sheetTimeLabel } from '~~/shared/utils/comment-stream'

// Aktionen für genau EINEN geöffneten Kommentar (pro Liste höchstens einer).
// Hier als Bottom-Sheet (UDrawer); die Regeln kommen fertig als `actions`
// (buildCommentActions).
const props = defineProps<{
  /** Geöffneter Kommentar; `null` = geschlossen. */
  comment: CommentWithAuthor | null
  own: boolean
  actions: CommentAction[]
  /** Schnelle Emojis über den Aktionen; leer, wenn man nicht reagieren kann. */
  reactions: QuickReaction[]
  /** Blase des Kommentars: wird sichtbar gehalten und bekommt den Fokus zurück. */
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
const shownOwn = ref(false)
const open = computed({
  get: () => props.comment !== null,
  set: (v) => {
    if (!v) emit('close')
  },
})
useSheetHistory(open)
const { confirming, skipNextFocusReturn, reset, returnFocus } = useCommentActionFlow(() => props.anchor)
const content = useTemplateRef<HTMLElement>('content')
const now = ref(new Date())

watch(() => props.comment?.id, (id) => {
  if (id !== undefined) {
    reset()
    now.value = new Date()
  }
})
watch([() => props.comment, () => props.actions, () => props.own, () => props.reactions], ([c, a, o, r]) => {
  if (c) {
    shown.value = c
    shownActions.value = a
    shownOwn.value = o
    shownReactions.value = r
  }
}, { immediate: true })

// `no-body-styles` setzt in Nuxt UI `disableOutsidePointerEvents: false`. Der
// Scroll-Lock sperrt den Body trotzdem per `pointer-events: none`, das Sheet erbt
// das, und jeder Tipp landet auf dem Overlay (= schließen). Daher wieder an.
const drawerContent = {
  disableOutsidePointerEvents: true,
  // vaul setzt beim Öffnen keinen Fokus, die Fokusfalle griffe dann nicht (wie in `AppSheet`).
  onOpenAutoFocus: (event: Event) => {
    event.preventDefault()
    ;(event.target as HTMLElement).focus({ preventScroll: true })
  },
}

const items = computed(() => commentActionMenuItems(shownActions.value))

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
  if (kind === 'edit') skipNextFocusReturn()
  emit('select', kind, c.id)
}

function react(emoji: string, active: boolean) {
  if (shown.value) emit('react', emoji, active, shown.value.id)
}

function confirmDelete() {
  const c = shown.value
  if (!c) return
  skipNextFocusReturn()
  emit('delete', c.id)
}

// ─── Blase nicht verdecken ────────────────────────────────────────────────────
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
  const anchor = props.anchor
  const h = sheetHeight()
  if (!anchor || !h) return
  const rect = anchor.getBoundingClientRect()
  const { delta, missing } = anchorScrollPlan({
    anchorTop: rect.top,
    anchorBottom: rect.bottom,
    sheetHeight: h,
    viewportHeight: window.innerHeight,
    margin: MARGIN,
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
  window.scrollBy({ top: delta, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
}

function onAfterEnter() {
  keepAnchorVisible()
}

// Bestätigungsschritt ändert die Sheet-Höhe → erneut prüfen.
watch(confirming, () => nextTick(keepAnchorVisible))

function onAfterLeave() {
  removeSpacer()
  shown.value = null
  confirming.value = false
  returnFocus()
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
    :title="header"
    description="Aktionen für diesen Kommentar"
    @after:enter="onAfterEnter"
    @after:leave="onAfterLeave"
  >
    <template #body>
      <div ref="content">
        <ThreadsCommentDeleteConfirm
          v-if="confirming"
          @cancel="confirming = false"
          @confirm="confirmDelete"
        />

        <template v-else>
          <ThreadsQuickReactions
            v-if="shownReactions.length"
            :reactions="shownReactions"
            class="mb-2.5"
            @react="react"
          />
          <ul class="flex flex-col pb-2">
            <li
              v-for="item in items"
              :key="item.kind"
            >
              <UButton
                :icon="item.icon"
                color="neutral"
                variant="ghost"
                size="lg"
                block
                class="justify-start"
                :class="item.color === 'error' ? 'text-error' : ''"
                :ui="{ leadingIcon: item.color === 'error' ? 'text-error' : (item.iconClass ?? '') }"
                @click="pick(item.kind)"
              >
                <span class="flex-1 text-left">{{ item.label }}</span>
                <span
                  v-if="item.hint"
                  class="text-xs text-muted"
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
