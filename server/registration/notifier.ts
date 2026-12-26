import type { Actor } from './actor'
import type { NotificationDecision } from './notifications'
import type { AppDb, EventRow, UserRow } from './persistence'
import { atNoon, dayMonthLabel } from '~~/shared/utils/calendar-day'
import { buildDisciplineList } from '~~/shared/utils/ladv/ladv-diff'
import { personName } from '~~/shared/utils/member/person-name'

export type DispatchContext = {
  dbEvent: EventRow
  targetUser: Pick<UserRow, 'id' | 'email' | 'firstName' | 'lastName'>
  actor: Actor
  db: AppDb
}

/**
 * Übersetzt die im Anmelde-Modul gefällten Decision-Tupel in `notify()`-Aufrufe.
 *
 * Routing-Tabelle: jede Decision-Variante kennt ihre Recipients und ihren Payload.
 * `siteUrl` wird hier zentral aus dem Runtime-Config gelesen — Operationen und
 * API-Handler bleiben davon frei.
 */
export async function dispatchNotifications(
  decisions: NotificationDecision[],
  ctx: DispatchContext,
): Promise<void> {
  if (decisions.length === 0) return

  const { notify } = await import('~~/server/notifications/service')
  const { buildEventPayload } = await import('~~/server/notifications/payload-helpers')
  const { recipients } = await import('~~/server/notifications/recipients')

  const siteUrl = useRuntimeConfig().public.siteUrl
  const targetRecipient = {
    userId: ctx.targetUser.id,
    email: ctx.targetUser.email,
    firstName: ctx.targetUser.firstName ?? undefined,
  }

  for (const decision of decisions) {
    try {
      const basePayload = await buildEventPayload(ctx.dbEvent, siteUrl, ctx.db)
      switch (decision.type) {
        case 'ladv_registered':
          await notify({
            type: 'ladv_registered',
            recipients: [targetRecipient],
            actorUserId: ctx.actor.userId,
            payload: { ...basePayload, coachAction: decision.coachAction, disciplines: buildDisciplineList(decision.disciplines) },
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break

        case 'admin_registered_member':
          await notify({
            type: 'admin_registered_member',
            recipients: [targetRecipient],
            actorUserId: ctx.actor.userId,
            payload: {
              ...basePayload,
              coachAction: decision.coachAction,
              ...(decision.disciplines.length > 0
                ? { disciplines: buildDisciplineList(decision.disciplines) }
                : {}),
            },
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break

        case 'admin_changed_member_registration':
          await notify({
            type: 'admin_changed_member_registration',
            recipients: await recipients.user(decision.userId, ctx.db),
            actorUserId: ctx.actor.userId,
            payload: { ...basePayload, coachAction: decision.coachAction },
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break

        case 'ladv_canceled':
          await notify({
            type: 'ladv_canceled',
            recipients: [targetRecipient],
            actorUserId: ctx.actor.userId,
            payload: {
              ...basePayload,
              coachAction: decision.coachAction,
              ...(decision.disciplines.length > 0
                ? { disciplines: buildDisciplineList(decision.disciplines) }
                : {}),
            },
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break

        case 'urgent_ladv_todo':
          await notify({
            type: 'urgent_ladv_todo',
            recipients: await recipients.coaches(ctx.db),
            actorUserId: ctx.actor.userId,
            payload: {
              ...basePayload,
              registrationDeadline: dayMonthLabel(atNoon(decision.registrationDeadline)),
              action: decision.action,
              person: { name: personName(ctx.targetUser), lines: decision.lines },
            },
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break
      }
    }
    catch (err) {
      console.error(`[Notification] ${decision.type}:`, err)
    }
  }
}
