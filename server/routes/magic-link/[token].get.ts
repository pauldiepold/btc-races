import { db } from 'hub:db'
import { kv } from 'hub:kv'
import { redeemLoginLink } from '~~/server/members/login-link'
import { refusedLoginPath, safeRedirectPath } from '~~/shared/utils/auth/login-redirect'

const CLAIM_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const redirect = safeRedirectPath(query.redirect)
  const claimId = typeof query.claim === 'string' && CLAIM_ID_PATTERN.test(query.claim) ? query.claim : undefined

  const result = await redeemLoginLink(db, getRouterParam(event, 'token') ?? '')
  if (result.status !== 'valid') {
    return sendRedirect(event, refusedLoginPath({ reason: result.status, fromApp: !!claimId, redirect }))
  }

  // Die Session gilt in diesem Browser und liegt mit Claim zusätzlich für die iPhone-App bereit,
  // die sie per Polling übernimmt.
  const session = { user: result.user, loggedInAt: new Date().toISOString() }
  // Nicht `setUserSession`: Das übernimmt Angaben einer noch bestehenden Session, auch von einer anderen Person.
  await replaceUserSession(event, session)
  if (!claimId) return sendRedirect(event, redirect ?? '/')

  await kv.setItem(
    `authclaim:${claimId}`,
    { status: 'ready', ...session, redirectTo: redirect ?? '/' },
    { ttl: 5 * 60 },
  )
  // Der Browser, der den Link geöffnet hat, zeigt den Hinweis, zur App zurückzuwechseln.
  return sendRedirect(event, '/anmeldung-bestaetigt')
})
