interface TurnstileResult {
  'success': boolean
  'error-codes'?: string[]
}

/**
 * Bricht ab, wenn Cloudflare das Token nicht bestätigt. `verifyTurnstileToken` wirft bei einer
 * Ablehnung nicht, sondern gibt nur `success: false` zurück.
 *
 * Ist Cloudflare nicht erreichbar, bleibt der Login zu: Sonst wäre die Prüfung genau dann wirkungslos,
 * wenn jemand sie zum Scheitern bringt.
 */
export async function requireTurnstilePass(verify: () => Promise<TurnstileResult>): Promise<void> {
  let result: TurnstileResult
  try {
    result = await verify()
  }
  catch (error) {
    // Nur der Text: Im Fehler von `$fetch` steckt die Anfrage samt Secret Key.
    console.error(`[turnstile] verification unavailable: ${error instanceof Error ? error.message : 'unknown error'}`)
    throw createError({
      statusCode: 503,
      message: 'Die Sicherheitsprüfung ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.',
    })
  }

  if (!result.success) {
    // `invalid-input-secret` heißt: NUXT_TURNSTILE_SECRET_KEY stimmt nicht, dann kommt niemand mehr hinein.
    console.error(`[turnstile] token refused: ${result['error-codes']?.join(', ') || 'no reason given'}`)
    throw createError({
      statusCode: 403,
      message: 'Die Sicherheitsprüfung hat nicht geklappt. Bitte versuche es noch einmal.',
    })
  }
}
