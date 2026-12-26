import { describe, expect, it } from 'vitest'
import { clearDrafts, removeDraft, writeDraft } from '~~/shared/utils/form-draft'
import {
  draftKey,
  followSaved,
  freshForm,
  isDraftOutdated,
  readDraft,
  recordInput,
  restoreDraft,
  resumeDraft,
  type DraftForm,
  type ThreadDraft,
} from '~~/shared/utils/threads/thread-draft'
import type { ThreadFormValues } from '~~/shared/utils/threads/thread-form'
import { createStorage } from '../../../../helpers/storage'
import type { Access } from '~~/shared/utils/member/permissions'

const member: Access = { roles: [], isSuperuser: false }
const board: Access = { roles: ['board'], isSuperuser: false }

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

  it('still reads drafts that are already on a device', () => {
    const storage = createStorage({
      'thread-draft:7:new': '{"roomSlug":"social","title":"Spieleabend","body":"","savedAt":"2026-05-08T19:14:00.000Z","base":null}',
      'thread-draft:7:12': '{"roomSlug":"races","title":"Lauf","body":"Neu","savedAt":"2026-05-08T19:14:00.000Z","base":{"title":"Lauf","body":"Alt"}}',
    })
    expect(readDraft(storage, draftKey(7))).toMatchObject({ title: 'Spieleabend', base: null })
    expect(readDraft(storage, draftKey(7, '12'))).toMatchObject({ body: 'Neu', base: { title: 'Lauf', body: 'Alt' } })
  })

  it('keeps drafts apart by member and by edited Beitrag', () => {
    const storage = createStorage()
    writeDraft(storage, draftKey(7), draft)
    expect(readDraft(storage, draftKey(8))).toBeNull()
    expect(readDraft(storage, draftKey(7, '12'))).toBeNull()

    const twelve: ThreadDraft = { ...draft, title: 'Zwölf' }
    const one: ThreadDraft = { ...draft, title: 'Eins' }
    writeDraft(storage, draftKey(7, '12'), twelve)
    writeDraft(storage, draftKey(7, '1'), one)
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
    expect(restoreDraft(draft, empty, member)).toEqual({ roomSlug: 'social', title: 'Spieleabend im Juni', body: 'Hat jemand Lust auf' })
  })

  it('prefers the room of the draft to the filtered one', () => {
    expect(restoreDraft(draft, { ...empty, roomSlug: 'races' }, member)?.roomSlug).toBe('social')
  })

  it('takes the filtered room if the draft has none yet', () => {
    expect(restoreDraft({ ...draft, roomSlug: null }, { ...empty, roomSlug: 'races' }, member)?.roomSlug).toBe('races')
  })

  it('selects no room if the member may no longer write there, not even the filtered one', () => {
    const announcement: ThreadDraft = { ...draft, roomSlug: 'announcements' }
    expect(restoreDraft(announcement, { ...empty, roomSlug: 'races' }, member)?.roomSlug).toBeNull()
    expect(restoreDraft(announcement, empty, board)?.roomSlug).toBe('announcements')
  })

  const saved: ThreadFormValues = { roomSlug: 'announcements', title: 'Sommerfest', body: 'Um 18 Uhr' }
  const edit: ThreadDraft = { ...draft, title: 'Sommerfest', body: 'Um 19 Uhr', base: { title: 'Sommerfest', body: 'Um 18 Uhr' } }

  it('leaves the room of an existing Beitrag as it is', () => {
    expect(restoreDraft(edit, saved, member)).toEqual({ roomSlug: 'announcements', title: 'Sommerfest', body: 'Um 19 Uhr' })
  })

  it('has nothing to restore once the Beitrag says the same', () => {
    expect(restoreDraft(edit, { ...saved, body: 'Um 19 Uhr' }, board)).toBeNull()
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

describe('the form while a Beitrag is edited', () => {
  const now = new Date('2026-05-08T19:14:00Z')
  const saved: ThreadFormValues = { roomSlug: 'social', title: 'Sommerfest', body: 'Um 18 Uhr' }
  const newer: ThreadFormValues = { ...saved, body: 'Um 17 Uhr' }
  const typed = (body: string): DraftForm => ({ ...freshForm(saved), values: { ...saved, body } })

  it('starts with the saved version', () => {
    expect(freshForm(saved)).toEqual({ values: saved, base: { title: 'Sommerfest', body: 'Um 18 Uhr' }, shownAt: null })
  })

  it('takes the saved version as soon as it is loaded', () => {
    const empty: DraftForm = { values: { roomSlug: null, title: '', body: '' }, base: null, shownAt: null }
    expect(followSaved(empty, saved, now)).toEqual(freshForm(saved))
  })

  it('follows a newer version as long as nothing was typed', () => {
    expect(followSaved(freshForm(saved), newer, now)).toEqual(freshForm(newer))
  })

  it('takes the newer version if it says what was typed', () => {
    expect(followSaved(typed('Um 17 Uhr '), newer, now)).toEqual(freshForm(newer))
  })

  it('keeps the input if the Beitrag changed underneath, and knows it is outdated', () => {
    const form = followSaved(typed('Um 19 Uhr'), newer, now)
    expect(form.values.body).toBe('Um 19 Uhr')
    expect(form.shownAt).toBe('2026-05-08T19:14:00.000Z')
    expect(isDraftOutdated(form.base, newer)).toBe(true)
  })

  it('keeps the time of a draft that was already shown', () => {
    const shownAt = '2026-05-07T08:00:00.000Z'
    expect(followSaved({ ...typed('Um 19 Uhr'), shownAt }, newer, now).shownAt).toBe(shownAt)
  })

  it('leaves the input alone when the same version is loaded again', () => {
    expect(followSaved(typed('Um 19 Uhr'), { ...saved }, now)).toEqual(typed('Um 19 Uhr'))
  })

  it('resumes a draft with its time and the version it started from', () => {
    const edit: ThreadDraft = { ...draft, title: 'Sommerfest', body: 'Um 19 Uhr', base: { title: 'Sommerfest', body: 'Um 18 Uhr' } }
    expect(resumeDraft(freshForm(newer), edit, newer, member)).toEqual({
      values: { roomSlug: 'social', title: 'Sommerfest', body: 'Um 19 Uhr' },
      base: { title: 'Sommerfest', body: 'Um 18 Uhr' },
      shownAt: edit.savedAt,
    })
  })

  it('stays as it is if the draft says nothing new', () => {
    const edit: ThreadDraft = { ...draft, ...newer, base: { title: 'Sommerfest', body: 'Um 18 Uhr' } }
    expect(resumeDraft(freshForm(newer), edit, newer, member)).toEqual(freshForm(newer))
  })

  it('stores every input together with the version it started from', () => {
    expect(recordInput(typed('Um 19 Uhr'), newer, { isNew: false, now }).draft).toEqual({
      roomSlug: 'social',
      title: 'Sommerfest',
      body: 'Um 19 Uhr',
      savedAt: '2026-05-08T19:14:00.000Z',
      base: { title: 'Sommerfest', body: 'Um 18 Uhr' },
    })
  })

  it('needs no draft once the input says the same as the saved version, and is up to date again', () => {
    const { form, draft: stored } = recordInput(typed('Um 17 Uhr'), newer, { isNew: false, now })
    expect(stored).toBeNull()
    expect(isDraftOutdated(form.base, newer)).toBe(false)
  })

  it('stores a new Beitrag without such a version, and a room alone not at all', () => {
    const empty: ThreadFormValues = { roomSlug: null, title: '', body: '' }
    const form = freshForm(empty)
    expect(recordInput({ ...form, values: { ...empty, title: 'Lauf' } }, empty, { isNew: true, now }).draft)
      .toEqual({ roomSlug: null, title: 'Lauf', body: '', savedAt: '2026-05-08T19:14:00.000Z', base: null })
    expect(recordInput({ ...form, values: { ...empty, roomSlug: 'races' } }, empty, { isNew: true, now }).draft).toBeNull()
  })
})
