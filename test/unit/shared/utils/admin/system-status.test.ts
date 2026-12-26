import { describe, expect, it } from 'vitest'
import type { SyncLadvEventsResult, SyncMembersResult } from '~~/shared/types/system'
import {
  actionErrorMessage,
  avatarCountsLabel,
  avatarRunLines,
  createdThreadsLabel,
  eventsWithoutThreadLabel,
  ladvSyncLines,
  lastSyncLabel,
  memberSyncLines,
  missingMembersLabel,
  pushReachLabel,
  testPushQuestion,
  testPushResultLabel,
} from '~~/shared/utils/admin/system-status'

// 00:30 Uhr am 24. Dezember in Berlin, in UTC noch der 23.
const NOW = new Date('2026-12-23T23:30:00Z')

describe('lastSyncLabel', () => {
  it.each([
    ['2026-12-23T23:12:00Z', 'Zuletzt heute, 00:12'],
    ['2026-12-23T22:12:00Z', 'Zuletzt gestern, 23:12'],
    ['2026-12-01T05:12:00Z', 'Zuletzt am 1. Dez., 06:12'],
    ['2025-12-01T05:12:00Z', 'Zuletzt am 1. Dez. 2025, 06:12'],
    [null, 'Noch nie gelaufen'],
  ])('names day and time in Berlin (%s)', (at, label) => {
    expect(lastSyncLabel(at, { now: NOW, isLive: false })).toBe(label)
  })

  it('says that it runs every night only on the live deployment', () => {
    expect(lastSyncLabel('2026-12-23T23:12:00Z', { now: NOW, isLive: true })).toBe('Zuletzt heute, 00:12 · läuft jede Nacht')
    expect(lastSyncLabel(null, { now: NOW, isLive: true })).toBe('Noch nie gelaufen · läuft jede Nacht')
  })
})

describe('memberSyncLines', () => {
  const result = (status: SyncMembersResult['status'], stats: Partial<SyncMembersResult['stats']> = {}): SyncMembersResult => ({
    status,
    result: '',
    stats: { created: 0, updated: 0, skipped: 0, deactivated: 0, notDeactivated: 0, duration: '1s', ...stats },
  })

  it('shows what changed', () => {
    expect(memberSyncLines(result('completed', { created: 2, updated: 19, deactivated: 1 })))
      .toEqual([{ kind: 'success', text: '2 neu · 19 aktualisiert · 1 deaktiviert' }])
  })

  it('mentions skipped members only if there are any', () => {
    expect(memberSyncLines(result('completed', { updated: 19, skipped: 3 })))
      .toEqual([{ kind: 'success', text: '0 neu · 19 aktualisiert · 0 deaktiviert · 3 ohne E-Mail übersprungen' }])
  })

  it('leaves the missing members to the notice about the emergency brake', () => {
    expect(memberSyncLines(result('braked', { created: 2, updated: 19, notDeactivated: 11 })))
      .toEqual([{ kind: 'success', text: '2 neu · 19 aktualisiert' }])
  })

  it('does not present an empty answer from Campai as success', () => {
    expect(memberSyncLines(result('empty')))
      .toEqual([{ kind: 'error', text: 'Campai hat keine Mitglieder geliefert. Es wurde nichts geändert.' }])
  })
})

describe('missingMembersLabel', () => {
  it.each([
    [11, '11 Mitglieder fehlen in Campai und wurden nicht deaktiviert'],
    [1, '1 Mitglied fehlt in Campai und wurde nicht deaktiviert'],
  ])('names the number (%i)', (count, label) => {
    expect(missingMembersLabel(count)).toBe(label)
  })
})

describe('ladvSyncLines', () => {
  const result = (stats: Partial<SyncLadvEventsResult['stats']>): SyncLadvEventsResult => ({
    result: '',
    stats: { synced: 0, updated: 0, cancelled: 0, errors: 0, duration: '1s', ...stats },
  })

  it('shows what changed', () => {
    expect(ladvSyncLines(result({ synced: 12, updated: 3, cancelled: 1 })))
      .toEqual([{ kind: 'success', text: '12 synchronisiert · 3 aktualisiert · 1 abgesagt' }])
  })

  it('shows failed events separately', () => {
    expect(ladvSyncLines(result({ synced: 10, updated: 3, errors: 2 }))).toEqual([
      { kind: 'success', text: '10 synchronisiert · 3 aktualisiert · 0 abgesagt' },
      { kind: 'error', text: '2 Wettkämpfe nicht synchronisiert' },
    ])
  })

  it('shows no success when every event failed', () => {
    expect(ladvSyncLines(result({ errors: 1 }))).toEqual([{ kind: 'error', text: '1 Wettkampf nicht synchronisiert' }])
  })

  it('says so when there is nothing to sync', () => {
    expect(ladvSyncLines(result({}))).toEqual([{ kind: 'success', text: 'Keine kommenden Wettkämpfe aus LADV' }])
  })
})

