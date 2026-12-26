import type { z } from 'zod'
import type { NotificationLevel, NotificationType, PushNotificationPayload, RetiredNotificationType } from '~~/shared/types/notifications'
import type { NotificationRecipient } from '../recipients'
import type { EmailTemplateName, EmailTemplateProps } from './_email-templates'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyZodType = z.ZodType<any>

/** Wie Betreff, Push und Vorlage die auslösende Person nennen. */
export interface ActorNames {
  name: string
  firstName: string
  /** Nur beim Ersatz: Form nach „von“, siehe `actorAfterVon`. */
  nameAfterVon?: string
}

/** Wird beim Senden aus `notificationJobs.actorUserId` aufgelöst. */
export interface NotificationActor extends ActorNames {
  userId: number
}

/** Ersatz für eine auslösende Person, die inzwischen gelöscht ist. */
const MISSING_ACTORS = {
  coach: { name: 'Ein Coach', firstName: 'Ein Coach', nameAfterVon: 'einem Coach' },
  member: { name: 'Ein Mitglied', firstName: 'Ein Mitglied', nameAfterVon: 'einem Mitglied' },
} as const satisfies Record<string, ActorNames>

export type MissingActor = keyof typeof MISSING_ACTORS

/** „von Lena C.“, „von einem Mitglied“ */
export function actorAfterVon({ name, nameAfterVon }: ActorNames): string {
  return `von ${nameAfterVon ?? name}`
}

export type ActorRequirement = 'required' | 'optional' | 'none'

export type NotificationContext<A extends ActorRequirement>
  = A extends 'required' ? { actor: ActorNames }
    : A extends 'optional' ? { actor?: ActorNames }
      : { actor?: undefined }

/** Woraus eine Art neben dem Payload die Eingabe ihrer E-Mail-Vorlage bildet. */
export type EmailContext<A extends ActorRequirement> = NotificationContext<A> & {
  recipient: Pick<NotificationRecipient, 'userId' | 'firstName' | 'disciplines' | 'eventCategories'>
}

/** Bei `actor: 'required'` Pflicht: wen die Nachricht nennt, wenn es die Person nicht mehr gibt. */
type MissingActorOf<A extends ActorRequirement>
  = A extends 'required' ? { missingActor: MissingActor } : { missingActor?: undefined }

/** Ein anderer Standardkanal wirkt nur bei Stufe „Nebenbei“ (`channelStates`). */
type DefaultChannelByLevel
  = { level: 'casual' } | { level: Exclude<NotificationLevel, 'casual'>, defaultChannel?: undefined }

/** Namen und Erklärungen stehen bei den Themen (`shared/utils/notification/notification-topics.ts`). */
export interface NotificationMeta {
  coachOnly: boolean
}

export interface NotificationDefinition<
  TType extends NotificationType = NotificationType,
  TPayload = unknown,
  TActor extends ActorRequirement = ActorRequirement,
  TTemplate extends EmailTemplateName = EmailTemplateName,
> {
  type: TType
  actor: TActor
  meta: NotificationMeta
  /** Bestimmt die Kanäle (`channelStates`). Alle Arten eines Themas haben dieselbe Stufe. */
  level: NotificationLevel
  /** Ohne eigene Wahl kommt E-Mail statt Push. Nur bei Stufe „Nebenbei“, siehe `DefaultChannelByLevel`. */
  defaultChannel?: 'email'
  /** Vorgänger, dessen Einstellungen weiter gelten, bis das Mitglied hier selbst wählt (`channelChoices`). */
  previousType?: RetiredNotificationType
  /** In den Einstellungen steht E-Mail für die Wochenübersicht (`weeklyEmailState`). Einzeln kommt keine. */
  weeklyEmail?: true
  /**
   * Der Auslöser hat die Empfänger schon nach ihren Einstellungen ausgewählt, die Queue fragt nicht
   * noch einmal. Eigene Einstellungen und ein Thema hat die Art nicht.
   */
  preselected?: true
  payload: z.ZodType<TPayload>
  /** Fehlt `email` oder `push`, gibt es die Art auf diesem Kanal nicht: weder im Versand noch in den Einstellungen. */
  email?: {
    component: TTemplate
    subject: (payload: TPayload, ctx: EmailContext<TActor>) => string
    props: (payload: TPayload, ctx: EmailContext<TActor>) => EmailTemplateProps<TTemplate>
  }
  push?: (payload: TPayload, ctx: NotificationContext<TActor>) => PushNotificationPayload
}

export function defineNotificationType<
  TType extends NotificationType,
  TPayload,
  TActor extends ActorRequirement,
  TTemplate extends EmailTemplateName,
>(def: NotificationDefinition<TType, TPayload, TActor, TTemplate> & MissingActorOf<TActor> & DefaultChannelByLevel): NotificationDefinition<TType, TPayload, TActor, TTemplate> & MissingActorOf<TActor> {
  return def
}

/**
 * Loose Variante des Definitions-Typs. Wird vom Registry-`satisfies`-Constraint
 * benutzt, ohne die Per-Typ-Spezifität (Payload-Schema, actor-Modus) wegzuwerfen.
 */
export interface AnyNotificationDefinition {
  type: NotificationType
  actor: ActorRequirement
  missingActor?: MissingActor
  meta: NotificationMeta
  level: NotificationLevel
  defaultChannel?: 'email'
  previousType?: RetiredNotificationType
  weeklyEmail?: true
  preselected?: true
  payload: AnyZodType
  email?: {
    component: EmailTemplateName
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    subject: (payload: any, ctx: any) => string
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    props: (payload: any, ctx: any) => object
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  push?: (payload: any, ctx: any) => PushNotificationPayload
}

/**
 * Wen eine Nachricht als auslösende Person nennt. Wird ein Mitglied gelöscht, bleibt sein Auftrag
 * ohne Aktor zurück (`onDelete: 'set null'`). Einzige Stelle für den Ersatz: Betreff, Push und
 * Vorlage bekommen bei `actor: 'required'` immer einen Namen.
 */
export function actorNames({ missingActor }: Pick<AnyNotificationDefinition, 'missingActor'>, actor: NotificationActor | undefined): ActorNames | undefined {
  return actor ?? (missingActor && MISSING_ACTORS[missingActor])
}
