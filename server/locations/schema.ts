import { z } from 'zod'
import type { FixedLocationInput } from '~~/shared/types/locations'

/** Form der Eingaben. Ob sie inhaltlich passen, prüft `manage.ts`. */
export const fixedLocationSchema = z.object({
  name: z.string(),
  address: z.string().nullable(),
  mapsUrl: z.string().nullable(),
}) satisfies z.ZodType<FixedLocationInput>
