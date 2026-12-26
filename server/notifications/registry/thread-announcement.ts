import { z } from 'zod'
import { pushExcerpt } from '~~/shared/utils/notification/push-excerpt'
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
    subject: p => `Ankündigung: ${p.threadTitle}`,
    props: (p, { actor }) => ({
      byline: `Ankündigung ${actorAfterVon(actor)}`,
      threadTitle: p.threadTitle,
      bodyHtml: p.bodyHtml,
      threadLink: p.threadLink,
    }),
  },
  push: (p, ctx) => ({
    title: `Ankündigung: ${p.threadTitle}`,
    body: pushExcerpt(p.bodyMarkdown) || `${ctx.actor.name} hat eine neue Ankündigung veröffentlicht.`,
    url: p.threadLink,
  }),
})
