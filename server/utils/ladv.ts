import type { LadvAusschreibung, NormalizedLadvData } from '~~/shared/types/ladv'
import { timestampToDate, timestampToTime } from '~~/shared/utils/ladv'

export function normalizeLadvData(raw: LadvAusschreibung): NormalizedLadvData {
  return {
    name: raw.name,
    date: timestampToDate(raw.datum),
    start_time: timestampToTime(raw.datum),
    location: [raw.ort.name, raw.sportstaette].filter(Boolean).join(' · '),
    registration_deadline: timestampToDate(raw.meldDatum),
    race_type: raw.kategorien.includes('bahn') ? 'track' : 'road',
    is_wrc: (raw.wrc ?? false) ? 1 : 0,
    championship_type: null,
    ladv_data: raw,
  }
}