describe('actionErrorMessage', () => {
  it('shows the message of the server when the source does not answer', () => {
    const error = { statusCode: 502, data: { message: 'Campai ist gerade nicht erreichbar.' } }
    expect(actionErrorMessage(error)).toBe('Campai ist gerade nicht erreichbar.')
  })

  it.each([
    [{ statusCode: 500, data: { message: 'Server Error' } }],
    [{ statusCode: 403, data: { message: 'Forbidden' } }],
    [{ statusCode: 502 }],
  ])('neither shows technical messages nor blames the connection when the server answered (%o)', (error) => {
    expect(actionErrorMessage(error)).toBe('Das hat nicht geklappt. Versuche es später noch einmal.')
  })

  it('points to the connection when no answer came', () => {
    expect(actionErrorMessage(new TypeError('Failed to fetch'))).toBe('Das hat nicht geklappt. Prüfe deine Verbindung und versuche es noch einmal.')
  })
})

describe('avatarCountsLabel', () => {
  it('names only what there is', () => {
    expect(avatarCountsLabel({ loaded: 17, missing: 2, outdated: 1, withoutImage: 0 })).toBe('17 geladen · 2 fehlen · 1 veraltet')
    expect(avatarCountsLabel({ loaded: 17, missing: 1, outdated: 0, withoutImage: 0 })).toBe('17 geladen · 1 fehlt')
    expect(avatarCountsLabel({ loaded: 17, missing: 0, outdated: 0, withoutImage: 3 })).toBe('17 geladen · 3 ohne Bild')
  })
})

describe('avatarRunLines', () => {
  const person = (firstName: string) => ({ id: 1, firstName, lastName: 'Muster', outdated: false })

  it('shows what was loaded and which avatars Campai does not have', () => {
    expect(avatarRunLines({ loaded: [person('A'), person('B')], withoutImage: [person('C')], failed: [] }))
      .toEqual([{ kind: 'success', text: '2 geladen · 1 ohne Bild' }])
  })

  it('names the people whose avatars failed, grouped by reason', () => {
    expect(avatarRunLines({
      loaded: [],
      withoutImage: [],
      failed: [
        { person: person('Anna'), reason: 'Keine Verbindung' },
        { person: person('Bernd'), reason: 'Das Bild lässt sich nicht öffnen' },
        { person: person('Clara'), reason: 'Keine Verbindung' },
      ],
    })).toEqual([
      { kind: 'error', text: 'Keine Verbindung: Anna Muster, Clara Muster' },
      { kind: 'error', text: 'Das Bild lässt sich nicht öffnen: Bernd Muster' },
    ])
  })
})

describe('avatarRunLines with many failures', () => {
  it('names the first ten people and counts the others', () => {
    const failed = Array.from({ length: 12 }, (_, i) => ({
      person: { id: i, firstName: `P${i}`, lastName: null, outdated: false },
      reason: 'Keine Verbindung',
    }))
    expect(avatarRunLines({ loaded: [], withoutImage: [], failed }))
      .toEqual([{ kind: 'error', text: 'Keine Verbindung: P0, P1, P2, P3, P4, P5, P6, P7, P8, P9 und 2 weitere' }])
  })
})

describe('superuser actions', () => {
  it('names members and devices for a test push', () => {
    expect(pushReachLabel({ members: 11, devices: 13 })).toBe('11 Mitglieder auf 13 Geräten')
    expect(pushReachLabel({ members: 1, devices: 1 })).toBe('1 Mitglied auf 1 Gerät')
  })

  it('names the result of a test push, with expired and failed devices only if there are any', () => {
    expect(testPushResultLabel({ subscriptions: 13, users: 11, sent: 13, expired: 0, failed: 0 })).toBe('An 13 von 13 Geräten verschickt')
    expect(testPushResultLabel({ subscriptions: 13, users: 11, sent: 10, expired: 1, failed: 2 }))
      .toBe('An 10 von 13 Geräten verschickt · 1 abgelaufen · 2 fehlgeschlagen')
  })

  it('asks with both numbers before a test push', () => {
    expect(testPushQuestion({ members: 11, devices: 13 })).toBe('11 Mitglieder bekommen sofort eine Test-Benachrichtigung auf 13 Geräten.')
    expect(testPushQuestion({ members: 1, devices: 2 })).toBe('1 Mitglied bekommt sofort eine Test-Benachrichtigung auf 2 Geräten.')
  })

  it('names the events without a comment area', () => {
    expect(eventsWithoutThreadLabel(42)).toBe('42 Events haben noch keinen Kommentarbereich')
    expect(eventsWithoutThreadLabel(1)).toBe('1 Event hat noch keinen Kommentarbereich')
    expect(eventsWithoutThreadLabel(0)).toBe('Alle Events haben einen Kommentarbereich')
  })

  it('names the created comment areas', () => {
    expect(createdThreadsLabel(42)).toBe('42 Kommentarbereiche angelegt')
    expect(createdThreadsLabel(1)).toBe('1 Kommentarbereich angelegt')
  })
})
