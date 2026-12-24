import { describe, it, expect } from 'vitest'
import {
  buildCommentStream,
  postTimeLabel,
  sheetTimeLabel,
  type StreamComment,
  type StreamItem,
} from '../../../../shared/utils/comment-stream'

// Referenz „jetzt": Mo 15.12.2025 12:00 Berliner Zeit (MEZ = UTC+1)
const NOW = new Date('2025-12-15T11:00:00Z')
const LATER = new Date('2025-12-15T10:30:00Z')

let nextId = 1
function c(userId: number | null, iso: string, extra: Partial<StreamComment> = {}): StreamComment {
  return {
    id: nextId++,
    userId,
    body: 'Hallo',
    createdAt: new Date(iso),
    editedAt: null,
    pinnedAt: null,
    deletedAt: null,
    ...extra,
  }
}

function build(comments: StreamComment[], me = 1, now = NOW) {
  return buildCommentStream(comments, me, now)
}

function entries(items: StreamItem[]) {
  return items.filter(i => i.type === 'comment')
}

describe('Folgen-Grenzen', () => {
  it('bündelt direkt aufeinanderfolgende Kommentare derselben Person', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(2, '2025-12-15T10:01:00Z'),
      c(2, '2025-12-15T10:02:00Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, false, false])
  })

  it('beendet die Folge bei Personenwechsel', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(3, '2025-12-15T10:01:00Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, true])
  })

  it('beendet die Folge bei mehr als 5 Minuten Abstand', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(2, '2025-12-15T10:05:01Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, true])
  })

  it('hält die Folge bei genau 5 Minuten Abstand', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(2, '2025-12-15T10:05:00Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, false])
  })

  it('misst den Abstand zum jeweils vorigen Kommentar, nicht zum Folgenanfang', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(2, '2025-12-15T10:04:00Z'),
      c(2, '2025-12-15T10:08:00Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, false, false])
  })

  it('beendet die Folge bei Tageswechsel in Berliner Zeit', () => {
    // 22:59 UTC = 23:59 Berlin, 23:01 UTC = 00:01 Berlin am Folgetag
    const items = build([
      c(2, '2025-12-14T22:59:00Z'),
      c(2, '2025-12-14T23:01:00Z'),
    ])
    expect(items.map(i => i.type)).toEqual(['day', 'comment', 'day', 'comment'])
    expect(entries(items).map(x => x.startsGroup)).toEqual([true, true])
  })

  it('behandelt Kommentare ohne Autor nie als dieselbe Person', () => {
    const e = entries(build([
      c(null, '2025-12-15T10:00:00Z'),
      c(null, '2025-12-15T10:01:00Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, true])
  })
})

describe('gelöschte Kommentare', () => {
  it('gehören normal zur Folge', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(2, '2025-12-15T10:01:00Z', { deletedAt: new Date('2025-12-15T10:02:00Z') }),
      c(2, '2025-12-15T10:02:00Z'),
    ]))
    expect(e.map(x => x.startsGroup)).toEqual([true, false, false])
  })

  it('zeigen am Folgenanfang die Uhrzeit, aber nicht „bearbeitet“', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z', {
        editedAt: new Date('2025-12-15T10:01:00Z'),
        deletedAt: new Date('2025-12-15T10:02:00Z'),
      }),
    ]))
    expect(e[0]!.timeLabel).toBe('11:00')
  })

  it('zeigen auch später in der Folge kein „bearbeitet“', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z'),
      c(2, '2025-12-15T10:01:00Z', { editedAt: LATER, deletedAt: LATER }),
    ]))
    expect(e[1]!.editedBelow).toBe(false)
  })

  it('gelten nicht mehr als angeheftet oder als Emoji-Kommentar', () => {
    const e = entries(build([
      c(2, '2025-12-15T10:00:00Z', { body: '🎉', pinnedAt: LATER, deletedAt: LATER }),
    ]))
    expect(e[0]!.pinned).toBe(false)
    expect(e[0]!.largeEmoji).toBe(false)
  })
})

