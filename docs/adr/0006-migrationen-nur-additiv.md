# D1-Migrationen sind innerhalb eines Releases nur additiv (expand/contract)

Eine Migration und der Code, der sie braucht, gehen nie atomar live. Heute wird manuell zuerst migriert und dann gemergt. Später (#289) wendet die Pipeline zuerst die Migration an und deployt danach. In beiden Fällen läuft die **alte** Code-Version eine Weile gegen das **neue** Schema: Sekunden bis Minuten, beim manuellen Weg auch Stunden. Betroffen sind die App und alle Cron-Jobs, etwa die Notification-Queue, die jede Minute läuft. Deshalb gilt: Eine Migration darf in dem Release, mit dem sie ausgeliefert wird, nur **erweitern** (neue Tabellen, neue nullable Spalten oder Spalten mit Default, neue Indizes). Destruktives (Spalte/Tabelle droppen, umbenennen, NOT NULL nachziehen, Tabelle neu aufbauen) kommt erst in einem **Folge-Release**, sobald kein deployter Code mehr davon liest.

## Considered Options

- **Nur additiv, Contract im Folge-Release** *(gewählt)*: Alter und neuer Code vertragen beide Schemata. Der Preis: Umbenennungen und Aufräumarbeiten brauchen zwei Releases, und zwischenzeitlich gibt es tote Spalten.
- **Code und Migration exakt gleichzeitig ausrollen**: Auf Cloudflare mit D1 nicht möglich. Es gibt keine Transaktion über Schema und Deployment hinweg.
- **Destruktive Migrationen mit Wartungsfenster**: Für eine Vereins-App mit minütlichem Cron unverhältnismäßig, und man vergisst es leicht.

## Consequences

- Drizzle baut SQLite-Tabellen bei vielen Änderungen neu auf (`__new_x`, `DROP TABLE`, `ALTER TABLE … RENAME`), z. B. bei NOT NULL oder FK-Änderungen. Solche generierten Migrationen gelten als destruktiv und gehören in einen Contract-Schritt.
- Ein CI-Check soll destruktive Statements in neuen Migrationen erkennen. Bewusste Ausnahmen werden per PR-Label freigegeben.
