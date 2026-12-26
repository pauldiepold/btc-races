import { describe, it, expect } from 'vitest'
import { isCompleteEmail, loginButton, loginFieldMessage } from '~~/shared/utils/auth/login-form'

describe('isCompleteEmail', () => {
  it.each(['mika@beispiel.de', 'mika.muster+btc@post.beispiel.de', ' mika@beispiel.de '])('accepts %j', (value) => {
    expect(isCompleteEmail(value)).toBe(true)
  })

  it.each(['', 'mika', 'mika@', 'mika@beispiel', 'mika@beispiel.', 'mika@beispiel.d', '@beispiel.de'])('is not there yet with %j', (value) => {
    expect(isCompleteEmail(value)).toBe(false)
  })
})

describe('loginFieldMessage', () => {
  const HINT = { text: 'Die Adresse, die beim BTC hinterlegt ist', error: false }

  it('says which address is meant until the address is complete', () => {
    expect(loginFieldMessage({ email: '', checked: false, serverError: null })).toEqual(HINT)
    expect(loginFieldMessage({ email: 'mika@bei', checked: false, serverError: null })).toEqual(HINT)
  })

  it('makes room for the button once the address is complete', () => {
    expect(loginFieldMessage({ email: 'mika@beispiel.de', checked: true, serverError: null })).toBeNull()
  })

  it('explains an incomplete address after submitting or leaving the field', () => {
    expect(loginFieldMessage({ email: 'mika@bei', checked: true, serverError: null }))
      .toEqual({ text: 'Die Adresse ist noch nicht vollständig', error: true })
  })

  it('does not complain about an empty field', () => {
    expect(loginFieldMessage({ email: '  ', checked: true, serverError: null })).toEqual(HINT)
  })

  it('shows the answer of the server below the button', () => {
    expect(loginFieldMessage({ email: 'mika@beispiel.de', checked: true, serverError: 'Nicht bekannt.' }))
      .toEqual({ text: 'Nicht bekannt.', error: true })
  })
})

describe('loginButton', () => {
  it('can be pressed while the bot check is still running', () => {
    expect(loginButton({ botCheck: 'pending', submitted: false }))
      .toEqual({ label: 'Login-Link schicken', loading: false, disabled: false })
  })

  it('waits for the bot check after being pressed', () => {
    expect(loginButton({ botCheck: 'pending', submitted: true }))
      .toEqual({ label: 'Bots werden disqualifiziert …', loading: true, disabled: false })
  })

  it('shows that the link is on its way', () => {
    expect(loginButton({ botCheck: 'ready', submitted: true }))
      .toEqual({ label: 'Link wird geschickt …', loading: true, disabled: false })
  })

  it.each([true, false])('leads to the bot check if it needs a tap (submitted: %s)', (submitted) => {
    expect(loginButton({ botCheck: 'challenge', submitted }))
      .toEqual({ label: 'Bestätige unten, dass du ein Mensch bist', loading: false, disabled: true })
  })

  it.each([true, false])('is blocked if the bot check failed (submitted: %s)', (submitted) => {
    expect(loginButton({ botCheck: 'error', submitted }))
      .toEqual({ label: 'Bot-Check fehlgeschlagen. Neu laden.', loading: false, disabled: true })
  })
})
