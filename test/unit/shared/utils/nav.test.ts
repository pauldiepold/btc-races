import { describe, expect, it } from 'vitest'
import { activeNavTab } from '~~/shared/utils/nav'

describe('activeNavTab', () => {
  it.each([
    ['/', 'events'],
    ['/wrnk', 'events'],
    ['/wrnk/kommentare', 'events'],
    ['/events/neu', 'events'],
    ['/events/vergangen', 'events'],
    ['/events/ladv-importieren', 'events'],
    ['/events/wrnk/bearbeiten', 'events'],
    ['/beitraege', 'beitraege'],
    ['/beitraege/7', 'beitraege'],
    ['/wrnk/', 'events'],
    ['/anmeldungen', 'anmeldungen'],
    ['/anmeldungen/vergangen', 'anmeldungen'],
    ['/profil', 'profil'],
    ['/profil/benachrichtigungen', 'profil'],
    ['/admin', 'profil'],
    ['/admin/ladv-todos', 'profil'],
    ['/admin/mitglieder', 'profil'],
    ['/admin/versand', 'profil'],
    ['/admin/system', 'profil'],
    ['/superuser', 'profil'],
    ['/superuser/members', 'profil'],
    ['/installieren', 'profil'],
  ])('%s → %s', (path, tab) => {
    expect(activeNavTab(path)).toBe(tab)
  })

  it.each(['/login', '/login/abgelaufen', '/link-gesendet', '/anmeldung-bestaetigt', '/a/b/c'])('%s → kein Tab', (path) => {
    expect(activeNavTab(path)).toBeNull()
  })

  it('ignoriert Trailing Slash, Query und Hash', () => {
    expect(activeNavTab('/beitraege/?x=1#a')).toBe('beitraege')
    expect(activeNavTab('/profil/')).toBe('profil')
  })

  it('verwechselt Präfixe nicht', () => {
    // kein reserviertes Segment → wie jedes einzelne Segment: Event-Detail
    expect(activeNavTab('/beitraegefoo')).toBe('events')
    expect(activeNavTab('/beitraege-foo/x')).toBeNull()
  })
})
