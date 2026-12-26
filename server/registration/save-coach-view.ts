import type { CoachSave } from '~~/shared/utils/registration/coach-save'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { assertAdmin, type Actor } from './actor'
import { RegistrationError } from './errors'
import { decideCoachSaveNotifications } from './notifications'
import {
  loadEventById,
  loadRegistrationById,
  loadUserById,
  updateRegistrationFromCoachView,
  type AppDb,
} from './persistence'
import { assertMayRegister, committedAtFor, requiresWishDisciplinesForLadvMeldung } from './rules'
import { dispatchNotifications } from './notifier'

export type SaveCoachViewInput = { registrationId: number } & CoachSave

export type SaveCoachViewDeps = {
  db: AppDb
}

export type SaveCoachViewResult = {
  id: number
}

/** Speichert LADV-Stand und Status zusammen, in einem einzigen UPDATE: beides oder nichts. */
export async function saveCoachView(
  input: SaveCoachViewInput,
  actor: Actor,
  deps: SaveCoachViewDeps,
): Promise<SaveCoachViewResult> {
  const { db } = deps

  assertAdmin(actor)

  const registration = await loadRegistrationById(db, input.registrationId)
  if (!registration) throw new RegistrationError('registration_not_found')

  const dbEvent = await loadEventById(db, registration.eventId)
  if (!dbEvent) throw new RegistrationError('event_not_found')

  if (!eventTypeCapabilities[dbEvent.type].hasLadvStandManagement) {
    throw new RegistrationError('not_a_ladv_event')
  }

  const targetUser = await loadUserById(db, registration.userId)
  if (!targetUser) throw new RegistrationError('member_not_found')

  if (input.status === 'registered') {
    if (registration.status === 'canceled') {
      assertMayRegister(actor, dbEvent, targetUser, registration)
    }
    if (requiresWishDisciplinesForLadvMeldung(dbEvent.type, input.disciplines)) {
      throw new RegistrationError('no_ladv_disciplines')
    }
  }

  const now = new Date()
  await updateRegistrationFromCoachView(db, registration.id, {
    // Stand-Harmonisierung (Glossar), auch bei unverändertem LADV-Stand
    ...(input.status === 'registered'
      ? { ladvDisciplines: input.disciplines, wishDisciplines: input.disciplines }
      : { ladvDisciplines: null }),
    // Ohne Statuswechsel bleibt der Zeitpunkt der Zusage stehen.
    ...(input.status !== registration.status
      ? { status: input.status, committedAt: committedAtFor(dbEvent.type, input.status, now) }
      : {}),
  }, now)

  await dispatchNotifications(
    decideCoachSaveNotifications(actor, registration, input),
    { dbEvent, targetUser, actor, db },
  )

  return { id: registration.id }
}
