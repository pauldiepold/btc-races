import { describe, it, expect } from 'vitest'
import { isSamePath, resolveBackLink } from '../../../../shared/utils/back-link'

const eventFallback = { to: '/', label: 'Events' }
const postFallback = { to: '/beitraege', label: 'Beiträge' }

describe('resolveBackLink – In-App-Vorgänger', () => {
  it.each([
    ['/beitraege', 'Beiträge'],
    ['/anmeldungen', 'Meine Anmeldungen'],
    ['/anmeldungen/vergangen', 'Vergangene Anmeldungen'],
    ['/anmeldungen/vergangen?art=training', 'Vergangene Anmeldungen'],
    ['/', 'Events'],
    ['/events/vergangen', 'Vergangene Events'],
    ['/profil', 'Profil'],
    ['/abc123', 'Zurück zum Event'],
    ['/beitraege/42', 'Zurück zum Beitrag'],
    ['/beitraege/neu?raum=training', 'Neuer Beitrag'],
    ['/beitraege/42/bearbeiten', 'Beitrag bearbeiten'],
    ['/abc123/kommentare', 'Zurück zu den Kommentaren'],
    ['/admin/ladv-todos', 'LADV-Todos'],
    ['/admin/mitglieder?suche=anna', 'Mitglieder'],
    ['/admin/orte', 'Orte'],
    ['/admin/versand', 'Versand'],
    ['/admin/system', 'System'],
  ])('Vorgänger %s → History-Zurück mit Label „%s“', (previous, label) => {
    expect(resolveBackLink({ previous, current: '/xyz789', fallback: eventFallback }))
      .toEqual({ kind: 'history', label })
  })

  it('ignoriert Query und Hash bei der Zuordnung (Event-Liste mit Filtern)', () => {
    expect(resolveBackLink({ previous: '/?type=competition#top', current: '/xyz789', fallback: postFallback }))
      .toEqual({ kind: 'history', label: 'Events' })
    expect(resolveBackLink({ previous: '/events/vergangen?art=training&suche=bahn', current: '/xyz789', fallback: eventFallback }))
      .toEqual({ kind: 'history', label: 'Vergangene Events' })
  })
})

describe('resolveBackLink – Vergangene Events', () => {
  const current = '/events/vergangen'

  it('von der gefilterten Startseite kommend → History-Zurück dorthin', () => {
    expect(resolveBackLink({ previous: '/?art=training', current, fallback: eventFallback }))
      .toEqual({ kind: 'history', label: 'Events' })
  })

  it('Direkteinstieg → Startseite', () => {
    expect(resolveBackLink({ previous: null, current, fallback: eventFallback }))
      .toEqual({ kind: 'fallback', to: '/', label: 'Events' })
  })
})

describe('resolveBackLink – Vergangene Anmeldungen', () => {
  const current = '/anmeldungen/vergangen'
  const fallback = { to: '/anmeldungen', label: 'Meine Anmeldungen' }

  it('von den gefilterten kommenden Anmeldungen → History-Zurück dorthin', () => {
    expect(resolveBackLink({ previous: '/anmeldungen?art=training', current, fallback }))
      .toEqual({ kind: 'history', label: 'Meine Anmeldungen' })
  })

  it('Direkteinstieg → Meine Anmeldungen', () => {
    expect(resolveBackLink({ previous: null, current, fallback }))
      .toEqual({ kind: 'fallback', to: '/anmeldungen', label: 'Meine Anmeldungen' })
  })
})

describe('resolveBackLink – Fallback', () => {
  it('ohne Vorgänger → Sprung zum Fallback mit dessen Label', () => {
    expect(resolveBackLink({ previous: null, current: '/xyz789', fallback: eventFallback }))
      .toEqual({ kind: 'fallback', to: '/', label: 'Events' })
    expect(resolveBackLink({ previous: undefined, current: '/beitraege/1', fallback: postFallback }))
      .toEqual({ kind: 'fallback', to: '/beitraege', label: 'Beiträge' })
  })

  it('Event bearbeiten ohne Vorgänger → Event', () => {
    const fallback = { to: '/xyz789', label: 'Zurück zum Event' }
    expect(resolveBackLink({ previous: null, current: '/xyz789/bearbeiten', fallback }))
      .toEqual({ kind: 'fallback', to: '/xyz789', label: 'Zurück zum Event' })
  })

  it('Vorgänger außerhalb der App → Fallback', () => {
    for (const previous of ['https://example.com/x', '//evil.com', 'mailto:a@b.de']) {
      expect(resolveBackLink({ previous, current: '/xyz789', fallback: eventFallback }).kind).toBe('fallback')
    }
  })

  it('identischer Vorgänger → Fallback', () => {
    expect(resolveBackLink({ previous: '/xyz789?a=1', current: '/xyz789', fallback: eventFallback }).kind).toBe('fallback')
  })

  it('unbekannter Vorgänger (z. B. Login, alte Admin-Adresse, Bearbeiten) → Fallback', () => {
    for (const previous of ['/login', '/login/abgelaufen', '/admin', '/admin/sync', '/admin/mitglieder/7', '/superuser/members', '/xyz789/bearbeiten', '/events/neu', '/events/vergangen/x', '/anmeldungen/x']) {
      expect(resolveBackLink({ previous, current: '/abc123', fallback: eventFallback }).kind).toBe('fallback')
    }
  })
})

