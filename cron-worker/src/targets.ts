export interface CronTarget {
  path: string
  description: string
}

/**
 * Welche Zeit aus `wrangler.toml` welchen Endpunkt aufruft, für Produktion und Preview zusammen.
 * `test/unit/infra/cron-worker.test.ts` hält beide Listen gleich.
 */
export const CRON_TARGETS: Record<string, CronTarget> = {
  '* * * * *': { path: '/api/cron/process-notifications', description: 'process queue' },
  '0 * * * *': { path: '/api/cron/process-notifications', description: 'process queue' },
  '0 2 * * 7': { path: '/api/cron/cleanup-notifications', description: 'cleanup notifications' },
  '0 3 * * *': { path: '/api/cron/sync-members', description: 'sync Campai members' },
  '0 7 * * *': { path: '/api/cron/sync-ladv-events', description: 'sync LADV events' },
  '15 7 * * *': { path: '/api/cron/send-reminders', description: 'send reminders and LADV todos' },
  '0 17 * * 1': { path: '/api/cron/send-weekly-overview', description: 'send weekly overview' },
}
