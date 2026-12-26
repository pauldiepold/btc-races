# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**BTC Wettkampfanmeldung** — Wettkampf-Anmeldesystem für den Berlin Track Club. Nuxt 4 Full-Stack-App (SSR + API-Routes via Nitro), deployed auf Cloudflare Pages mit D1-Datenbank via NuxtHub.

## Commands

```bash
pnpm dev              # Dev-Server starten (localhost:3000, wendet Migrationen automatisch an)
pnpm build            # Production build
pnpm typecheck        # TypeScript-Typen prüfen — immer mit Exit-Code prüfen: `pnpm typecheck 2>&1; echo "Exit: $?"`
pnpm lint             # ESLint
pnpm lint:fix         # ESLint mit Auto-Fix

# Browser-Prüfung (eigener Server und eigene Test-DB, siehe docs/agents/testing.md)
pnpm browser:build    # Production build des Arbeitsstands für die Prüfung
pnpm browser:test     # Die vier dauerhaften Abläufe
pnpm browser:run x    # Wegwerf-Skript .browser/scripts/x.ts

# Datenbank
pnpm db:generate      # Migrationen aus Schema-Änderungen generieren
pnpm db:migrate       # Migrationen lokal anwenden
```

**Typecheck/Lint immer wörtlich so ausführen** — keine ad-hoc `| tail`/`| head` oder abweichenden `echo`-Texte anhängen (jede Variante triggert eine neue Permission-Nachfrage):
- `pnpm typecheck 2>&1; echo "Exit: $?"`
- `pnpm lint:fix`

## Architecture

### Stack
- **Frontend**: Nuxt 4, Vue 3, @nuxt/ui (Tailwind-basiert)
- **Backend**: Nitro (Nuxt Server Engine) mit API-Routes und Tasks
- **Datenbank**: Cloudflare D1 (SQLite) via NuxtHub, ORM: Drizzle
- **Auth**: Passwordless Magic-Link via `nuxt-auth-utils` (Cookie-Session)
- **Email**: Provider-Pattern — Console (dev) oder Azure Communication Services (prod)
- **Deployment**: Cloudflare Pages via NuxtHub

### Verzeichnisstruktur
- `app/` — Frontend (pages, components, middleware, emails, assets)
  - `components/` — nach Domäne sortiert, nicht nach Seite: `admin/`, `event/`, `location/`, `member/`, `notification/`, `registration/`, `threads/`. Domänenfreie Bausteine in `app/`, Dateiname = Tag (`AppTopBar`). **Regel:** `app/` importiert nie aus Domänen-Ordnern und kennt keine Domain-Typen. Verschoben wird nur, was ohnehin angefasst wird.
  - `layouts/` — nur `subpage` („Unterseite“): `AppTopBar` statt Header und Footer auf dem Handy. Jede Seite setzt es selbst
- `server/` — Backend (api-routes, db-schema, tasks, email-service, external APIs)
- `shared/` — server- und clientseitig geteilt: Typen (`types/`), reine Funktionen (`utils/`), feste Daten (`data/`)
  - `utils/` — nach Domäne in Ordnern, Domänenfreies direkt darin; Nuxt importiert nur die oberste Ebene automatisch, deshalb immer ausdrücklich über `~~/shared/utils/…` importieren
- `btc-races-v1/` — Altes Vorgänger-Projekt (eingefroren, nicht anfassen)

### Datenbank (Drizzle + NuxtHub)

Schema liegt in `server/db/schema.ts`. Zugriff im Server-Code:
```ts
import { db, schema } from 'hub:db'
```

**Workflow bei Schema-Änderungen:**
1. Schema in `server/db/schema.ts` anpassen
2. `pnpm db:generate` — Migration automatisch generieren lassen
3. `pnpm db:migrate` — lokal anwenden (oder einfach `pnpm dev`)
4. **Niemals** manuell SQL-Migrationsdateien in `server/db/migrations/` erstellen
5. Migrationen innerhalb eines Releases **nur additiv** (expand/contract): kein `DROP TABLE`/`DROP COLUMN`/`RENAME`, kein Drizzle-Tabellen-Rebuild (`__new_`, entsteht z. B. bei NOT NULL/FK-Änderungen). Destruktives erst im Folge-Release, PR mit Label `destructive-migration`. Der CI-Workflow `migration-guard.yml` prüft das. Siehe [ADR-0006](docs/adr/0006-migrationen-nur-additiv.md).
6. Neue Tabelle: in beide Listen von `scripts/mirror-prod-to-preview.sh` eintragen (`TABLE_ORDER`, `DROP_TABLES`). Ein Test prüft das.

Typen für client/server-sharing in `shared/types/` ablegen (auto-importiert):
```ts
export type User = typeof schema.users.$inferSelect
```

## Remote-Datenbanken & Produktion

**Preview-Migrationen führt der Agent selbst aus**, ohne Rückfrage und nur mit `pnpm db:remote:migrate:preview`. Vorher mit `pnpm db:remote:preview` ansehen, was ansteht. Danach im Ergebnis nennen, was angewendet wurde.

