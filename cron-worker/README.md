# btc-races Cron-Worker

Cloudflare Worker, der zeitgesteuert Cron-Endpoints der Nuxt-App pingt.
Separat vom Haupt-Projekt, weil Cloudflare Pages keine nativen Cron Triggers unterstützt.

## Schedules

Production, alle Zeiten in UTC. Berlin ist im Winter eine, im Sommer zwei Stunden weiter.

| Cron (UTC)   | Berliner Zeit (Winter/Sommer) | Endpoint                               | Zweck                                                   |
| ------------ | ----------------------------- | -------------------------------------- | ------------------------------------------------------- |
| `* * * * *`  | jede Minute                   | `POST /api/cron/process-notifications` | Queue abarbeiten, höchstens 50 Zustellungen pro Lauf    |
| `0 2 * * 7`  | Samstag 3:00/4:00             | `POST /api/cron/cleanup-notifications` | Alte Done-Jobs entfernen (90 Tage)                      |
| `0 3 * * *`  | täglich 4:00/5:00             | `POST /api/cron/sync-members`          | Campai-Sync, antwortet mit 500, wenn die Notbremse greift oder Campai keine Mitglieder liefert |
| `0 7 * * *`  | täglich 8:00/9:00             | `POST /api/cron/sync-ladv-events`      | LADV-Sync, morgens, weil er Mitglieder über Änderungen benachrichtigt |
| `15 7 * * *` | täglich 8:15/9:15             | `POST /api/cron/send-reminders`        | Erinnerungen an Meldeschluss und Start sowie die täglichen LADV-Todos für Coaches anlegen, nach dem LADV-Sync mit frischen Daten. Antwortet mit 500, wenn einer der beiden Teile gescheitert ist, der andere läuft trotzdem |
| `0 17 * * 1` | Sonntag 18:00/19:00           | `POST /api/cron/send-weekly-overview`  | Wochenübersicht neuer Events per E-Mail anlegen, höchstens eine je Kalendertag |

Preview hat eine eigene Liste mit nur einem Eintrag und zeigt auf die develop-URL. LADV-Sync, Campai-Sync, Erinnerungen, LADV-Todos und Wochenübersicht laufen dort nicht automatisch.

| Cron (UTC)  | Endpoint                               | Zweck            |
| ----------- | -------------------------------------- | ---------------- |
| `0 * * * *` | `POST /api/cron/process-notifications` | Queue abarbeiten |

Ein neuer Zeitplan braucht zwei Einträge: den Ausdruck in `wrangler.toml` und die Zuordnung zum Endpoint in `src/targets.ts`. Ein Test der App prüft, dass beide zusammenpassen (`test/unit/infra/cron-worker.test.ts`). Wochentage zählt Cloudflare ab Sonntag (1 = Sonntag, 7 = Samstag).

**Obergrenze:** Production und Preview haben zusammen 7 Cron-Trigger. Der kostenlose Workers-Plan erlaubt laut [Cloudflare](https://developers.cloudflare.com/workers/platform/limits/) höchstens 5 je Account, der bezahlte 1.000. Sechs hat der Account beim Deploy am 24.12.2026 angenommen. Nach einem Deploy mit neuer Zeit im Log der Action „Deploy Cron Worker“ nachsehen: Dort steht jede angenommene Zeit als `schedule: …`.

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
