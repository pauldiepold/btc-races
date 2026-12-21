import { describe, expect, it } from 'vitest'
import { fetchErrorMessage } from '~~/app/utils/fetch-error'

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
    expect(fetchErrorMessage({ data: { message: 'pin_limit_reached' } }))
      .toBe('Es können maximal 3 Kommentare angeheftet werden.')
    expect(fetchErrorMessage({ data: { statusMessage: 'thread_deleted' } }))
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
