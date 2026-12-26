import type { z } from 'zod'
import type { NotificationChannelDefaults, NotificationType } from '~~/shared/types/notifications'
import type { NotificationRecipient } from '../recipients'
import type { EmailTemplateName, EmailTemplateProps } from './_email-templates'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyZodType = z.ZodType<any>

/**
 * Public-Sicht des Actors für Subject-/Push-/Template-Builder.
 * Wird beim Send aus `notificationJobs.actorUserId` aufgelöst.
 */
export interface NotificationActor {
  userId: number
  name: string
  firstName: string
}

export type ActorRequirement = 'required' | 'optional' | 'none'

export type NotificationContext<A extends ActorRequirement>
  = A extends 'required' ? { actor: NotificationActor }
    : A extends 'optional' ? { actor?: NotificationActor }
      : { actor?: undefined }

/** Woraus eine Art neben dem Payload die Eingabe ihrer E-Mail-Vorlage bildet. */
export interface EmailContext {
  recipient: Pick<NotificationRecipient, 'firstName' | 'disciplines'>
  /** Fehlt auch bei `actor: 'required'`, wenn es die Person nicht mehr gibt. */
  actor: NotificationActor | undefined
}

/** Namen und Erklärungen stehen bei den Themen (`shared/utils/notification/notification-topics.ts`). */
export interface NotificationMeta {
  coachOnly: boolean
}

export interface PushNotificationPayload {
  title: string
  body: string
  url?: string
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
  defaults: {
    email: NotificationChannelDefaults
    push: NotificationChannelDefaults
  }
  payload: z.ZodType<TPayload>
  email: {
    component: TTemplate
    subject: (payload: TPayload, ctx: NotificationContext<TActor>) => string
    props: (payload: TPayload, ctx: EmailContext) => EmailTemplateProps<TTemplate>
  }
  push: (payload: TPayload, ctx: NotificationContext<TActor>) => PushNotificationPayload
}

export function defineNotificationType<
  TType extends NotificationType,
  TPayload,
  TActor extends ActorRequirement,
  TTemplate extends EmailTemplateName,
>(def: NotificationDefinition<TType, TPayload, TActor, TTemplate>): NotificationDefinition<TType, TPayload, TActor, TTemplate> {
  return def
}

/**
 * Loose Variante des Definitions-Typs. Wird vom Registry-`satisfies`-Constraint
 * benutzt, ohne die Per-Typ-Spezifität (Payload-Schema, actor-Modus) wegzuwerfen.
 */
export interface AnyNotificationDefinition {
  type: NotificationType
  actor: ActorRequirement
  meta: NotificationMeta
  defaults: {
    email: NotificationChannelDefaults
    push: NotificationChannelDefaults
  }
  payload: AnyZodType
  email: {
    component: EmailTemplateName
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    subject: (payload: any, ctx: any) => string
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    props: (payload: any, ctx: EmailContext) => object
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  push: (payload: any, ctx: any) => PushNotificationPayload
}
