import { readFileSync } from 'node:fs'
import { getTableName, is } from 'drizzle-orm'
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'

/** `db:mirror:preview` leert Preview zuerst: Fehlt dort eine Tabelle, bricht es mit leerer Datenbank ab. */
const script = readFileSync('scripts/mirror-prod-to-preview.sh', 'utf-8')

function listedTables(name: string): string[] {
  const list = script.match(new RegExp(`^${name}=\\(\\n([^)]*)\\)`, 'm'))
  if (!list) throw new Error(`${name} not found`)
  return list[1]!.trim().split(/\s+/)
}

const tables = Object.values(schema).filter(value => is(value, SQLiteTable))
/** [Tabelle, Tabelle, auf die sie verweist] */
const references = tables.flatMap(table => getTableConfig(table).foreignKeys
  .map(key => [getTableName(table), getTableName(key.reference().foreignTable)] as const)
  .filter(([child, parent]) => child !== parent))

describe('mirror script', () => {
  it.each(['TABLE_ORDER', 'DROP_TABLES'])('lists every table of the schema in %s', (name) => {
    expect(listedTables(name).sort()).toEqual([...tables.map(table => getTableName(table)), 'd1_migrations'].sort())
  })

  it('fills a table after the ones it refers to and drops it before them', () => {
    const fill = listedTables('TABLE_ORDER')
    const drop = listedTables('DROP_TABLES')

    expect(references.length).toBeGreaterThan(0)
    expect(references.filter(([child, parent]) => fill.indexOf(child) < fill.indexOf(parent))).toEqual([])
    expect(references.filter(([child, parent]) => drop.indexOf(child) > drop.indexOf(parent))).toEqual([])
  })
})