describe('eigene Kommentare', () => {
  it('sind markiert und bilden Folgen wie andere', () => {
    const e = entries(build([
      c(1, '2025-12-15T10:00:00Z'),
      c(1, '2025-12-15T10:01:00Z'),
    ]))
    expect(e.map(x => x.own)).toEqual([true, true])
    expect(e.map(x => x.timeLabel)).toEqual(['11:00', null])
  })

  it('markiert fremde nicht als own', () => {
    expect(entries(build([c(2, '2025-12-15T10:00:00Z')]))[0]!.own).toBe(false)
  })
})

describe('Kopfzeile', () => {
  it('zeigt die Uhrzeit in Berliner Zeit', () => {
    expect(entries(build([c(2, '2025-12-15T08:41:00Z')]))[0]!.timeLabel).toBe('09:41')
  })

  it('verwendet Sommerzeit im Sommer', () => {
    const e = entries(build([c(2, '2025-07-01T07:41:00Z')], 1, new Date('2025-07-01T10:00:00Z')))
    expect(e[0]!.timeLabel).toBe('09:41')
  })

  it('steht einmal je Folge, mit der Uhrzeit des ersten Kommentars', () => {
    const e = entries(build([
      c(2, '2025-12-15T08:41:00Z'),
      c(2, '2025-12-15T08:42:00Z'),
      c(2, '2025-12-15T08:43:00Z'),
      c(3, '2025-12-15T08:44:00Z'),
    ]))
    expect(e.map(x => x.timeLabel)).toEqual(['09:41', null, null, '09:44'])
  })

  it('nennt „bearbeitet“ hinter der Uhrzeit, wenn es den ersten Kommentar betrifft', () => {
    const e = entries(build([
      c(2, '2025-12-15T08:41:00Z', { editedAt: LATER }),
      c(2, '2025-12-15T08:42:00Z'),
    ]))
    expect(e.map(x => x.timeLabel)).toEqual(['09:41 · bearbeitet', null])
    expect(e.map(x => x.editedBelow)).toEqual([false, false])
  })

  it('bleibt unberührt, wenn ein späterer Kommentar bearbeitet wurde: der trägt es selbst', () => {
    const e = entries(build([
      c(2, '2025-12-15T08:41:00Z'),
      c(2, '2025-12-15T08:42:00Z', { editedAt: LATER }),
    ]))
    expect(e.map(x => x.timeLabel)).toEqual(['09:41', null])
    expect(e.map(x => x.editedBelow)).toEqual([false, true])
  })
})

describe('Angeheftet', () => {
  it('ist markiert, auch am eigenen Kommentar', () => {
    const e = entries(build([
      c(2, '2025-12-15T08:41:00Z', { pinnedAt: LATER }),
      c(1, '2025-12-15T08:42:00Z', { pinnedAt: LATER }),
      c(1, '2025-12-15T08:43:00Z'),
    ]))
    expect(e.map(x => x.pinned)).toEqual([true, true, false])
  })
})

describe('Emoji-Kommentare', () => {
  it('stehen groß', () => {
    const e = entries(build([
      c(2, '2025-12-15T08:41:00Z', { body: '🎉🥳' }),
      c(2, '2025-12-15T08:42:00Z', { body: 'Super 🎉' }),
    ]))
    expect(e.map(x => x.largeEmoji)).toEqual([true, false])
  })

  it('bleiben angeheftet in ihrer Blase', () => {
    const e = entries(build([c(2, '2025-12-15T08:41:00Z', { body: '🎉', pinnedAt: LATER })]))
    expect(e[0]!.largeEmoji).toBe(false)
  })
})

