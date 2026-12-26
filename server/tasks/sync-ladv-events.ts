import { db } from 'hub:db'
import { runSyncLadvEvents } from '~~/server/events'
import { LadvService } from '~~/server/external-apis/ladv/ladv.service'

export default defineTask({
  meta: {
    name: 'sync:ladv-events',
    description: 'Sync upcoming LADV events from LADV API',
  },
  async run() {
    return await runSyncLadvEvents(db, new LadvService())
  },
})
