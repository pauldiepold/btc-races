import type { LadvAusschreibung, NormalizedLadvData } from '~~/shared/types/ladv'
import { normalizeLadvData } from '~~/shared/utils/ladv/ladv'

const BASE_URL = 'https://ladv.de/api'

/** LADV antwortet, kennt die Ausschreibung aber nicht. */
export class LadvNotFoundError extends Error {
  constructor(ladvId: number) {
    super(`LADV: Keine Ausschreibung gefunden für ID ${ladvId}`)
    this.name = 'LadvNotFoundError'
  }
}

export class LadvService {
  private readonly apiKey: string

  constructor() {
    const config = useRuntimeConfig()
    this.apiKey = config.ladvApiKey

    if (!this.apiKey) {
      throw new Error('LADV API Key fehlt (NUXT_LADV_API_KEY)')
    }
  }

  async fetchAusschreibung(ladvId: number): Promise<NormalizedLadvData> {
    const data = await $fetch<LadvAusschreibung[]>(
      `${BASE_URL}/${this.apiKey}/ausDetail`,
      { query: { id: ladvId, all: true, wettbewerbe: true } },
    )

    // Etwa eine Wartungsseite
    if (!Array.isArray(data)) throw new Error('LADV: Unerwartete Antwort')
    const raw = data[0]
    if (!raw) throw new LadvNotFoundError(ladvId)

    return normalizeLadvData(raw)
  }
}
