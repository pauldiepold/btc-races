---
name: release
description: Release von develop nach main vorbereiten und auf Ansage mergen. Nutzen, wenn der User releasen will oder einen Hotfix auf Produktion braucht.
---

# Release

Tag und GitHub-Release legt `.github/workflows/release.yml` nach jedem Merge nach `main` an, mit Titel und Text des PRs. Der PR-Text ist also die Release-Notiz.

## 1. Bestand aufnehmen

`git fetch origin`, dann:

- **Änderungen:** `git log --first-parent origin/main..origin/develop`. Jeden PR darin mit `gh pr view` lesen, dazu die direkten Commits. Leer heißt: nichts zu releasen, Ende.
- **Migrationen:** neue Dateien aus `git diff --name-only --diff-filter=A origin/main...origin/develop -- server/db/migrations/sqlite/*.sql` gegen `pnpm db:remote:prod` halten. Der Befehl vergleicht Prod mit den Dateien im **aktuellen Checkout**: Fehlt dort eine der neuen Dateien, erst in einen Checkout auf `origin/develop` wechseln.
- **Hinweise:** alle Abschnitte `## Beim Release` aus den PRs, dazu selbst im Diff `origin/main...origin/develop` suchen: neue Env-Variablen (`.env.example`, `runtimeConfig`), `cron-worker/` (deployt sofort beim Merge, auch wenn der App-Build scheitert), Abhängigkeiten von externen Diensten.
- **CI:** Status von `ci` auf `origin/develop`.

Fertig, wenn jeder PR und jeder direkte Commit einem Punkt der Release-Notiz zugeordnet oder bewusst als intern weggelassen ist.

## 2. Release-PR

PR `develop` → `main` öffnen; gibt es schon einen offenen, dessen Text aktualisieren. Titel: `Release: <die ein bis drei wichtigsten Themen>`. Trägt ein enthaltener PR das Label `destructive-migration`, bekommt es auch der Release-PR.

```markdown
## Neu
- **<Bereich>:** <was sich für Mitglieder oder Coaches ändert> (#PR)

## Intern
- <nur Nennenswertes> (#PR)

## Vor dem Merge
- [ ] <offene Migrationen mit Name, Secrets, Einstellungen>

## Danach auf Prod prüfen
- [ ] <konkreter Handgriff und was zu sehen sein muss>
```

Leere Abschnitte weglassen. Unter „Danach auf Prod prüfen“ steht nur, was Preview nicht zeigen kann (echter E-Mail-Versand, Push, Cron, Campai, LADV, Prod-Daten) oder was bei einem Fehler besonders weh tut (Login).

Dem User dasselbe kurz im Chat zeigen, mit Link. Offene Migrationen wendet er selbst an, aus einem Checkout auf dem Stand von `develop`, sonst gehen Migrationen eines Feature-Branches mit auf Prod: `pnpm db:remote:migrate:prod`.

## 3. Merge

Erst wenn der User es sagt. Direkt davor:

- Ist `develop` seit Schritt 1 weitergelaufen, Schritt 1 und 2 für das Neue nachholen und dem User zeigen.
- `pnpm db:remote:prod` zeigt keine Migration des Releases mehr, und „Vor dem Merge“ ist erledigt.
- `ci` und `migration-guard` sind grün.

```bash
gh pr merge <nr> --merge --match-head-commit <geprüfter Commit>
```

Immer Merge-Commit: Ein Squash ließe `develop` und `main` auseinanderlaufen.

Danach prüfen, dass das Release angelegt ist und der Check „Cloudflare Pages“ auf `main` grün ist. Dann dem User den Link und die Liste „Danach auf Prod prüfen“ geben.

## Hotfix

Nur wenn Prod nicht auf den nächsten Release warten kann: Branch von `main`, PR nach `main` mit Merge-Commit, danach `main` in `develop` mergen und pushen.
