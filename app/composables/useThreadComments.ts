import type { MaybeRefOrGetter, Ref } from 'vue'
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'
import { buildCommentActions, type CommentAction } from '~~/shared/utils/comment-actions'
import { quoteComment } from '~~/shared/utils/comment-quote'
import { withReaction } from '~~/shared/utils/comment-reactions'
import { formatActorName } from '~~/shared/utils/format-actor-name'
import { createReactionSender, type ReactionChange } from '~~/shared/utils/reaction-sender'

/**
 * Gemeinsame Kommentar-Logik für Event-Thread und Beitrag-Detailseite:
 * Rechte-Helfer (Client-Mirror zu server/threads/rules.ts — der Server bleibt
 * die Autorität), Posten/Editieren/Löschen/Pinnen inkl. Toasts und Refresh, dazu Reagieren.
 * Sortierung, Eingabe-Position und Scroll-Verhalten bleiben beim Aufrufer.
 */
export function useThreadComments(options: {
  threadId: MaybeRefOrGetter<number | string | null>
  thread: Ref<Thread | null | undefined>
  /** Kommentare in beliebiger Reihenfolge (für den angehefteten). */
  comments: Ref<CommentWithAuthor[] | null | undefined>
  refresh: () => Promise<unknown>
}) {
  const { thread, comments, refresh } = options
  const toast = useToast()
  const { user } = useUserSession()

  const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'superuser')

  function errorToast(e: unknown) {
    const msg = fetchErrorMessage(e)
    toast.add({ title: 'Fehler', description: msg, color: 'error' })
  }

  // ─── Rechte ─────────────────────────────────────────────────────────────────
  // Die Regeln stecken in `buildCommentActions` (shared, Client-Mirror zu
  // server/threads/rules.ts — der Server bleibt die Autorität).
  function isOwn(c: CommentWithAuthor): boolean {
    return c.userId === user.value?.id
  }

  const pinnedComments = computed(() =>
    (comments.value ?? []).filter(c => c.pinnedAt && !c.deletedAt),
  )

  /** Geordnete Aktionsliste für den Kommentar (leer bei gelöschten). */
  function actionsFor(c: CommentWithAuthor): CommentAction[] {
    const t = thread.value
    return buildCommentActions({
      comment: c,
      isOwn: isOwn(c),
      isAdmin: isAdmin.value,
      isThreadAuthor: !!t && t.createdBy !== null && t.createdBy === user.value?.id,
      threadDeleted: !t || t.deletedAt !== null,
      hasPinned: pinnedComments.value.length > 0,
      hasReactions: c.reactions.length > 0,
    })
  }

  function canDo(c: CommentWithAuthor, kind: CommentAction['kind']): boolean {
    return actionsFor(c).some(a => a.kind === kind)
  }

  // ─── Aktionen ───────────────────────────────────────────────────────────────
  const pinningCommentId = ref<number | null>(null)
  const editingCommentId = ref<number | null>(null)
  const savingComment = ref(false)

  async function togglePin(c: CommentWithAuthor) {
    const id = toValue(options.threadId)
    if (!canDo(c, c.pinnedAt ? 'unpin' : 'pin') || id === null) return
    pinningCommentId.value = c.id
    const wasPinned = !!c.pinnedAt
    try {
      await $fetch(`/api/threads/${id}/comments/${c.id}/pin`, {
        method: wasPinned ? 'DELETE' : 'POST',
      })
      await refresh()
      toast.add({ title: wasPinned ? 'Gelöst' : 'Angeheftet', color: 'success' })
    }
    catch (e: unknown) {
      errorToast(e)
    }
    finally {
      pinningCommentId.value = null
    }
  }

  // ─── Antworten ──────────────────────────────────────────────────────────────
  const replyToId = ref<number | null>(null)
  /** Worauf sich der nächste Kommentar bezieht, nach dem aktuellen Stand des Originals. */
  const replyTo = computed(() => {
    const c = comments.value?.find(c => c.id === replyToId.value)
    return c ? quoteComment(c, user.value?.id ?? null) : null
  })

  function startReply(c: CommentWithAuthor) {
    if (!canDo(c, 'reply')) return
    editingCommentId.value = null
    replyToId.value = c.id
  }

  function cancelReply() {
    replyToId.value = null
  }

  /** Postet einen Kommentar, mit Bezug als Antwort. `true` bei Erfolg (Aufrufer leert dann die Eingabe). */
  async function sendComment(rawBody: string): Promise<boolean> {
    const id = toValue(options.threadId)
    const body = rawBody.trim()
    if (!body || id === null) return false
    const reply = replyToId.value
    try {
      await $fetch(`/api/threads/${id}/comments`, { method: 'POST', body: { body, replyToId: reply ?? undefined } })
      await refresh()
      // Inzwischen kann schon der nächste Bezug gewählt sein.
      if (replyToId.value === reply) cancelReply()
      return true
    }
    catch (e: unknown) {
      errorToast(e)
      return false
    }
  }

  function startEditComment(c: CommentWithAuthor) {
    editingCommentId.value = c.id
  }

  function cancelEditComment() {
    editingCommentId.value = null
  }

  async function saveCommentEdit(commentId: number, rawBody: string) {
    const id = toValue(options.threadId)
    if (id === null) return
    const body = rawBody.trim()
    if (!body) {
      toast.add({ title: 'Fehler', description: 'Kommentar darf nicht leer sein.', color: 'error' })
      return
    }
    savingComment.value = true
    try {
      await $fetch(`/api/threads/${id}/comments/${commentId}`, { method: 'PATCH', body: { body } })
      await refresh()
      editingCommentId.value = null
    }
    catch (e: unknown) {
      errorToast(e)
    }
    finally {
      savingComment.value = false
    }
  }

  async function deleteComment(commentId: number) {
    const id = toValue(options.threadId)
    if (id === null) return
    try {
      await $fetch(`/api/threads/${id}/comments/${commentId}`, { method: 'DELETE' })
      await refresh()
      toast.add({ title: 'Kommentar gelöscht', color: 'success' })
    }
    catch (e: unknown) {
      errorToast(e)
    }
  }

  // ─── Reaktionen ─────────────────────────────────────────────────────────────
  /** Jedes Mitglied, außer an gelöschten Kommentaren und in gelöschten Beiträgen. */
  function canReact(c: CommentWithAuthor): boolean {
    return !c.deletedAt && !!thread.value && !thread.value.deletedAt
  }

  function withChanges(list: CommentWithAuthor[], changes: ReactionChange[]): CommentWithAuthor[] {
    const u = user.value
    if (!u || !changes.length) return list
    const me = { userId: u.id, name: formatActorName(u.firstName, u.lastName) }
    return list.map((c) => {
      const own = changes.filter(change => change.commentId === c.id)
      if (!own.length || c.deletedAt) return c
      return { ...c, reactions: own.reduce((all, { emoji, active }) => withReaction(all, emoji, me, active), c.reactions) }
    })
  }

  const pendingReactions = shallowRef<ReactionChange[]>([])
  /** Stand vom Server samt eigenen Reaktionen, die er noch nicht bestätigt hat. Sie überstehen so auch ein Neuladen dazwischen. */
  const shownComments = computed(() => withChanges(comments.value ?? [], pendingReactions.value))

  const sendReaction = createReactionSender({
    send: ({ commentId, emoji, active }) =>
      $fetch(`/api/threads/${toValue(options.threadId)}/comments/${commentId}/reactions/${encodeURIComponent(emoji)}`, {
        method: active ? 'PUT' : 'DELETE',
      }),
    onPending: (changes) => {
      pendingReactions.value = changes
    },
    onSaved: (change) => {
      comments.value = withChanges(comments.value ?? [], [change])
    },
    onFailed: (_change, e) => {
      toast.add({ title: 'Reaktion nicht gespeichert', description: fetchErrorMessage(e), color: 'error' })
    },
  })

  /** Setzt oder entfernt die eigene Reaktion, sofort sichtbar. */
  function react(commentId: number, emoji: string, active: boolean) {
    const c = comments.value?.find(c => c.id === commentId)
    if (c && canReact(c)) sendReaction({ commentId, emoji, active })
  }

  /** Rohtext (Markdown) in die Zwischenablage. */
  async function copyComment(c: CommentWithAuthor) {
    try {
      await navigator.clipboard.writeText(c.body)
      toast.add({ title: 'Text kopiert', color: 'success' })
    }
    catch {
      toast.add({ title: 'Fehler', description: 'Text konnte nicht kopiert werden.', color: 'error' })
    }
  }

  return {
    user,
    isOwn,
    actionsFor,
    pinnedComments,
    pinningCommentId,
    editingCommentId,
    savingComment,
    togglePin,
    copyComment,
    replyTo,
    startReply,
    cancelReply,
    sendComment,
    startEditComment,
    cancelEditComment,
    saveCommentEdit,
    deleteComment,
    shownComments,
    canReact,
    react,
  }
}

export type ThreadCommentsController = ReturnType<typeof useThreadComments>
