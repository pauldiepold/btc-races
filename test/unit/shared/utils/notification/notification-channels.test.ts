import { describe, expect, it } from 'vitest'
import type { NotificationChannel, NotificationLevel } from '~~/shared/types/notifications'
import { channelStates, deliveringChannels, emailReplacesLostPush, weeklyEmailState, type ChannelChoices } from '~~/shared/utils/notification/notification-channels'

const DEVICE = true
const NO_DEVICE = false
const BOTH: NotificationChannel[] = ['push', 'email']

/** Stand als Text: `!` Pflicht, `~` nur als Ersatz für Push. Dahinter, worüber tatsächlich etwas kommt. */
function describeStates(level: NotificationLevel, choices: ChannelChoices, hasPushDevice: boolean) {
  const states = channelStates({ level, channels: BOTH }, choices, hasPushDevice)
  const text = (channel: 'email' | 'push') => {
    const { enabled, mandatory, replacesPush } = states[channel]!
    return `${enabled ? 'on' : 'off'}${mandatory ? '!' : ''}${replacesPush ? '~' : ''}`
  }
  return [text('email'), text('push'), deliveringChannels(states, hasPushDevice).join('+') || 'nothing']
}

describe('channelStates', () => {
  it.each<[NotificationLevel, ChannelChoices, boolean, string, string, string]>([
    // Stufe, eigene Wahl, Gerät → E-Mail, Push, kommt über
    ['important', {}, DEVICE, 'on!', 'on', 'push+email'],
    ['important', {}, NO_DEVICE, 'on!', 'on', 'email'],
    ['important', { email: false }, DEVICE, 'on!', 'on', 'push+email'],
    ['important', { push: false }, DEVICE, 'on!', 'off', 'email'],
    ['important', { email: false, push: false }, NO_DEVICE, 'on!', 'off', 'email'],

    ['personal', {}, DEVICE, 'off', 'on', 'push'],
    ['personal', {}, NO_DEVICE, 'on~', 'on', 'email'],
    // Push auszuschalten schaltet die E-Mail nicht ein.
    ['personal', { push: false }, DEVICE, 'off', 'off', 'nothing'],
    ['personal', { push: false }, NO_DEVICE, 'on~', 'off', 'email'],
    // Die eigene Wahl gilt mit und ohne Gerät.
    ['personal', { email: true }, DEVICE, 'on', 'on', 'push+email'],
    ['personal', { email: true }, NO_DEVICE, 'on', 'on', 'email'],
    ['personal', { email: false }, DEVICE, 'off', 'on', 'push'],
    ['personal', { email: false }, NO_DEVICE, 'off', 'on', 'nothing'],
    ['personal', { email: true, push: false }, DEVICE, 'on', 'off', 'email'],

    ['casual', {}, DEVICE, 'off', 'on', 'push'],
    ['casual', {}, NO_DEVICE, 'off', 'on', 'nothing'],
    ['casual', { push: false }, DEVICE, 'off', 'off', 'nothing'],
    ['casual', { email: true }, DEVICE, 'on', 'on', 'push+email'],
    ['casual', { email: true }, NO_DEVICE, 'on', 'on', 'email'],
  ])('%s, choice %o, device %s: email %s, push %s, arrives by %s', (level, choices, hasPushDevice, email, push, arrives) => {
    expect(describeStates(level, choices, hasPushDevice)).toEqual([email, push, arrives])
  })

  it.each<[ChannelChoices, boolean, boolean, boolean]>([
    // eigene Wahl, Gerät → E-Mail, Push
    [{}, DEVICE, true, false],
    [{}, NO_DEVICE, true, false],
    [{ push: true }, DEVICE, true, true],
    [{ email: false }, DEVICE, false, false],
    [{ email: false, push: true }, DEVICE, false, true],
  ])('casual with email as default, choice %o, device %s: email %s, push %s', (choices, hasPushDevice, email, push) => {
    expect(channelStates({ level: 'casual', channels: BOTH, defaultChannel: 'email' }, choices, hasPushDevice)).toEqual({
      email: { enabled: email, mandatory: false, replacesPush: false },
      push: { enabled: push, mandatory: false, replacesPush: false },
    })
  })

  it.each<NotificationLevel>(['important', 'personal', 'casual'])('%s: knows only the channels the type has', (level) => {
    const choices = { email: true, push: true }

    const pushOnly = channelStates({ level, channels: ['push'] }, choices, DEVICE)
    expect(Object.keys(pushOnly)).toEqual(['push'])
    expect(deliveringChannels(pushOnly, DEVICE)).toEqual(['push'])

    const emailOnly = channelStates({ level, channels: ['email'] }, choices, DEVICE)
    expect(Object.keys(emailOnly)).toEqual(['email'])
    expect(deliveringChannels(emailOnly, DEVICE)).toEqual(['email'])
  })
})

describe('weeklyEmailState', () => {
  it.each<[ChannelChoices, boolean, boolean, boolean, boolean]>([
    // eigene Wahl, Gerät, schon eingeloggt → an, nur als Ersatz für Push
    [{}, NO_DEVICE, true, true, true],
    [{}, NO_DEVICE, false, false, false],
    [{}, DEVICE, true, false, false],
    [{}, DEVICE, false, false, false],
    [{ push: false }, DEVICE, true, false, false],
    [{ email: true }, DEVICE, true, true, false],
    [{ email: true }, NO_DEVICE, false, true, false],
    [{ email: false }, NO_DEVICE, true, false, false],
  ])('choice %o, device %s, logged in %s: on %s, replaces push %s', (choices, hasPushDevice, hasLoggedIn, enabled, replacesPush) => {
    expect(weeklyEmailState(choices, { hasPushDevice, hasLoggedIn })).toEqual({ enabled, mandatory: false, replacesPush, weekly: true })
  })
})

describe('emailReplacesLostPush', () => {
  it('replaces only personal messages, unless the member switched email off', () => {
    expect(emailReplacesLostPush({ level: 'personal', channels: BOTH }, {})).toBe(true)
    expect(emailReplacesLostPush({ level: 'personal', channels: BOTH }, { email: false })).toBe(false)
    expect(emailReplacesLostPush({ level: 'important', channels: BOTH }, {})).toBe(false)
    expect(emailReplacesLostPush({ level: 'casual', channels: BOTH }, { email: true })).toBe(false)
  })

  it('replaces nothing for a type without email', () => {
    expect(emailReplacesLostPush({ level: 'personal', channels: ['push'] }, { email: true })).toBe(false)
  })
})
