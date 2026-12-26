import { describe, expect, it } from 'vitest'
import type { NotificationLevel } from '~~/shared/types/notifications'
import { channelStates, deliveringChannels, type ChannelChoices } from '~~/shared/utils/notification/notification-channels'

const DEVICE = true
const NO_DEVICE = false

/** Stand als Text: `!` Pflicht, `~` nur als Ersatz für Push. Dahinter, worüber tatsächlich etwas kommt. */
function describeStates(level: NotificationLevel, choices: ChannelChoices, hasPushDevice: boolean) {
  const states = channelStates(level, choices, hasPushDevice)
  const text = (channel: 'email' | 'push') => {
    const { enabled, mandatory, replacesPush } = states[channel]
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
})
