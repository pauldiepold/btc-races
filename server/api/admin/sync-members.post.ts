import { db } from 'hub:db'
import { z } from 'zod'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'
import { requireAdmin, requireSuperuser } from '~~/server/utils/auth'
import { parseBody } from '~~/server/utils/parse-body'
import { runSyncMembers, type ActiveMemberSource } from '~~/server/utils/sync-members'

// Ohne Body: normaler Sync mit Notbremse.
const bodySchema = z.object({
  confirmedDeactivations: z.number().int().positive().optional(),
}).default({})

/**
 * Fragt Campai. Antwortet es nicht, geht 502 mit einer Meldung für die Oberfläche zurück. Sonst käme
 * der Status von Campai durch, und ein 401 sähe im Browser wie eine verlorene Session aus.
 */
const campai: ActiveMemberSource = {
  getActiveMembers: () => new CampaiContactsService().getActiveMembers().catch((cause) => {
    console.error('Campai sync: fetching members failed', cause)
    throw createError({ statusCode: 502, message: 'Campai ist gerade nicht erreichbar.' })
  }),
}

export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const { confirmedDeactivations } = await parseBody(event, bodySchema)
  // Die Notbremse übergehen dürfen nur Superuser.
  if (confirmedDeactivations !== undefined) await requireSuperuser(event)

  return await runSyncMembers(db, campai, { confirmedDeactivations })
})
