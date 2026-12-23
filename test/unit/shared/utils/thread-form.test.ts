import { describe, expect, it } from 'vitest'
import { ROOM_SLUGS } from '~~/shared/types/threads'
import { parseThreadFilter } from '~~/shared/utils/thread-filter'
import { preselectedRoom, threadFormAction, writableRooms, writeThreadPath, type ThreadFormValues } from '~~/shared/utils/thread-form'

const complete: ThreadFormValues = { roomSlug: 'races', title: 'Parklauf Nord', body: 'Wer fährt mit?' }
const action = (values: Partial<ThreadFormValues>, saved?: { title: string, body: string }) =>
  threadFormAction({ ...complete, ...values }, saved)

describe('threadFormAction', () => {
  it('names the first thing that is missing', () => {
    expect(action({ roomSlug: null, title: '', body: '' })).toEqual({ label: 'Wähle einen Raum', disabled: true })
    expect(action({ title: '', body: '' })).toEqual({ label: 'Titel fehlt', disabled: true })
    expect(action({ body: '' })).toEqual({ label: 'Text fehlt', disabled: true })
  })

  it('treats blank input as missing', () => {
    expect(action({ title: '  ' }).label).toBe('Titel fehlt')
    expect(action({ body: ' \n ' }).label).toBe('Text fehlt')
  })

  it('says by how much the text is too long, not counting blanks around it', () => {
    expect(action({ body: 'a'.repeat(5120) })).toEqual({ label: 'Text ist 120 Zeichen zu lang', disabled: true })
    expect(action({ body: `${'a'.repeat(5000)}\n\n` })).toEqual({ label: 'Veröffentlichen', disabled: false })
  })

  it('publishes a complete Beitrag, an Ankündigung to everyone', () => {
    expect(action({})).toEqual({ label: 'Veröffentlichen', disabled: false })
    expect(action({ roomSlug: 'announcements' })).toEqual({ label: 'An alle veröffentlichen', disabled: false })
  })

  it('saves an existing Beitrag only once something changed', () => {
    const saved = { title: complete.title, body: complete.body }
    expect(action({}, saved)).toEqual({ label: 'Änderungen speichern', disabled: true })
    expect(action({ title: `${complete.title} ` }, saved)).toEqual({ label: 'Änderungen speichern', disabled: true })
    expect(action({ body: 'Zwei Plätze frei.' }, saved)).toEqual({ label: 'Änderungen speichern', disabled: false })
    expect(action({ roomSlug: 'announcements', title: 'Sommerfest' }, saved)).toEqual({ label: 'Änderungen speichern', disabled: false })
    expect(action({ title: '' }, saved)).toEqual({ label: 'Titel fehlt', disabled: true })
  })
})

describe('writableRooms', () => {
  const slugs = (role: 'member' | 'admin' | 'superuser' | undefined) => writableRooms(role).map(room => room.slug)

  it('leaves out Ankündigungen for members', () => {
    expect(slugs('member')).toEqual(['training', 'team', 'races', 'social'])
  })

  it('includes Ankündigungen for admins and superusers', () => {
    expect(slugs('admin')).toEqual(['announcements', 'training', 'team', 'races', 'social'])
    expect(slugs('superuser')).toEqual(['announcements', 'training', 'team', 'races', 'social'])
  })

  it('offers nothing without a session', () => {
    expect(slugs(undefined)).toEqual([])
  })
})

describe('preselectedRoom', () => {
  it('takes the filtered room if the member may write there', () => {
    expect(preselectedRoom('social', 'member')).toBe('social')
    expect(preselectedRoom('announcements', 'admin')).toBe('announcements')
  })

  it('selects nothing in a room the member may not write in', () => {
    expect(preselectedRoom('announcements', 'member')).toBeNull()
  })

  it('selects nothing without a filter, not even for admins', () => {
    expect(preselectedRoom(null, 'member')).toBeNull()
    expect(preselectedRoom(null, 'admin')).toBeNull()
  })
})

describe('writeThreadPath', () => {
  it('leads to the empty page without a room', () => {
    expect(writeThreadPath(null)).toBe('/beitraege/neu')
  })

  it('names the room like the list does', () => {
    expect(writeThreadPath('training')).toBe('/beitraege/neu?raum=training')
    expect(writeThreadPath('announcements')).toBe('/beitraege/neu?raum=ankuendigungen')
  })

  it.each(ROOM_SLUGS)('keeps %s readable for the page', (room) => {
    const { searchParams } = new URL(writeThreadPath(room), 'https://example.org')
    expect(parseThreadFilter(Object.fromEntries(searchParams)).room).toBe(room)
  })
})
