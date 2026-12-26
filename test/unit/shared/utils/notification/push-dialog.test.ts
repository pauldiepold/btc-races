import { describe, expect, it } from 'vitest'
import { allowPushSteps, needsAppInstalled, pushDialogCase } from '~~/shared/utils/notification/push-dialog'

describe('needsAppInstalled', () => {
  it('asks for the installed app on iPhone and iPad only', () => {
    expect(needsAppInstalled({ platform: 'ios', installed: false })).toBe(true)
    expect(needsAppInstalled({ platform: 'android', installed: false })).toBe(false)
    expect(needsAppInstalled({ platform: 'desktop', installed: false })).toBe(false)
  })

  it('is satisfied inside the installed app', () => {
    expect(needsAppInstalled({ platform: 'ios', installed: true })).toBe(false)
  })
})

describe('pushDialogCase', () => {
  it('is ready while the browser can still be asked', () => {
    expect(pushDialogCase({ needsInstall: false, denied: false })).toBe('ready')
  })

  it('turns to unblocking once push is denied', () => {
    expect(pushDialogCase({ needsInstall: false, denied: true })).toBe('blocked')
  })

  it('puts installing the app first, whatever the permission says', () => {
    expect(pushDialogCase({ needsInstall: true, denied: false })).toBe('install')
    expect(pushDialogCase({ needsInstall: true, denied: true })).toBe('install')
  })
})

describe('allowPushSteps', () => {
  it('leads through the settings of the iPhone', () => {
    expect(allowPushSteps({ platform: 'ios', installed: true })[0]).toBe('Öffne die Einstellungen deines iPhones.')
  })

  it('leads to the app info of the app installed on Android', () => {
    expect(allowPushSteps({ platform: 'android', installed: true })[0]).toBe('Halte das App-Icon gedrückt und öffne die App-Info.')
  })

  it.each([
    ['Android without the app', { platform: 'android', installed: false }],
    ['the desktop', { platform: 'desktop', installed: false }],
    ['the app installed on the desktop', { platform: 'desktop', installed: true }],
  ] as const)('leads to the website settings of the browser on %s', (_, device) => {
    expect(allowPushSteps(device)[0]).toBe('Öffne links in der Adressleiste die Website-Einstellungen.')
  })
})
