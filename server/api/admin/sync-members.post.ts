import { db } from 'hub:db'
import { z } from 'zod'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'
import { requireAdmin, requireSuperuser } from '~~/server/utils/auth'
import { runSyncMembers } from '~~/server/utils/sync-members'

const bodySchema = z.object({
  confirmedDeactivations: z.number().int().positive().optional(),
})

export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const body = bodySchema.safeParse((await readBody(event)) ?? {})
  if (!body.success) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige Anfrage' })
  }

  const { confirmedDeactivations } = body.data
  // Die Notbremse übergehen dürfen nur Superuser.
  if (confirmedDeactivations !== undefined) await requireSuperuser(event)

  return await runSyncMembers(db, new CampaiContactsService(), { confirmedDeactivations })
})
