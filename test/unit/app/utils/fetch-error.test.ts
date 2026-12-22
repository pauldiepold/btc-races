import { describe, expect, it } from 'vitest'
import { fetchErrorMessage, registrationErrorMessage } from '~~/app/utils/fetch-error'

describe('fetchErrorMessage', () => {
  it('nutzt data.message der Server-Antwort statt der rohen $fetch-Message', () => {
    const err = Object.assign(new Error('[POST] "/api/x": 422 Unprocessable'), {
      data: { statusMessage: 'Titel ist erforderlich', message: 'Titel ist erforderlich' },
    })
    expect(fetchErrorMessage(err)).toBe('Titel ist erforderlich')
  })

  it('fällt auf data.statusMessage zurück', () => {
    expect(fetchErrorMessage({ data: { statusMessage: 'Nicht erlaubt' } })).toBe('Nicht erlaubt')
  })

  it('übersetzt bekannte Thread-Fehlercodes ins Deutsche', () => {
    expect(fetchErrorMessage({ data: { statusMessage: 'comment_too_long' } }))
      .toBe('Der Kommentar ist zu lang.')
    expect(fetchErrorMessage({ data: { message: 'thread_deleted' } }))
      .toBe('Dieser Beitrag wurde gelöscht.')
  })

  it('nutzt das Fallback, wenn keine Server-Meldung vorhanden ist (Netzwerkfehler)', () => {
    expect(fetchErrorMessage(new Error('fetch failed'))).toBe('Ein Fehler ist aufgetreten.')
    expect(fetchErrorMessage(null)).toBe('Ein Fehler ist aufgetreten.')
    expect(fetchErrorMessage({ data: {} }, 'Eigener Text')).toBe('Eigener Text')
  })

  it('ignoriert leere Meldungen', () => {
    expect(fetchErrorMessage({ data: { statusMessage: '  ' } })).toBe('Ein Fehler ist aufgetreten.')
  })
})

describe('registrationErrorMessage', () => {
  const rejected = (message: string) => ({ data: { message } })

  it('übersetzt Fehlercodes des Anmelde-Moduls', () => {
    expect(registrationErrorMessage(rejected('deadline_expired'), 'Fallback')).toBe('Die Meldefrist ist inzwischen abgelaufen.')
    expect(registrationErrorMessage(rejected('no_ladv_startpass'), 'Fallback'))
      .toBe('Du hast keinen gültigen LADV-Startpass. Wende dich an den Vorstand.')
  })

  it('zeigt die Meldung der Anmelde-Sperre', () => {
    const message = 'Das Event wurde abgesagt. Anmelden und Ändern ist nicht mehr möglich.'
    expect(registrationErrorMessage(rejected(message), 'Fallback')).toBe(message)
  })

  it('zeigt bei technischen Meldungen und ohne Antwort das Fallback', () => {
    expect(registrationErrorMessage(rejected('Statusübergang von \'canceled\' zu \'canceled\' nicht erlaubt'), 'Fallback')).toBe('Fallback')
    expect(registrationErrorMessage(rejected('constructor'), 'Fallback')).toBe('Fallback')
    expect(registrationErrorMessage(new Error('fetch failed'), 'Fallback')).toBe('Fallback')
  })
})
