<script setup lang="ts">
import { eventDateTile } from '~~/shared/utils/event/event-date-block'
import { mapsTarget } from '~~/shared/utils/location/locations'
import { COLOR, FONT, FONT_DISPLAY } from './styles'

/** Event mit Datumsblatt. Ohne `eventStart` (älterer Auftrag oder kein Datum) entfällt das Blatt. */
const { eventLocation, eventAddress, eventMapsUrl, eventStart, canceled = false, href } = defineProps<{
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  canceled?: boolean
  /** Für Listen: Ein Tipp auf die Angaben öffnet das Event, der Ort führt dann nicht zur Karte. */
  href?: string
  /** Letzte Zeile, etwa der Meldeschluss */
  note?: string
}>()

const tile = eventStart ? eventDateTile({ date: eventStart, endDate: null, cancelled: canceled }) : null
const mapsUrl = href ? undefined : mapsTarget({ name: eventLocation, address: eventAddress, mapsUrl: eventMapsUrl })

const line = { fontFamily: FONT, fontSize: '15px', lineHeight: '22px' }
const styles = {
  tileCell: { width: '74px', verticalAlign: 'top' as const },
  tile: {
    width: '60px',
    padding: '7px 0 8px',
    borderRadius: '6px',
    backgroundColor: canceled ? '#e4e4e7' : '#ffe9b0',
    color: canceled ? '#52525b' : '#7c3e0b',
    fontFamily: FONT_DISPLAY,
    textAlign: 'center' as const,
  },
  month: { fontSize: '13px', lineHeight: '16px', fontWeight: '600' as const },
  day: { fontSize: '30px', lineHeight: '32px', fontWeight: '700' as const },
  details: { paddingBottom: '18px', verticalAlign: 'top' as const },
  name: {
    color: canceled ? COLOR.muted : COLOR.black,
    fontFamily: FONT_DISPLAY,
    fontSize: '20px',
    lineHeight: '25px',
    fontWeight: '700' as const,
    textDecoration: canceled ? 'line-through' : href ? 'underline' : 'none',
  },
  date: { ...line, marginTop: '4px', color: COLOR.text, fontWeight: '600' as const },
  location: { ...line, color: COLOR.muted, textDecoration: 'none' },
  address: { fontSize: '13px', lineHeight: '18px' },
  link: { display: 'block', color: COLOR.text, textDecoration: 'none' },
}
</script>

<template>
  <table
    role="presentation"
    width="100%"
    cellpadding="0"
    cellspacing="0"
    border="0"
  >
    <tbody>
      <tr>
        <td
          v-if="tile"
          :style="styles.tileCell"
        >
          <div :style="styles.tile">
            <div :style="styles.month">
              {{ tile.month }}
            </div>
            <div :style="styles.day">
              {{ tile.day }}
            </div>
          </div>
        </td>
        <td :style="styles.details">
          <component
            :is="href ? 'a' : 'div'"
            :href="href"
            :style="href && styles.link"
          >
            <div :style="styles.name">
              {{ eventName }}
            </div>
            <div
              v-if="eventDate"
              :style="styles.date"
            >
              {{ eventDate }}
            </div>
            <a
              v-if="mapsUrl"
              :href="mapsUrl"
              :style="styles.location"
            >{{ eventLocation }}<template v-if="eventAddress"><br><span :style="styles.address">{{ eventAddress }}</span></template></a>
            <div
              v-else-if="eventLocation"
              :style="styles.location"
            >
              {{ eventLocation }}
            </div>
            <div
              v-if="note"
              :style="styles.location"
            >
              {{ note }}
            </div>
          </component>
        </td>
      </tr>
    </tbody>
  </table>
</template>
