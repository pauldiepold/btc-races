import { describe, expect, it } from 'vitest'
import { coachActionPushBody, coachActionSentence, coachActionTitle, type CoachAction } from '~~/shared/utils/notification/coach-action'

describe('what a coach did', () => {
  it.each<[CoachAction, string, string, string]>([
    ['registered', 'Du bist angemeldet', 'Lena C. hat dich angemeldet.', 'Lena C. hat dich für „Sportfest“ angemeldet.'],
    ['canceled', 'Du bist abgemeldet', 'Lena C. hat dich abgemeldet.', 'Lena C. hat dich von „Sportfest“ abgemeldet.'],
    ['maybe', '„Vielleicht“ eingetragen', 'Lena C. hat für dich „Vielleicht“ eingetragen.', 'Lena C. hat für dich bei „Sportfest“ „Vielleicht“ eingetragen.'],
    ['no', '„Nein“ eingetragen', 'Lena C. hat für dich „Nein“ eingetragen.', 'Lena C. hat für dich bei „Sportfest“ „Nein“ eingetragen.'],
    ['note', 'Notiz geändert', 'Lena C. hat die Notiz zu deiner Anmeldung geändert.', 'Lena C. hat die Notiz zu deiner Anmeldung für „Sportfest“ geändert.'],
    ['reported', 'In LADV gemeldet', 'Lena C. hat dich in LADV gemeldet.', 'Lena C. hat dich für „Sportfest“ in LADV gemeldet.'],
    ['registered_and_reported', 'Angemeldet und in LADV gemeldet', 'Lena C. hat dich angemeldet und in LADV gemeldet.', 'Lena C. hat dich für „Sportfest“ angemeldet und in LADV gemeldet.'],
    ['withdrawn', 'LADV-Meldung zurückgezogen', 'Lena C. hat deine LADV-Meldung zurückgezogen.', 'Lena C. hat deine LADV-Meldung für „Sportfest“ zurückgezogen.'],
    ['canceled_and_withdrawn', 'Abgemeldet, auch in LADV', 'Lena C. hat dich abgemeldet und deine LADV-Meldung zurückgezogen.', 'Lena C. hat dich von „Sportfest“ abgemeldet und deine LADV-Meldung zurückgezogen.'],
    ['changed', 'Anmeldung geändert', 'Lena C. hat deine Anmeldung geändert.', 'Lena C. hat deine Anmeldung für „Sportfest“ geändert.'],
  ])('%s', (action, title, sentence, push) => {
    expect(coachActionTitle(action)).toBe(title)
    expect(coachActionSentence(action, 'Lena C.')).toBe(sentence)
    expect(coachActionPushBody(action, 'Lena C.', '„Sportfest“')).toBe(push)
  })

  it('names the disciplines in the push', () => {
    expect(coachActionPushBody('reported', 'Lena C.', '„Sportfest“', [{ label: '100 m (M30)' }, { label: '200 m (M30)' }]))
      .toBe('Lena C. hat dich für „Sportfest“ in LADV gemeldet: 100 m (M30), 200 m (M30)')
  })
})
