import type { NotificationChannel, NotificationChannelStates, NotificationLevel, NotificationPreferenceChannelState } from '~~/shared/types/notifications'

/** Was ein Mitglied selbst umgelegt hat. Ein fehlender Kanal folgt der Stufe. */
export type ChannelChoices = Partial<Record<NotificationChannel, boolean>>

/** Was eine Art vorgibt: ihre Stufe und die Kanäle, die es für sie gibt. */
export interface ChannelRules {
  level: NotificationLevel
  channels: readonly NotificationChannel[]
  /** Kanal, der bei Stufe „Nebenbei“ ohne eigene Wahl an ist. Ohne Angabe Push. */
  defaultChannel?: 'email'
}

/**
 * Die eine Kanalregel (ADR-0010), für Versand und Einstellungen. Es gilt: Pflicht, dann eigene Wahl,
 * dann Standard der Stufe. Für den Ersatz per E-Mail zählt nur, ob ein Gerät verbunden ist. Wer Push
 * für ein Thema ausschaltet, bekommt dafür also keine E-Mails. Einen Kanal, den die Art nicht hat, gibt
 * es auch im Ergebnis nicht, gleich was gewählt ist.
 */
export function channelStates({ level, channels, defaultChannel }: ChannelRules, choices: ChannelChoices, hasPushDevice: boolean): NotificationChannelStates {
  const mandatory = level === 'important'
  const emailInstead = level === 'casual' && defaultChannel === 'email'
  const replacesPush = level === 'personal' && !hasPushDevice && choices.email === undefined
  const states: Required<NotificationChannelStates> = {
    email: { enabled: mandatory || replacesPush || (choices.email ?? emailInstead), mandatory, replacesPush },
    push: { enabled: choices.push ?? !emailInstead, mandatory: false, replacesPush: false },
  }
  return Object.fromEntries(channels.map(channel => [channel, states[channel]]))
}

/**
 * Stand der E-Mail bei „Neues Event“: Sie kommt nur gesammelt, als Wochenübersicht. Für Einstellungen
 * und Versand. Es gilt die eigene Wahl, sonst ist sie an für alle ohne Gerät mit Push, die schon
 * einmal eingeloggt waren.
 */
export function weeklyEmailState(choices: ChannelChoices, { hasPushDevice, hasLoggedIn }: { hasPushDevice: boolean, hasLoggedIn: boolean }): NotificationPreferenceChannelState {
  const replacesPush = choices.email === undefined && !hasPushDevice && hasLoggedIn
  return { enabled: choices.email ?? replacesPush, mandatory: false, replacesPush, weekly: true }
}

/**
 * Kommt eine E-Mail statt eines Push, der kein Gerät mehr erreicht hat? Nur bei Stufe Persönlich:
 * Bei Wichtig geht die E-Mail ohnehin raus, Beiläufiges darf ausfallen.
 */
export function emailReplacesLostPush(rules: ChannelRules, choices: ChannelChoices): boolean {
  return rules.level === 'personal' && !!channelStates(rules, choices, false).email?.enabled
}

/** Kanäle, über die tatsächlich etwas ankommt: Push braucht außer dem Schalter ein Gerät. */
export function deliveringChannels({ push, email }: NotificationChannelStates, hasPushDevice: boolean): NotificationChannel[] {
  const channels: NotificationChannel[] = []
  if (push?.enabled && hasPushDevice) channels.push('push')
  if (email?.enabled) channels.push('email')
  return channels
}
