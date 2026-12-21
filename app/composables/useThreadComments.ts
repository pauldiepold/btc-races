import type { MaybeRefOrGetter, Ref } from 'vue'
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'

const MAX_PINNED = 3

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
    const msg = e instanceof Error ? e.message : 'Ein Fehler ist aufgetreten.'
    toast.add({ title: 'Fehler', description: msg, color: 'error' })
  }

  // ─── Rechte ─────────────────────────────────────────────────────────────────
  function isOwn(c: CommentWithAuthor): boolean {
    return c.userId === user.value?.id
  }

  function canEditComment(c: CommentWithAuthor): boolean {
    if (c.deletedAt) return false
    return isOwn(c)
  }

  function canDeleteComment(c: CommentWithAuthor): boolean {
    if (c.deletedAt) return false
    return isOwn(c) || isAdmin.value
  }

  // Pinnen: Admin oder Thread-Autor (bei Event-Threads der Event-Autor), nicht
  // bei gelöschtem Kommentar, max. 3 angeheftet (Server bleibt SSOT — der
  // Client blendet den Button nur aus, um unnötige 422 zu vermeiden).
  const pinnedComments = computed(() =>
    (comments.value ?? []).filter(c => c.pinnedAt && !c.deletedAt),
  )

  function canPinForThread(): boolean {
    const t = thread.value
    if (!t || t.deletedAt) return false
    return isAdmin.value || t.createdBy === user.value?.id
  }

  function canPinComment(c: CommentWithAuthor): boolean {
    if (c.deletedAt) return false
    if (!canPinForThread()) return false
    if (c.pinnedAt) return true // unpin immer erlaubt für berechtigte Aktoren
    return pinnedComments.value.length < MAX_PINNED
  }

  // ─── Aktionen ───────────────────────────────────────────────────────────────
  const pinningCommentId = ref<number | null>(null)
  const editingCommentId = ref<number | null>(null)
  const savingComment = ref(false)

  async function togglePin(c: CommentWithAuthor) {
    const id = toValue(options.threadId)
    if (!canPinComment(c) || id === null) return
    pinningCommentId.value = c.id
    try {
      await $fetch(`/api/threads/${id}/comments/${c.id}/pin`, {
        method: c.pinnedAt ? 'DELETE' : 'POST',
      })
      await refresh()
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
    if (!confirm('Diesen Kommentar wirklich löschen?')) return
    try {
      await $fetch(`/api/threads/${id}/comments/${commentId}`, { method: 'DELETE' })
      await refresh()
    }
    catch (e: unknown) {
      errorToast(e)
    }
  }

  return {
    user,
    isOwn,
    canEditComment,
    canDeleteComment,
    canPinComment,
    pinnedComments,
    pinningCommentId,
    editingCommentId,
    savingComment,
    togglePin,
    sendComment,
    startEditComment,
    cancelEditComment,
    saveCommentEdit,
    deleteComment,
  }
}

export type ThreadCommentsController = ReturnType<typeof useThreadComments>
