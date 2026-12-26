import { z } from 'zod'
import { defineNotificationType } from './_define'

export const threadAnnouncement = defineNotificationType({
  type: 'thread_announcement',
  actor: 'required',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: true },
  },
  payload: z.object({
    threadTitle: z.string(),
    bodyMarkdown: z.string(),
    bodyHtml: z.string(),
    threadLink: z.string(),
  }),
  email: {
    component: 'ThreadAnnouncementEmail',
    subject: (p, ctx) => `Ankündigung von ${ctx.actor.name}: ${p.threadTitle}`,
    props: (p, { actor }) => ({
      actorName: actor?.name ?? 'Ein Mitglied',
      threadTitle: p.threadTitle,
      bodyHtml: p.bodyHtml,
      threadLink: p.threadLink,
    }),
  },
  push: (p, ctx) => ({
    title: `Ankündigung: ${p.threadTitle}`,
    body: `${ctx.actor.name} hat eine neue Ankündigung veröffentlicht.`,
    url: p.threadLink,
  }),
})
