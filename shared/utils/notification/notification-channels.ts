import type { NotificationChannel, NotificationChannelStates, NotificationLevel } from '~~/shared/types/notifications'

/** Was ein Mitglied selbst umgelegt hat. Ein fehlender Kanal folgt der Stufe. */
export type ChannelChoices = Partial<Record<NotificationChannel, boolean>>

/**
 * Die eine Kanalregel (ADR-0010), für Versand und Einstellungen. Es gilt: Pflicht, dann eigene Wahl,
 * dann Standard der Stufe. Für den Ersatz per E-Mail zählt nur, ob ein Gerät verbunden ist. Wer Push
 * für ein Thema ausschaltet, bekommt dafür also keine E-Mails.
 */
export function channelStates(level: NotificationLevel, choices: ChannelChoices, hasPushDevice: boolean): NotificationChannelStates {
  const mandatory = level === 'important'
  const replacesPush = level === 'personal' && !hasPushDevice && choices.email === undefined
  return {
    email: { enabled: mandatory || replacesPush || (choices.email ?? false), mandatory, replacesPush },
    push: { enabled: choices.push ?? true, mandatory: false, replacesPush: false },
  }
}

/**
 * Kommt eine E-Mail statt eines Push, der kein Gerät mehr erreicht hat? Nur bei Stufe Persönlich:
 * Bei Wichtig geht die E-Mail ohnehin raus, Beiläufiges darf ausfallen.
 */
export function emailReplacesLostPush(level: NotificationLevel, choices: ChannelChoices): boolean {
  return level === 'personal' && channelStates(level, choices, false).email.enabled
}

/** Kanäle, über die tatsächlich etwas ankommt: Push braucht außer dem Schalter ein Gerät. */
export function deliveringChannels({ push, email }: NotificationChannelStates, hasPushDevice: boolean): NotificationChannel[] {
  const channels: NotificationChannel[] = []
  if (push.enabled && hasPushDevice) channels.push('push')
  if (email.enabled) channels.push('email')
  return channels
}
