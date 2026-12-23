import { db } from 'hub:db'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'
import { runSyncMembers } from '../utils/sync-members'

export default defineTask({
  meta: {
    name: 'sync:members',
    description: 'Sync active members from Campai API to local database',
  },
  async run() {
    return await runSyncMembers(db, new CampaiContactsService())
  },
})
