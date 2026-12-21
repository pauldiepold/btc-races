import { describe, expect, it } from 'vitest'
import { findDestructiveStatements } from '~~/scripts/migration-guard'

describe('findDestructiveStatements', () => {
  it('accepts purely additive migrations', () => {
    const sql = [
      'CREATE TABLE `foo` (`id` integer PRIMARY KEY NOT NULL);',
      '--> statement-breakpoint',
      'ALTER TABLE `users` ADD `last_login_at` integer;',
      '--> statement-breakpoint',
      'CREATE INDEX `foo_idx` ON `foo` (`id`);',
    ].join('\n')
    expect(findDestructiveStatements(sql)).toEqual([])
  })

  it('flags DROP TABLE', () => {
    const findings = findDestructiveStatements('DROP TABLE `sent_emails`;')
    expect(findings).toEqual([{ statement: 'DROP TABLE `sent_emails`', reason: 'DROP TABLE' }])
  })

  it('flags DROP COLUMN with and without the COLUMN keyword', () => {
    expect(findDestructiveStatements('ALTER TABLE `users` DROP COLUMN `name`;')[0]?.reason).toBe('DROP COLUMN')
    expect(findDestructiveStatements('ALTER TABLE `users` DROP `name`;')[0]?.reason).toBe('DROP COLUMN')
  })

  it('flags renames of tables and columns', () => {
    expect(findDestructiveStatements('ALTER TABLE `a` RENAME TO `b`;')[0]?.reason).toBe('RENAME')
    expect(findDestructiveStatements('ALTER TABLE `a` RENAME COLUMN `x` TO `y`;')[0]?.reason).toBe('RENAME')
  })

  it('reports the Drizzle table rebuild pattern as rebuild', () => {
    const sql = [
      'PRAGMA foreign_keys=OFF;--> statement-breakpoint',
      'CREATE TABLE `__new_users` (`id` integer PRIMARY KEY NOT NULL, `email` text NOT NULL);',
      '--> statement-breakpoint',
      'INSERT INTO `__new_users`("id", "email") SELECT "id", "email" FROM `users`;--> statement-breakpoint',
      'DROP TABLE `users`;--> statement-breakpoint',
      'ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint',
      'PRAGMA foreign_keys=ON;',
    ].join('\n')
    const reasons = findDestructiveStatements(sql).map(f => f.reason)
    expect(reasons).toContain('Tabellen-Rebuild (__new_)')
    expect(reasons).toContain('DROP TABLE')
  })

  it('does not block DROP INDEX', () => {
    expect(findDestructiveStatements('DROP INDEX `foo_idx`;')).toEqual([])
  })

  it('is case-insensitive', () => {
    expect(findDestructiveStatements('drop table foo;')[0]?.reason).toBe('DROP TABLE')
  })

  it('ignores keywords inside SQL comments', () => {
    expect(findDestructiveStatements('-- DROP TABLE foo\nCREATE TABLE bar (id integer);')).toEqual([])
  })
})
