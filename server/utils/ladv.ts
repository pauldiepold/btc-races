import type { LadvAusschreibung, NormalizedLadvData } from '~~/shared/types/ladv'
import { ladvRaceType, timestampToDate, timestampToTime } from '~~/shared/utils/ladv/ladv'

export function normalizeLadvData(raw: LadvAusschreibung): NormalizedLadvData {
  return {
    name: raw.name,
    date: timestampToDate(raw.datum),
    start_time: timestampToTime(raw.datum),
    location: [raw.ort.name, raw.sportstaette].filter(Boolean).join(' · '),
    registration_deadline: timestampToDate(raw.meldDatum),
    race_type: ladvRaceType(raw),
    is_wrc: (raw.wrc ?? false) ? 1 : 0,
    championship_type: null,
    ladv_data: raw,
  }
}
