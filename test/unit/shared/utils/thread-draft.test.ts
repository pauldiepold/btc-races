import { describe, expect, it } from 'vitest'
import { clearDrafts, draftKey, draftLabel, isDraftOutdated, readDraft, removeDraft, restoreDraft, writeDraft, type ThreadDraft } from '~~/shared/utils/thread-draft'
import type { ThreadFormValues } from '~~/shared/utils/thread-form'

/** Wie `localStorage`, ohne Browser. */
function createStorage(entries: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(entries))
  return {
    get length() {
      return map.size
    },
    key: index => [...map.keys()][index] ?? null,
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: key => void map.delete(key),
    clear: () => map.clear(),
  }
}

const draft: ThreadDraft = {
  savedAt: '2026-05-08T19:14:00.000Z',
  roomSlug: 'social',
  title: 'Spieleabend im Juni',
  body: 'Hat jemand Lust auf',
  base: null,
}

describe('writing and reading a draft', () => {
  it('finds the draft again', () => {
    const storage = createStorage()
    expect(writeDraft(storage, draftKey(7), draft)).toBe(true)
    expect(readDraft(storage, draftKey(7))).toEqual(draft)
  })

  it('keeps drafts apart by member and by edited Beitrag', () => {
    const storage = createStorage()
    writeDraft(storage, draftKey(7), draft)
    expect(readDraft(storage, draftKey(8))).toBeNull()
    expect(readDraft(storage, draftKey(7, '12'))).toBeNull()

    writeDraft(storage, draftKey(7, '12'), { ...draft, title: 'Zwölf' })
    writeDraft(storage, draftKey(7, '1'), { ...draft, title: 'Eins' })
    expect(readDraft(storage, draftKey(7, '12'))?.title).toBe('Zwölf')
    expect(readDraft(storage, draftKey(7, '1'))?.title).toBe('Eins')
    expect(readDraft(storage, draftKey(7))).toEqual(draft)
  })

  it.each([
    ['broken JSON', '{"title":"Spiele'],
    ['nothing', 'null'],
    ['a list', '[]'],
    ['a missing text', JSON.stringify({ ...draft, body: undefined })],
    ['a title that is no text', JSON.stringify({ ...draft, title: 5 })],
    ['an unknown time', JSON.stringify({ ...draft, savedAt: 'gestern' })],
    ['a broken base', JSON.stringify({ ...draft, base: { title: 'Alt' } })],
  ])('ignores an unreadable draft: %s', (_, stored) => {
    expect(readDraft(createStorage({ [draftKey(7)]: stored }), draftKey(7))).toBeNull()
  })

  it('keeps the text of a draft whose room no longer exists', () => {
    const storage = createStorage({ [draftKey(7)]: JSON.stringify({ ...draft, roomSlug: 'keller' }) })
    expect(readDraft(storage, draftKey(7))).toEqual({ ...draft, roomSlug: null })
  })

  it('says so when the device has no space left', () => {
    const full = { ...createStorage(), setItem: () => {
      throw new Error('QuotaExceededError')
    } }
    expect(writeDraft(full, draftKey(7), draft)).toBe(false)
  })
})

describe('removing drafts', () => {
  it('removes a single draft', () => {
    const storage = createStorage()
    writeDraft(storage, draftKey(7), draft)
    writeDraft(storage, draftKey(7, '12'), draft)
    removeDraft(storage, draftKey(7))
    expect(readDraft(storage, draftKey(7))).toBeNull()
    expect(readDraft(storage, draftKey(7, '12'))).toEqual(draft)
  })

  it('clears all drafts on the device and nothing else', () => {
    const storage = createStorage({ 'nuxt-color-mode': 'dark' })
    const keys = [draftKey(7), draftKey(7, '12'), draftKey(7, '13'), draftKey(8)]
    for (const key of keys) writeDraft(storage, key, draft)
    clearDrafts(storage)
    expect(keys.map(key => readDraft(storage, key))).toEqual([null, null, null, null])
    expect(storage.getItem('nuxt-color-mode')).toBe('dark')
  })
})

describe('restoreDraft', () => {
  const empty: ThreadFormValues = { roomSlug: null, title: '', body: '' }

  it('puts room, title and text back', () => {
    expect(restoreDraft(draft, empty, 'member')).toEqual({ roomSlug: 'social', title: 'Spieleabend im Juni', body: 'Hat jemand Lust auf' })
  })

  it('prefers the room of the draft to the filtered one', () => {
    expect(restoreDraft(draft, { ...empty, roomSlug: 'races' }, 'member')?.roomSlug).toBe('social')
  })

  it('takes the filtered room if the draft has none yet', () => {
    expect(restoreDraft({ ...draft, roomSlug: null }, { ...empty, roomSlug: 'races' }, 'member')?.roomSlug).toBe('races')
  })

  it('selects no room if the member may no longer write there, not even the filtered one', () => {
    const announcement: ThreadDraft = { ...draft, roomSlug: 'announcements' }
    expect(restoreDraft(announcement, { ...empty, roomSlug: 'races' }, 'member')?.roomSlug).toBeNull()
    expect(restoreDraft(announcement, empty, 'admin')?.roomSlug).toBe('announcements')
  })

  const saved: ThreadFormValues = { roomSlug: 'announcements', title: 'Sommerfest', body: 'Um 18 Uhr' }
  const edit: ThreadDraft = { ...draft, title: 'Sommerfest', body: 'Um 19 Uhr', base: { title: 'Sommerfest', body: 'Um 18 Uhr' } }

  it('leaves the room of an existing Beitrag as it is', () => {
    expect(restoreDraft(edit, saved, 'member')).toEqual({ roomSlug: 'announcements', title: 'Sommerfest', body: 'Um 19 Uhr' })
  })

  it('has nothing to restore once the Beitrag says the same', () => {
    expect(restoreDraft(edit, { ...saved, body: 'Um 19 Uhr' }, 'admin')).toBeNull()
  })
})

describe('isDraftOutdated', () => {
  const base = { title: 'Sommerfest', body: 'Um 18 Uhr' }

  it('notices that title or text changed since the draft', () => {
    expect(isDraftOutdated(base, { title: 'Sommerfest', body: 'Um 17 Uhr' })).toBe(true)
    expect(isDraftOutdated(base, { title: 'Sommerfest 2026', body: 'Um 18 Uhr' })).toBe(true)
  })

  it('is fine with the version the draft started from', () => {
    expect(isDraftOutdated(base, { ...base })).toBe(false)
  })

  it('never applies to a new Beitrag', () => {
    expect(isDraftOutdated(null, { title: '', body: '' })).toBe(false)
  })
})

describe('draftLabel', () => {
  // 8. Mai 2026, 23:30 in Berlin
  const now = new Date('2026-05-08T21:30:00Z')

  it.each([
    ['2026-05-08T07:05:00Z', 'Entwurf von heute, 09:05'],
    ['2026-05-07T22:00:00Z', 'Entwurf von heute, 00:00'],
    ['2026-05-07T19:14:00Z', 'Entwurf von gestern, 21:14'],
    ['2026-05-05T19:14:00Z', 'Entwurf vom 5. Mai, 21:14'],
    ['2025-12-31T17:20:00Z', 'Entwurf vom 31. Dezember 2025, 18:20'],
  ])('%s → %s', (savedAt, label) => {
    expect(draftLabel(savedAt, now)).toBe(label)
  })
})
