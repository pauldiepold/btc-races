import { db } from 'hub:db'
import { z } from 'zod'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'
import { requireAdmin, requireSuperuser } from '~~/server/utils/auth'
import { parseBody } from '~~/server/utils/parse-body'
import { runSyncMembers } from '~~/server/utils/sync-members'

// Ohne Body: normaler Sync mit Notbremse.
const bodySchema = z.object({
  confirmedDeactivations: z.number().int().positive().optional(),
}).default({})

export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const { confirmedDeactivations } = await parseBody(event, bodySchema)
  // Die Notbremse übergehen dürfen nur Superuser.
  if (confirmedDeactivations !== undefined) await requireSuperuser(event)

  return await runSyncMembers(db, new CampaiContactsService(), { confirmedDeactivations })
})
