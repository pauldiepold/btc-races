import { z } from 'zod'
import { defineNotificationType } from './_define'

export const threadNewComment = defineNotificationType({
  type: 'thread_new_comment',
  actor: 'required',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: false, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: z.object({
    threadTitle: z.string(),
    roomLabel: z.string(),
    commentBodyMarkdown: z.string(),
    commentBodyHtml: z.string(),
    threadLink: z.string(),
    /** Antwort auf einen Kommentar der Person, die das liest. Fehlt bei allen anderen. */
    isReply: z.boolean().optional(),
  }),
  email: {
    component: 'ThreadNewCommentEmail',
    subject: (p, ctx) => p.isReply ? replyTitle(p.threadTitle, ctx.actor.name) : `Neuer Kommentar von ${ctx.actor.name}: ${p.threadTitle}`,
    props: (p, { actor }) => ({
      actorName: actor?.name ?? 'Ein Mitglied',
      actorFirstName: actor?.firstName,
      threadTitle: p.threadTitle,
      commentBodyHtml: p.commentBodyHtml,
      threadLink: p.threadLink,
      isReply: p.isReply,
    }),
  },
  push: (p, ctx) => ({
    title: p.isReply ? replyTitle(p.threadTitle, ctx.actor.name) : `${ctx.actor.name} in „${p.threadTitle}"`,
    body: stripMarkdown(p.commentBodyMarkdown).slice(0, 140),
    url: p.threadLink,
  }),
})

function replyTitle(threadTitle: string, actorName: string): string {
  return `${actorName} hat dir geantwortet: ${threadTitle}`
}

/** Kürzt Markdown auf Klartext für die Push-Vorschau (heuristisch, kein Renderer). */
function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_~>#-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