describe('Tages-Trenner', () => {
  const labels = (items: StreamItem[]) => items.filter(i => i.type === 'day').map(i => i.label)

  it('setzt einen Trenner vor den ersten Kommentar', () => {
    const items = build([c(2, '2025-12-15T10:00:00Z')])
    expect(items[0]!.type).toBe('day')
  })

  it('beschriftet heute mit „Heute“', () => {
    expect(labels(build([c(2, '2025-12-15T10:00:00Z')]))).toEqual(['Heute'])
  })

  it('beschriftet gestern mit „Gestern“', () => {
    expect(labels(build([c(2, '2025-12-14T10:00:00Z')]))).toEqual(['Gestern'])
  })

  it('beschriftet ältere Tage mit Wochentag und Datum', () => {
    expect(labels(build([c(2, '2025-12-08T10:00:00Z')]))).toEqual(['Mo, 8. Dez'])
  })

  it('hängt bei anderem Jahr das Jahr an', () => {
    expect(labels(build([c(2, '2024-12-16T10:00:00Z')]))).toEqual(['Mo, 16. Dez 2024'])
  })

  it('wertet die Tagesgrenze in Berliner Zeit: 23:30 UTC ist schon der nächste Tag', () => {
    // 14.12. 23:30 UTC = 15.12. 00:30 Berlin → „Heute“
    expect(labels(build([c(2, '2025-12-14T23:30:00Z')]))).toEqual(['Heute'])
  })

  it('wertet „jetzt“ in Berliner Zeit', () => {
    // now = 14.12. 23:30 UTC = 15.12. 00:30 Berlin; Kommentar 14.12. 12:00 UTC → Gestern
    expect(labels(build([c(2, '2025-12-14T12:00:00Z')], 1, new Date('2025-12-14T23:30:00Z')))).toEqual(['Gestern'])
  })

  it('setzt pro Tageswechsel genau einen Trenner', () => {
    const items = build([
      c(2, '2025-12-14T10:00:00Z'),
      c(3, '2025-12-14T11:00:00Z'),
      c(2, '2025-12-15T10:00:00Z'),
    ])
    expect(items.map(i => i.type)).toEqual(['day', 'comment', 'comment', 'day', 'comment'])
  })

  it('Jahreswechsel: Gestern bleibt Gestern', () => {
    expect(labels(build([c(2, '2025-12-31T10:00:00Z')], 1, new Date('2026-01-01T10:00:00Z')))).toEqual(['Gestern'])
  })
})

describe('Ergebnisform', () => {
  it('liefert eine leere Liste ohne Kommentare', () => {
    expect(buildCommentStream([], 1, NOW)).toEqual([])
  })

  it('reicht den Kommentar durch', () => {
    const comment = c(2, '2025-12-15T10:00:00Z')
    expect(entries(build([comment]))[0]!.comment).toBe(comment)
  })

  it('akzeptiert ISO-Strings als Datum (JSON über die Leitung)', () => {
    const e = entries(build([c(2, '2025-12-15T08:41:00Z', { createdAt: '2025-12-15T08:41:00Z' as unknown as Date })]))
    expect(e[0]!.timeLabel).toBe('09:41')
  })
})

describe('sheetTimeLabel', () => {
  it('zeigt heute nur die Uhrzeit', () => {
    expect(sheetTimeLabel(new Date('2025-12-15T08:02:00Z'), NOW)).toBe('09:02')
  })

  it('stellt bei früheren Tagen den Tag voran', () => {
    expect(sheetTimeLabel(new Date('2025-12-08T17:05:00Z'), NOW)).toBe('Mo, 8. Dez · 18:05')
  })

  it('zeigt für den Vortag das Wochentag-Datum', () => {
    expect(sheetTimeLabel(new Date('2025-12-14T17:05:00Z'), NOW)).toBe('So, 14. Dez · 18:05')
  })

  it('nimmt bei anderem Jahr das Jahr mit', () => {
    expect(sheetTimeLabel(new Date('2024-12-16T17:05:00Z'), NOW)).toBe('Mo, 16. Dez 2024 · 18:05')
  })
})

describe('postTimeLabel', () => {
  it('nennt heute und gestern beim Namen, in Berliner Zeit', () => {
    expect(postTimeLabel(new Date('2025-12-15T08:41:00Z'), NOW)).toBe('Heute · 09:41')
    expect(postTimeLabel(new Date('2025-12-14T22:59:00Z'), NOW)).toBe('Gestern · 23:59')
    expect(postTimeLabel(new Date('2025-12-14T23:00:00Z'), NOW)).toBe('Heute · 00:00')
  })

  it('nennt davor Wochentag und Datum, bei anderem Jahr mit Jahr', () => {
    expect(postTimeLabel('2025-12-08T17:20:00Z', NOW)).toBe('Mo, 8. Dez · 18:20')
    expect(postTimeLabel('2024-12-16T17:05:00Z', NOW)).toBe('Mo, 16. Dez 2024 · 18:05')
  })
})
