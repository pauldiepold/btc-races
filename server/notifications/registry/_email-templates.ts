import type { AllowedComponentProps, VNodeProps } from 'vue'
import type AdminChangedMemberRegistrationEmail from '~~/app/emails/AdminChangedMemberRegistrationEmail.vue'
import type AdminLateRegistrationEmail from '~~/app/emails/AdminLateRegistrationEmail.vue'
import type AdminRegisteredMemberEmail from '~~/app/emails/AdminRegisteredMemberEmail.vue'
import type AthleteCanceledAfterLadvEmail from '~~/app/emails/AthleteCanceledAfterLadvEmail.vue'
import type AthleteChangedAfterLadvEmail from '~~/app/emails/AthleteChangedAfterLadvEmail.vue'
import type EventCanceledEmail from '~~/app/emails/EventCanceledEmail.vue'
import type EventChangedEmail from '~~/app/emails/EventChangedEmail.vue'
import type EventUncanceledEmail from '~~/app/emails/EventUncanceledEmail.vue'
import type LadvCanceledEmail from '~~/app/emails/LadvCanceledEmail.vue'
import type LadvRegisteredEmail from '~~/app/emails/LadvRegisteredEmail.vue'
import type NewEventEmail from '~~/app/emails/NewEventEmail.vue'
import type RegistrationConfirmationEmail from '~~/app/emails/RegistrationConfirmationEmail.vue'
import type ReminderDeadlineAdminEmail from '~~/app/emails/ReminderDeadlineAdminEmail.vue'
import type ReminderDeadlineAthleteEmail from '~~/app/emails/ReminderDeadlineAthleteEmail.vue'
import type ReminderEventEmail from '~~/app/emails/ReminderEventEmail.vue'
import type ThreadAnnouncementEmail from '~~/app/emails/ThreadAnnouncementEmail.vue'
import type ThreadNewCommentEmail from '~~/app/emails/ThreadNewCommentEmail.vue'

/** Vorlagen für Benachrichtigungen. Nur Typen: Zur Laufzeit findet `renderEmailComponent` sie über den Namen. */
interface EmailTemplates {
  AdminChangedMemberRegistrationEmail: typeof AdminChangedMemberRegistrationEmail
  AdminLateRegistrationEmail: typeof AdminLateRegistrationEmail
  AdminRegisteredMemberEmail: typeof AdminRegisteredMemberEmail
  AthleteCanceledAfterLadvEmail: typeof AthleteCanceledAfterLadvEmail
  AthleteChangedAfterLadvEmail: typeof AthleteChangedAfterLadvEmail
  EventCanceledEmail: typeof EventCanceledEmail
  EventChangedEmail: typeof EventChangedEmail
  EventUncanceledEmail: typeof EventUncanceledEmail
  LadvCanceledEmail: typeof LadvCanceledEmail
  LadvRegisteredEmail: typeof LadvRegisteredEmail
  NewEventEmail: typeof NewEventEmail
  RegistrationConfirmationEmail: typeof RegistrationConfirmationEmail
  ReminderDeadlineAdminEmail: typeof ReminderDeadlineAdminEmail
  ReminderDeadlineAthleteEmail: typeof ReminderDeadlineAthleteEmail
  ReminderEventEmail: typeof ReminderEventEmail
  ThreadAnnouncementEmail: typeof ThreadAnnouncementEmail
  ThreadNewCommentEmail: typeof ThreadNewCommentEmail
}

export type EmailTemplateName = keyof EmailTemplates

type DeclaredProps<TTemplate extends abstract new (...args: never) => { $props: object }>
  = Omit<InstanceType<TTemplate>['$props'], keyof VNodeProps | keyof AllowedComponentProps>

type AllNamed<TProps> = { [K in keyof Required<TProps>]: TProps[K] }

type PropsByTemplate = { [T in EmailTemplateName]: AllNamed<DeclaredProps<EmailTemplates[T]>> }

/**
 * Vollständige Eingabe einer Vorlage. Auch die freiwilligen Angaben muss man nennen, notfalls als
 * `undefined`: Sonst fiele eine vergessene oder falsch benannte erst in der E-Mail auf.
 */
export type EmailTemplateProps<T extends EmailTemplateName> = PropsByTemplate[T]
