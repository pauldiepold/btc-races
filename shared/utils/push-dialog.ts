import type { Platform } from '~~/shared/types/platform'

/** Gerät, und ob die Seite in der installierten App läuft. */
export interface PushDevice {
  platform: Platform
  installed: boolean
}

/** Auf iPhone und iPad gibt es Push nur in der installierten App. */
export function needsAppInstalled(device: PushDevice): boolean {
  return device.platform === 'ios' && !device.installed
}

/** `ready`: Der Browser lässt sich fragen. `install`: erst die App. `blocked`: Nur das Mitglied kann es erlauben. */
export type PushDialogCase = 'ready' | 'install' | 'blocked'

export function pushDialogCase(state: { needsInstall: boolean, denied: boolean }): PushDialogCase {
  if (state.needsInstall) return 'install'
  return state.denied ? 'blocked' : 'ready'
}

/** Die Schritte, mit denen sich blockiertes Push auf diesem Gerät wieder erlauben lässt. */
export function allowPushSteps({ platform, installed }: PushDevice): string[] {
  if (platform === 'ios') {
    return [
      'Öffne die Einstellungen deines iPhones.',
      'Tippe auf „Mitteilungen“ und dann auf „Berlin Track Club“.',
      'Schalte „Mitteilungen erlauben“ ein.',
      'Komm hierher zurück und schalte Push ein.',
    ]
  }
  if (platform === 'android' && installed) {
    return [
      'Halte das App-Icon gedrückt und öffne die App-Info.',
      'Tippe auf „Benachrichtigungen“ und erlaube sie.',
      'Komm hierher zurück und schalte Push ein.',
    ]
  }
  return [
    'Öffne links in der Adressleiste die Website-Einstellungen.',
    'Erlaube „Benachrichtigungen“.',
    'Lade die Seite neu und schalte Push ein.',
  ]
}
