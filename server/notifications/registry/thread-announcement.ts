import { z } from 'zod'
import { actorAfterVon, defineNotificationType } from './_define'

export const threadAnnouncement = defineNotificationType({
  type: 'thread_announcement',
  actor: 'required',
  missingActor: 'member',
  meta: {
    coachOnly: false,
  },
  level: 'important',
  payload: z.object({
    threadTitle: z.string(),
    bodyMarkdown: z.string(),
    bodyHtml: z.string(),
    threadLink: z.string(),
  }),
  email: {
    component: 'ThreadAnnouncementEmail',
    subject: (p, ctx) => `Ankündigung ${actorAfterVon(ctx.actor)}: ${p.threadTitle}`,
    props: (p, { actor }) => ({
      byline: `Ankündigung ${actorAfterVon(actor)}`,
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
