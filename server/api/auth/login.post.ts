import { db } from 'hub:db'
import { kv } from 'hub:kv'
import { z } from 'zod'
import { emailService } from '~~/server/email/service'
import type { EmailMessage } from '~~/server/email/email.types'
import { createLoginLink, LOGIN_LINK_MINUTES } from '~~/server/members/login-link'
import { loginLinkOrigin } from '~~/server/utils/login-link-origin'
import { parseBody } from '~~/server/utils/parse-body'
import { requireTurnstilePass } from '~~/server/utils/turnstile-check'
import { safeRedirectPath } from '~~/shared/utils/login-redirect'

const TURNSTILE_TIMEOUT_MS = 10_000
const RATE_LIMIT_MAX = 10
const RATE_LIMIT_TTL = 300 // 5 Minuten

const loginSchema = z.object({
  email: z.email('Bitte gib eine gültige E-Mail-Adresse ein'),
  turnstileToken: z.string().min(1, 'Sicherheitsprüfung fehlt'),
  redirect: z.string().optional(),
  claimId: z.uuid().optional(),
})

export default defineEventHandler(async (event) => {
  const runtimeConfig = useRuntimeConfig()
  const { email, turnstileToken, redirect, claimId } = await parseBody(event, loginSchema)

  // 1. Turnstile-Token serverseitig verifizieren
  await requireTurnstilePass(() => verifyTurnstileToken(turnstileToken, event, AbortSignal.timeout(TURNSTILE_TIMEOUT_MS)))

  // 2. Rate-Limiting: max. 10 Versuche pro IP in 5 Minuten (Fixed Window)
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const rateLimitKey = `login:ratelimit:${ip}`
  const now = Date.now()
  const record = await kv.getItem<{ count: number, resetAt: number }>(rateLimitKey)
  const isExpired = !record || now >= record.resetAt

  if (!isExpired && record!.count >= RATE_LIMIT_MAX) {
    throw createError({
      statusCode: 429,
      message: 'Zu viele Anmeldeversuche. Bitte versuche es in 5 Minuten erneut.',
    })
  }

  if (isExpired) {
    await kv.setItem(rateLimitKey, { count: 1, resetAt: now + RATE_LIMIT_TTL * 1000 }, { ttl: RATE_LIMIT_TTL })
  }
  else {
    await kv.setItem(rateLimitKey, { count: record!.count + 1, resetAt: record!.resetAt }, { ttl: Math.ceil((record!.resetAt - now) / 1000) })
  }

  const redirectParam = safeRedirectPath(redirect)

  // 3. Link anlegen, nur für aktive Mitglieder. Sonst steht der Grund am Feld.
  const link = await createLoginLink(db, email)
  if (link.status !== 'created') {
    console.log(`Login attempt refused: ${link.status} member`)
    throw link.status === 'inactive'
      ? createError({
          statusCode: 403,
          message: 'Deine Mitgliedschaft ist nicht aktiv. Wende dich bitte an den BTC.',
        })
      : createError({
          statusCode: 404,
          message: 'Diese E-Mail-Adresse ist uns nicht bekannt. Bitte prüfe deine Eingabe.',
        })
  }
  const { token, member: user } = link

  // Optional: Claim für iOS-PWA-Polling anlegen (gleiche Lebensdauer wie Token)
  if (claimId) {
    await kv.setItem(`authclaim:${claimId}`, { status: 'pending' }, { ttl: LOGIN_LINK_MINUTES * 60 })
  }

  // 4. Magic Link senden
  const magicLinkBase = `${loginLinkOrigin(getRequestURL(event), runtimeConfig.public)}/magic-link/${token}`
  const params = new URLSearchParams()
  if (redirectParam) params.set('redirect', redirectParam)
  if (claimId) params.set('claim', claimId)
  const magicLink = params.size > 0
    ? `${magicLinkBase}?${params.toString()}`
    : magicLinkBase

  const emailProps = { firstName: user.firstName, magicLink, expiryMinutes: LOGIN_LINK_MINUTES }
  const { html } = await renderEmailComponent('LoginEmail', emailProps, { pretty: true })
  const { text = '' } = await renderEmailComponent('LoginEmail', emailProps, { plainText: true })

  const emailMessage: EmailMessage = {
    to: [{ address: user.email, displayName: `${user.firstName} ${user.lastName}` }],
    subject: 'Anmeldelink - Berlin Track Club',
    html,
    text,
    bypassTestMode: true,
  }

  await emailService.sendEmail(emailMessage)

  if (import.meta.dev) {
    console.log('---------------------------------------')
    console.log(`Anmeldelink für ${email}:`)
    console.log(magicLink)
    console.log('---------------------------------------')
  }

  return { message: 'Magic Link wurde gesendet.' }
})
