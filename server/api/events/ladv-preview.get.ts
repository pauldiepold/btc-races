import { db } from 'hub:db'
import type { LadvPreview } from '~~/shared/types/ladv'
import { previewLadvImport } from '~~/server/events'
import { fetchLadvFromLink } from '~~/server/utils/ladv-link'

export default defineEventHandler(async (event): Promise<LadvPreview> => {
  await requireUserSession(event)

  const preview = await previewLadvImport(await fetchLadvFromLink(String(getQuery(event).url ?? '')), { db })
  return {
    ...preview,
    existingEventId: preview.existingEventId === null ? null : encodeEventId(preview.existingEventId),
  }
})
