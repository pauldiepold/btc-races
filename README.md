# BTC Wettkampfanmeldung

Die Vereins-App des Berlin Track Club: Wettkämpfe, Trainings und Social-Events ansehen, sich anmelden und darüber austauschen.

- **Events:** Kommende und vergangene Events mit Filtern und Suche. Wettkämpfe sind öffentlich, alles andere ist nur für Mitglieder.
- **Anmeldungen:** Zu- und Absagen, bei LADV-Wettkämpfen mit Disziplinen. Coaches pflegen den Stand der Meldung bei LADV.
- **Beiträge und Kommentare:** Austausch im Verein, in Räumen oder direkt am Event.
- **Benachrichtigungen:** Push und E-Mail, je Thema einstellbar. Die App lässt sich auf dem Handy installieren.
- **Verwaltung:** LADV-Todos, Mitglieder, Versand und Abgleich mit Campai und LADV.

Technik: Nuxt 4 mit Nuxt UI, Drizzle und Cloudflare D1 über NuxtHub, deployt auf Cloudflare Pages.

## Lokal starten

Node steht in `.node-version`, pnpm in `package.json`.

```bash
pnpm install
cp .env.example .env   # Werte eintragen
pnpm dev               # http://localhost:3000, wendet Migrationen an
```

## Weiterlesen

- [`CLAUDE.md`](./CLAUDE.md): Befehle, Aufbau, Regeln für Datenbank und Commits
- [`GLOSSARY.md`](./GLOSSARY.md): Fachbegriffe
- [`docs/adr/`](./docs/adr/): Entscheidungen
- [`docs/agents/`](./docs/agents/): Design, Tests, Issue-Tracker
- [`cron-worker/README.md`](./cron-worker/README.md): zeitgesteuerte Aufgaben
