# btc-races Cron-Worker

Cloudflare Worker, der zeitgesteuert Cron-Endpoints der Nuxt-App pingt.
Separat vom Haupt-Projekt, weil Cloudflare Pages keine nativen Cron Triggers unterstützt.

## Schedules

Production, alle Zeiten in UTC. Berlin ist im Winter eine, im Sommer zwei Stunden weiter.

| Cron (UTC)  | Berliner Zeit (Winter/Sommer) | Endpoint                               | Zweck                                                   |
| ----------- | ----------------------------- | -------------------------------------- | ------------------------------------------------------- |
| `* * * * *` | jede Minute                   | `POST /api/cron/process-notifications` | Queue abarbeiten, höchstens 50 Zustellungen pro Lauf    |
| `0 1 * * *` | täglich 2:00/3:00             | `POST /api/cron/sync-ladv-events`      | LADV-Sync                                               |
| `0 2 * * 7` | Samstag 3:00/4:00             | `POST /api/cron/cleanup-notifications` | Alte Done-Jobs entfernen (90 Tage)                      |
| `0 3 * * *` | täglich 4:00/5:00             | `POST /api/cron/sync-members`          | Campai-Sync, antwortet mit 500, wenn die Notbremse greift oder Campai keine Mitglieder liefert |
| `0 7 * * *` | täglich 8:00/9:00             | `POST /api/cron/send-reminders`        | Reminder-Jobs anlegen (N-06/07/08)                      |

Preview hat eine eigene Liste mit nur einem Eintrag und zeigt auf die develop-URL. LADV- und Campai-Sync laufen dort nicht automatisch.

| Cron (UTC)  | Endpoint                               | Zweck            |
| ----------- | -------------------------------------- | ---------------- |
| `0 * * * *` | `POST /api/cron/process-notifications` | Queue abarbeiten |

Ein neuer Zeitplan braucht zwei Einträge: den Ausdruck in `wrangler.toml` und die Zuordnung zum Endpoint in `src/index.ts`. Wochentage zählt Cloudflare ab Sonntag (1 = Sonntag, 7 = Samstag). Der kostenlose Workers-Plan erlaubt höchstens 5 Cron-Trigger pro Account, Production und Preview haben zusammen 6.

## Setup

```bash
cd cron-worker
pnpm install

# Secret setzen (muss zum NUXT_CRON_TOKEN der Nuxt-App passen)
pnpm secret:set           # Prod
pnpm secret:set:preview   # Preview
```

## Deploy

```bash
pnpm deploy           # Production (btc-races-cron)
pnpm deploy:preview   # Preview (btc-races-cron-preview)
```

## Logs live mitlesen

```bash
pnpm tail
pnpm tail:preview
```

## Lokal testen

```bash
pnpm dev
# Dann im zweiten Terminal:
curl -X POST http://localhost:8787/__scheduled?cron=*+*+*+*+*
```