describe('resolveBackLink – Startseite mit Ziel nach dem Login', () => {
  const input = { previous: '/?redirect=%2Fxyz789', current: '/xyz789', fallback: eventFallback }

  it('eingeloggt → Fallback, denn dort ginge es gleich wieder zum Ziel', () => {
    expect(resolveBackLink({ ...input, loggedIn: true })).toEqual({ kind: 'fallback', to: '/', label: 'Events' })
  })

  it('als Gast → History-Zurück dorthin', () => {
    expect(resolveBackLink({ ...input, loggedIn: false })).toEqual({ kind: 'history', label: 'Events' })
  })
})

describe('resolveBackLink – Verwaltung', () => {
  const fallback = { to: '/profil', label: 'Profil' }

  it('Direkteinstieg → Profil', () => {
    expect(resolveBackLink({ previous: null, current: '/admin/system', fallback }))
      .toEqual({ kind: 'fallback', to: '/profil', label: 'Profil' })
  })

  it('aus dem Profil kommend → History-Zurück dorthin', () => {
    expect(resolveBackLink({ previous: '/profil', current: '/admin/versand', fallback }))
      .toEqual({ kind: 'history', label: 'Profil' })
  })
})

describe('resolveBackLink – Kommentar-Seite', () => {
  const chatFallback = { to: '/xyz789', label: 'Zurück zum Event' }
  const current = '/xyz789/kommentare'

  it('Direkteinstieg (Benachrichtigung) → Event', () => {
    expect(resolveBackLink({ previous: null, current, fallback: chatFallback }))
      .toEqual({ kind: 'fallback', to: '/xyz789', label: 'Zurück zum Event' })
  })

  it('vom Event kommend → History-Zurück zum Event', () => {
    expect(resolveBackLink({ previous: '/xyz789', current, fallback: chatFallback }))
      .toEqual({ kind: 'history', label: 'Zurück zum Event' })
  })

  it('aus der Beitrags-Liste kommend → dorthin zurück', () => {
    expect(resolveBackLink({ previous: '/beitraege', current, fallback: chatFallback }))
      .toEqual({ kind: 'history', label: 'Beiträge' })
  })

  it('Event, erreicht aus den eigenen Kommentaren → eine Ebene höher statt im Kreis', () => {
    expect(resolveBackLink({ previous: '/xyz789/kommentare', current: '/xyz789', fallback: eventFallback }))
      .toEqual({ kind: 'fallback', to: '/', label: 'Events' })
  })
})

describe('resolveBackLink – Neuer Beitrag', () => {
  const current = '/beitraege/neu'

  it('aus der gefilterten Liste kommend → dorthin zurück', () => {
    expect(resolveBackLink({ previous: '/beitraege?raum=training', current, fallback: postFallback }))
      .toEqual({ kind: 'history', label: 'Beiträge' })
  })

  it('Direkteinstieg → Liste', () => {
    expect(resolveBackLink({ previous: null, current, fallback: postFallback }))
      .toEqual({ kind: 'fallback', to: '/beitraege', label: 'Beiträge' })
  })
})

describe('resolveBackLink – Beitrag bearbeiten', () => {
  const postLink = { to: '/beitraege/42', label: 'Zurück zum Beitrag' }

  it('vom Beitrag kommend → dorthin zurück', () => {
    expect(resolveBackLink({ previous: '/beitraege/42#neueste', current: '/beitraege/42/bearbeiten', fallback: postLink }))
      .toEqual({ kind: 'history', label: 'Zurück zum Beitrag' })
  })

  it('Beitrag, erreicht aus dem eigenen Bearbeiten → Liste statt im Kreis', () => {
    expect(resolveBackLink({ previous: '/beitraege/42/bearbeiten', current: '/beitraege/42', fallback: postFallback }))
      .toEqual({ kind: 'fallback', to: '/beitraege', label: 'Beiträge' })
  })
})

describe('isSamePath', () => {
  it('vergleicht nur den Pfad (ohne Query/Hash)', () => {
    expect(isSamePath('/wrnk?a=1#kommentare', '/wrnk')).toBe(true)
    expect(isSamePath('/wrnk', '/wrnk')).toBe(true)
  })

  it('false bei anderem Pfad oder fehlendem Wert', () => {
    expect(isSamePath('/', '/wrnk')).toBe(false)
    expect(isSamePath('/events/wrnk/bearbeiten', '/wrnk')).toBe(false)
    expect(isSamePath(null, '/wrnk')).toBe(false)
    expect(isSamePath(undefined, '/wrnk')).toBe(false)
  })
})
