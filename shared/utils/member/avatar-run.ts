import type { PendingAvatar, SystemStatus } from '../../types/system'

/** Profilbilder eines nach dem anderen laden, mit Fortschritt und Anhalten. */

/** Die Datei kam an, ist aber kein lesbares Bild. */
export class UnreadableImageError extends Error {
  constructor() {
    super('Unreadable image')
    this.name = 'UnreadableImageError'
  }
}

export interface AvatarRun<T> {
  loaded: T[]
  /** Campai hat das Bild nicht (404). Das ist kein Fehler. */
  withoutImage: T[]
  failed: { person: T, reason: string }[]
}

interface AvatarRunOptions<T> {
  /** Lädt und speichert ein Bild, wirft bei Fehlern. */
  load: (person: T) => Promise<unknown>
  /** Vor jedem Bild gefragt: Das laufende wird noch fertig. */
  isStopped: () => boolean
  /** Nach jedem Bild mit dem Stand bis dahin. */
  onProgress?: (run: AvatarRun<T>) => void
}

export const emptyAvatarRun = <T>(): AvatarRun<T> => ({ loaded: [], withoutImage: [], failed: [] })

export async function loadAvatars<T>(people: readonly T[], { load, isStopped, onProgress }: AvatarRunOptions<T>): Promise<AvatarRun<T>> {
  let run = emptyAvatarRun<T>()
  for (const person of people) {
    if (isStopped()) break
    try {
      await load(person)
      run = { ...run, loaded: [...run.loaded, person] }
    }
    catch (err) {
      run = statusCodeOf(err) === 404
        ? { ...run, withoutImage: [...run.withoutImage, person] }
        : { ...run, failed: [...run.failed, { person, reason: failureReason(err) }] }
    }
    onProgress?.(run)
  }
  return run
}

/** Was die Seite seit dem letzten Stand vom Server gelernt hat, je als IDs. */
interface KnownAvatars {
  /** Campai hat das Bild nicht. */
  withoutImage: ReadonlySet<number>
  /** Geladen, aber im Stand vom Server noch als fehlend geführt. */
  justLoaded: ReadonlySet<number>
}

export const openAvatars = (pending: readonly PendingAvatar[], { withoutImage, justLoaded }: KnownAvatars) =>
  pending.filter(({ id }) => !withoutImage.has(id) && !justLoaded.has(id))

export function avatarCounts({ loaded, pending }: SystemStatus['avatars'], known: KnownAvatars) {
  const open = openAvatars(pending, known)
  const outdated = open.filter(person => person.outdated).length
  return {
    loaded: loaded + known.justLoaded.size,
    missing: open.length - outdated,
    outdated,
    withoutImage: known.withoutImage.size,
  }
}

/** Text des Buttons, solange kein Lauf läuft. `run` ist der letzte. */
export function avatarActionLabel<T extends { id: number }>(open: readonly T[], run: AvatarRun<T>): string {
  if (!open.length) return 'Alle geladen'
  const failed = new Set(run.failed.map(({ person }) => person.id))
  return open.every(({ id }) => failed.has(id)) ? 'Nochmal' : `${open.length} laden`
}

const statusCodeOf = (err: unknown) => (err as { statusCode?: number } | null)?.statusCode

function failureReason(err: unknown): string {
  if (err instanceof UnreadableImageError) return 'Das Bild lässt sich nicht öffnen'
  switch (statusCodeOf(err)) {
    case undefined: return 'Keine Verbindung'
    case 502: return 'Campai liefert das Bild gerade nicht'
    default: return 'Unerwarteter Fehler'
  }
}
