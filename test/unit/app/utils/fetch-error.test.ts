import { describe, expect, it } from 'vitest'
import { adminRegistrationErrorMessage, answerErrorMessage, fetchErrorMessage, registrationErrorMessage } from '~~/app/utils/fetch-error'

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

  it('translates error codes of the events module', () => {
    expect(fetchErrorMessage({ data: { message: 'date_in_past' } })).toBe('Das Datum liegt in der Vergangenheit.')
    expect(fetchErrorMessage({ data: { message: 'date_required' } })).toBe('Das Event braucht ein Datum.')
    expect(fetchErrorMessage({ data: { message: 'invalid_times' } })).toBe('Das Ende muss am selben Tag nach dem Start liegen.')
    expect(fetchErrorMessage({ data: { message: 'invalid_last_day' } })).toBe('Der letzte Tag muss nach dem ersten liegen.')
    expect(fetchErrorMessage({ data: { message: 'last_day_with_times' } })).toBe('Ein mehrtägiges Event hat keine Uhrzeiten.')
    expect(fetchErrorMessage({ data: { message: 'priority_not_allowed' } })).toBe('Die Priorität können nur Coaches setzen.')
    expect(fetchErrorMessage({ data: { message: 'event_not_found' } })).toBe('Dieses Event wurde nicht gefunden.')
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

  it('translates error codes of the registration module', () => {
    expect(registrationErrorMessage(rejected('deadline_expired'), 'Fallback')).toBe('Die Meldefrist ist inzwischen abgelaufen.')
    expect(registrationErrorMessage(rejected('no_ladv_startpass'), 'Fallback'))
      .toBe('Du hast keinen gültigen LADV-Startpass. Wende dich an den Vorstand.')
  })

  it('shows the message of the registration lock', () => {
    const message = 'Das Event wurde abgesagt. Anmelden und Ändern ist nicht mehr möglich.'
    expect(registrationErrorMessage(rejected(message), 'Fallback')).toBe(message)
  })

  it('falls back for technical messages and when there is no response', () => {
    expect(registrationErrorMessage(rejected('Statusübergang von \'canceled\' zu \'canceled\' nicht erlaubt'), 'Fallback')).toBe('Fallback')
    expect(registrationErrorMessage(rejected('constructor'), 'Fallback')).toBe('Fallback')
    expect(registrationErrorMessage(new Error('fetch failed'), 'Fallback')).toBe('Fallback')
  })
})

describe('answerErrorMessage', () => {
  it('does not claim a registration when there already is some answer, which may be a no', () => {
    expect(answerErrorMessage({ data: { message: 'already_registered' } }))
      .toBe('Für dich gibt es schon eine Antwort. Tippe noch einmal, um sie zu ändern.')
  })

  it('explains other rejections like everywhere else', () => {
    expect(answerErrorMessage({ data: { message: 'deadline_expired' } })).toBe('Die Meldefrist ist inzwischen abgelaufen.')
    expect(answerErrorMessage(new Error('fetch failed'))).toBe('Deine Antwort wurde nicht gespeichert')
  })
})

describe('adminRegistrationErrorMessage', () => {
  const rejected = (message: string) => ({ data: { message } })

  it('names the member instead of addressing the admin', () => {
    expect(adminRegistrationErrorMessage(rejected('already_registered'), 'Kim Albers')).toBe('Kim Albers ist schon angemeldet.')
    expect(adminRegistrationErrorMessage(rejected('no_ladv_startpass'), 'Kim Albers')).toBe('Kim Albers hat keinen LADV-Startpass.')
    expect(adminRegistrationErrorMessage(rejected('inactive_member'), 'Kim Albers')).toBe('Kim Albers ist kein aktives Mitglied.')
  })

  it('says that nobody can be registered for a canceled event', () => {
    const lock = 'Das Event wurde abgesagt. Anmelden und Ändern ist nicht mehr möglich.'
    expect(adminRegistrationErrorMessage(rejected(lock), 'Kim')).toBe('Das Event wurde abgesagt. Neu anmelden ist nicht mehr möglich.')
  })

  it('falls back for technical messages and when there is no response', () => {
    const fallback = 'Die Anmeldung hat nicht geklappt. Versuche es noch einmal.'
    expect(adminRegistrationErrorMessage(rejected('constructor'), 'Kim')).toBe(fallback)
    expect(adminRegistrationErrorMessage(new Error('fetch failed'), 'Kim')).toBe(fallback)
    expect(adminRegistrationErrorMessage(new Error('fetch failed'), 'Kim', 'Eigener Text')).toBe('Eigener Text')
  })
})
