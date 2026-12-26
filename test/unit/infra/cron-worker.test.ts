import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CRON_TARGETS } from '~~/cron-worker/src/targets'

/** Der Worker verwirft eine Zeit ohne Ziel mit einer Warnung im Log, sonst fällt es niemandem auf. */
const config = readFileSync('cron-worker/wrangler.toml', 'utf-8')

function configuredCrons(section: string): string[] {
  const list = config.match(new RegExp(`^\\[${section}\\]\\ncrons = \\[\\n([^\\]]*)^\\]`, 'm'))
  if (!list) throw new Error(`${section} not found`)
  return [...list[1]!.matchAll(/^\s*"([^"]+)"/gm)].map(match => match[1]!)
}

const production = configuredCrons('triggers')
const preview = configuredCrons('env.preview.triggers')
const pathOf = (cron: string) => CRON_TARGETS[cron]?.path

describe('cron worker', () => {
  it('has a target for every configured time and no other targets', () => {
    expect(Object.keys(CRON_TARGETS).sort()).toEqual([...new Set([...production, ...preview])].sort())
  })

  it.each(Object.values(CRON_TARGETS))('calls an endpoint that exists: $path', ({ path }) => {
    expect(existsSync(`server${path}.post.ts`)).toBe(true)
  })

  it('syncs LADV in the morning and sends the reminders afterwards', () => {
    expect(production).toEqual(expect.arrayContaining(['0 7 * * *', '15 7 * * *']))
    expect(pathOf('0 7 * * *')).toBe('/api/cron/sync-ladv-events')
    expect(pathOf('15 7 * * *')).toBe('/api/cron/send-reminders')
  })

  it('sends the weekly overview on Sunday evening', () => {
    // Cloudflare zählt ab Sonntag: 1 = Sonntag.
    expect(production).toContain('0 17 * * 1')
    expect(pathOf('0 17 * * 1')).toBe('/api/cron/send-weekly-overview')
  })

  it('only processes the queue on preview', () => {
    expect(preview.map(pathOf)).toEqual(['/api/cron/process-notifications'])
  })
})
