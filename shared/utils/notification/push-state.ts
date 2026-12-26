/**
 * Zustand von Push auf diesem Gerät. `unknown`: Der Browser hat noch nicht geantwortet.
 * `disconnected`: Das Gerät ist bereit, der Server kennt es aber nicht.
 */
export type DevicePushState = 'unknown' | 'install' | 'unsupported' | 'blocked' | 'busy' | 'disconnected' | 'on' | 'off'

/** Der erste zutreffende Fall gilt. */
export function devicePushState(push: {
  known: boolean
  /** iPhone oder iPad ohne installierte App. Vor `supported` geprüft: Safari meldet Push dort als nicht unterstützt. */
  needsInstall: boolean
  supported: boolean
  denied: boolean
  /** Wird gerade ein- oder ausgeschaltet oder mit dem Server abgeglichen. */
  busy: boolean
  granted: boolean
  subscribed: boolean
  /** Der letzte Abgleich mit dem Server ist gescheitert. */
  serverMissing: boolean
}): DevicePushState {
  if (!push.known) return 'unknown'
  if (push.needsInstall) return 'install'
  if (!push.supported) return 'unsupported'
  if (push.denied) return 'blocked'
  if (push.busy) return 'busy'
  if (!push.subscribed || !push.granted) return 'off'
  return push.serverMissing ? 'disconnected' : 'on'
}

/**
 * Push als letzter Schritt nach dem Installieren: `todo` führt zu den Einstellungen, `null`
 * heißt keine Zeile (Gäste). Der Abgleich mit dem Server ändert nichts, bis er scheitert.
 */
export function pushAfterInstall({ loggedIn, state, enabled }: {
  loggedIn: boolean
  state: DevicePushState
  /** Der Browser ist angemeldet und darf Mitteilungen zeigen. */
  enabled: boolean
}): 'todo' | 'done' | null {
  if (!loggedIn) return null
  return state === 'on' || (state === 'busy' && enabled) ? 'done' : 'todo'
}
