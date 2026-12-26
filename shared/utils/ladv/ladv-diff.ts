import type { RegistrationDisciplinePair } from '../../types/db'
import type { RegistrationStatus } from '../registration/registration'
import { compareDisciplines, ladvAgeClassLabel, ladvDisciplineLabel } from './ladv-labels'

export type LadvRegistrationDiffEntry
  = | { type: 'add', discipline: string, ageClass: string }
    | { type: 'remove', discipline: string, ageClass: string }
    | { type: 'update', discipline: string, ageClass: string, previousAgeClass: string }

export function diffLadvRegistration(
  wish: RegistrationDisciplinePair[],
  ladv: RegistrationDisciplinePair[] | null,
): LadvRegistrationDiffEntry[] {
  const wishByDiscipline = new Map(wish.map(item => [item.discipline, item]))
  const ladvByDiscipline = new Map((ladv ?? []).map(item => [item.discipline, item]))

  const disciplines = Array.from(new Set([
    ...wishByDiscipline.keys(),
    ...ladvByDiscipline.keys(),
  ])).sort((a, b) => compareDisciplines({ discipline: a }, { discipline: b }))

  const diffs: LadvRegistrationDiffEntry[] = []

  for (const discipline of disciplines) {
    const wishEntry = wishByDiscipline.get(discipline)
    const ladvEntry = ladvByDiscipline.get(discipline)

    if (wishEntry && !ladvEntry) {
      diffs.push({
        type: 'add',
        discipline,
        ageClass: wishEntry.ageClass,
      })
      continue
    }

    if (!wishEntry && ladvEntry) {
      diffs.push({
        type: 'remove',
        discipline,
        ageClass: ladvEntry.ageClass,
      })
      continue
    }

    if (wishEntry && ladvEntry && wishEntry.ageClass !== ladvEntry.ageClass) {
      diffs.push({
        type: 'update',
        discipline,
        ageClass: wishEntry.ageClass,
        previousAgeClass: ladvEntry.ageClass,
      })
    }
  }

  return diffs
}

export type LadvRegistration = {
  status: RegistrationStatus | null
  wishDisciplines: RegistrationDisciplinePair[]
  ladvDisciplines: RegistrationDisciplinePair[] | null
}

interface OpenLadvTodo {
  type: 'register' | 'cancel'
  diff: LadvRegistrationDiffEntry[]
}

/**
 * LADV-Todo (Glossar): was der Coach für diese Anmeldung bei LADV noch melden oder
 * abmelden muss; `null`, wenn nichts offen ist. Nur für Typen mit LADV-Stand gedacht.
 */
export function ladvTodo({ status, wishDisciplines, ladvDisciplines }: LadvRegistration): OpenLadvTodo | null {
  if (status === 'registered') {
    const diff = diffLadvRegistration(wishDisciplines, ladvDisciplines)
    return diff.length ? { type: 'register', diff } : null
  }
  if (status === 'canceled' && ladvDisciplines?.length) {
    return {
      type: 'cancel',
      diff: ladvDisciplines.map(({ discipline, ageClass }) => ({ type: 'remove', discipline, ageClass })),
    }
  }
  return null
}

/** Das LADV-Todo nach einer Änderung. `null`, wenn keins offen ist oder vorher schon dasselbe zu tun war. */
export function newLadvTodo(before: LadvRegistration | null, after: LadvRegistration): OpenLadvTodo | null {
  const todo = ladvTodo(after)
  const previous = before && ladvTodo(before)
  // Die Reihenfolge zählt nicht: Disziplinen, die die Sortierung nicht kennt, folgen dem Wunschstand.
  const key = (diff: readonly LadvRegistrationDiffEntry[]) => diff.map(entry => JSON.stringify(entry)).sort().join()
  return todo && key(todo.diff) !== key(previous?.diff ?? []) ? todo : null
}

/** LADV-Stand einer Anmeldung für Coaches. Was bei `todo` zu tun ist, zeigt erst die Coach-Ansicht. */
export type LadvIndicator = 'none' | 'ok' | 'todo'

export function getRegistrationLadvIndicator(reg: LadvRegistration): LadvIndicator {
  if (ladvTodo(reg)) return 'todo'

  if (reg.ladvDisciplines !== null
    && diffLadvRegistration(reg.wishDisciplines, reg.ladvDisciplines).length === 0) {
    return 'ok'
  }

  return 'none'
}

export type LadvLineState
  = | { type: 'ok' }
    | { type: 'add' }
    | { type: 'initial' }
    | { type: 'update', previousAgeClass: string }

export function getLadvLineState(
  line: RegistrationDisciplinePair,
  ladv: RegistrationDisciplinePair[] | null,
): LadvLineState {
  if (ladv === null) return { type: 'initial' }
  const match = ladv.find(d => d.discipline === line.discipline)
  if (!match) return { type: 'add' }
  if (match.ageClass !== line.ageClass) return { type: 'update', previousAgeClass: match.ageClass }
  return { type: 'ok' }
}

export function getLadvRemovals(
  editor: RegistrationDisciplinePair[],
  ladv: RegistrationDisciplinePair[] | null,
): RegistrationDisciplinePair[] {
  if (!ladv || ladv.length === 0) return []
  const editorCodes = new Set(editor.map(d => d.discipline))
  return ladv.filter(d => !editorCodes.has(d.discipline))
}

/** Eine Disziplin in E-Mails. */
export interface DisciplineItem {
  label: string
  /** true, solange die Zeile nicht 1:1 bei LADV gemeldet ist (add/initial/update). Fehlt, wenn die E-Mail den Stand nicht zeigt. */
  ladvPending?: boolean
}

/** Formatiert ein Disziplinen-Paar als Anzeige-Label, z. B. `100 m (U18)`. */
export function formatDisciplinePair(pair: RegistrationDisciplinePair): string {
  return `${ladvDisciplineLabel(pair.discipline)} (${ladvAgeClassLabel(pair.ageClass)})`
}

/** Disziplinen ohne LADV-Meldestatus. */
export function buildDisciplineList(disciplines: RegistrationDisciplinePair[]): DisciplineItem[] {
  return disciplines.map(pair => ({ label: formatDisciplinePair(pair) }))
}

/**
 * Annotiert den Wunschstand mit dem LADV-Meldestatus pro Disziplin.
 * Basis ist der Wunschstand; `ladvPending` ist true, solange die Zeile
 * (noch) nicht deckungsgleich bei LADV gemeldet ist.
 */
export function buildDisciplineStatusList(
  wish: RegistrationDisciplinePair[],
  ladv: RegistrationDisciplinePair[] | null,
): DisciplineItem[] {
  return wish.map(line => ({
    label: formatDisciplinePair(line),
    ladvPending: getLadvLineState(line, ladv).type !== 'ok',
  }))
}
