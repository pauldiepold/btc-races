import type { MaybeRefOrGetter, Ref } from 'vue'
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'
import { buildCommentActions, type CommentAction } from '~~/shared/utils/comment-actions'

/**
 * Gemeinsame Kommentar-Logik für Event-Thread und Beitrag-Detailseite:
 * Rechte-Helfer (Client-Mirror zu server/threads/rules.ts — der Server bleibt
 * die Autorität), Posten/Editieren/Löschen/Pinnen inkl. Toasts und Refresh.
 * Sortierung, Eingabe-Position und Scroll-Verhalten bleiben beim Aufrufer.
 */
export function useThreadComments(options: {
  threadId: MaybeRefOrGetter<number | string | null>
  thread: Ref<Thread | null | undefined>
  /** Kommentare in beliebiger Reihenfolge (für die Pin-Zählung). */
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
      pinnedCount: pinnedComments.value.length,
    })
  }

  function canDo(c: CommentWithAuthor, kind: CommentAction['kind']): boolean {
    const action = actionsFor(c).find(a => a.kind === kind)
    return !!action && !action.disabledHint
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

  /** Postet einen Kommentar. `true` bei Erfolg (Aufrufer leert dann die Eingabe). */
  async function sendComment(rawBody: string): Promise<boolean> {
    const id = toValue(options.threadId)
    const body = rawBody.trim()
    if (!body || id === null) return false
    try {
      await $fetch(`/api/threads/${id}/comments`, { method: 'POST', body: { body } })
      await refresh()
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
    sendComment,
    startEditComment,
    cancelEditComment,
    saveCommentEdit,
    deleteComment,
  }
}

export type ThreadCommentsController = ReturnType<typeof useThreadComments>