**Alles andere, was eine Remote-D1 (`btc-races-prod`, `btc-races-preview`) verändert, führt nur der User aus.** Entscheidend ist die Wirkung, nicht das Tool: Das gilt für `pnpm db:remote:migrate:prod`, `pnpm db:mirror:preview`, `pnpm seed:preview`, `pnpm sync:members:*`, `wrangler d1 migrations apply|execute|import` mit `--remote`, schreibende `cf d1`-Befehle, direkte Aufrufe der Cloudflare-API oder der Cron-Endpunkte sowie für alles, was diese Befehle indirekt auslöst. Diese Schritte nennt man dem User; er führt sie selbst im Terminal aus. Lesende Abfragen (`db:remote:prod`, `db:remote:preview`, `SELECT` per `wrangler d1 execute`) sind erlaubt.

Die Scripts `db:remote:migrate:prod`, `db:mirror:preview`, `seed:preview` und `sync:members:*` verlangen deshalb ein interaktives Terminal und die Eingabe des Datenbanknamens (`scripts/confirm-remote-db.sh`). Diese Sperre nicht umgehen.

**Cloudflare-CLI `cf`:** Arbeitet **ohne** `--remote` direkt auf den Remote-Ressourcen, nur `--local` bleibt lokal. Agenten nutzen `cf` im ganzen Account nur lesend. Für dieses Projekt bleibt Wrangler das Tool, `cf migrate` erst mit #289.

**Anmeldung:** Lokal per `pnpm db:login`. `CLOUDFLARE_API_TOKEN` und `NUXT_CRON_TOKEN` nicht in der Shell exportieren; der API-Token liegt nur als GitHub-Secret.

**Shell:** Heredocs immer quoten (`<<'EOF'`). Text mit Backticks oder `$` nie ungequotet an die Shell geben: Backticks werden sonst als Befehl ausgeführt. Steht im Text ein Kommando wie `pnpm db:remote:migrate:prod`, läuft es dann tatsächlich. Dateien mit Markdown lieber mit dem Write-Tool schreiben.

Deploy-Ziele: `develop` → Preview (D1 `btc-races-preview`, E-Mail-Testmodus), `main` → Produktion. D1-Migrationen laufen beim Deploy **nicht** automatisch: Preview migriert der Agent, Produktion der User.

## Testing

Setup: `vitest`. `pnpm test` (einmalig) / `pnpm test:watch`. Tests in `test/unit/`. Seiten im Browser prüfen: `pnpm browser:*`, Abläufe in `test/browser/flows/`.

**TDD ist der Standard.** Für neue Features und Bugfixes `/mattpocock-skills:tdd` nutzen — test-first, red-green-refactor. `/test` zieht nach der Umsetzung fehlende Tests nach (Backfill).

Was getestet wird, was nicht, und alle Konventionen: **`docs/agents/testing.md`** — verbindlich für beide Skills und für Ad-hoc-Arbeit.

## Commit & GitHub

- Ist eine Umsetzung fertig: ohne Rückfrage auf einem Branch von `develop` (`feat/470-kurzname`) committen, pushen, PR nach `develop` öffnen. Der User prüft auf dem Preview und entscheidet über den Merge.
- Winziges darf direkt auf `develop`, ohne Issue: Die Commit-Message sagt, was und warum. Nie auf `main` committen.
- Jeder PR referenziert ein Issue (`Closes #n` im PR-Text). Gibt es keins: `gh issue create --label session-log` mit Titel aus der Session.
- PRs nach `develop` per Squash mergen: PR-Titel und PR-Text werden zur Commit-Message, der Titel folgt deshalb dem Format unten.
- Braucht eine Änderung beim Release Handarbeit oder eine Prüfung auf Prod (Secret, einmaliger Klick, echter Versand, Cron), bekommt der PR-Text den Abschnitt `## Beim Release`. Der Skill `/release` sammelt diese Abschnitte ein.
- Nach `main` geht es nur über `/release`, auch bei Hotfixes.
- Format: `<type>(<scope>): <kurze deutsche Beschreibung>` — Types: feat | fix | refactor | docs | chore | test.
- Kein `Co-Authored-By`.
- Mergebar, sobald `ci` und `migration-guard` grün sind. Nie auf den Check „Cloudflare Pages“ warten, also kein `gh pr checks --watch` ohne Auswahl.

## Wohin mit Wissen

Es gibt keine Feature-Übersicht zum Nachtragen. Festgehalten wird nur, was der Code nicht selbst zeigt, an genau einer Stelle:

- Fachbegriffe und Regeln der Domäne: `GLOSSARY.md`
- Schwer umkehrbare Entscheidungen mit echten Alternativen: `docs/adr/`
- UI-Regeln, die für mehrere Seiten gelten: `docs/agents/design.md` und die Dateien, auf die es verweist
- Alles andere: als Kommentar an der Stelle im Code


## Neue E-Mail Templates

- Email-Templates: "Dev-Server nach neuen Templates neu starten" ist ein nicht-offensichtlicher Gotcha

## Agent skills

### Issue tracker

Issues leben in GitHub Issues (`pauldiepold/btc-races`), verwaltet über die `gh` CLI. Siehe `docs/agents/issue-tracker.md`.

### Triage labels

Kanonische Default-Namen: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. Siehe `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` am Repo-Root. Siehe `docs/agents/domain.md`.

### Design

Vor jeder Arbeit an Seiten, Sheets oder Styles lesen: `docs/agents/design.md` (Prinzipien, App-Bausteine, Rezept für neue Seiten, Stolperfallen). Für Listen und Zurück dazu `design-listen.md`, für Formulare `design-formulare.md`.
