# Rollen und Rechte stehen im Code, Rollen werden beim Lesen abgeleitet

Welche Rolle was darf, steht in einer Tabelle im Code (`shared/utils/member/permissions.ts`). Server und Oberfläche fragen mit `can(user, recht)` nach einem Recht, nie nach einer Rolle. Die Rollen eines Mitglieds werden nirgends fertig gespeichert: `memberAccess` leitet sie bei jedem Lesen aus den Campai-Sektionen ab, außer der Superuser hat sie von Hand festgelegt.

Der Verein hat rund 110 Mitglieder und zwei Rollen. Wer was darf, ändert sich selten und dann zusammen mit dem Code. Der Schnitt zwischen Coach und Vorstand war bei der Einführung noch unsicher; so ist er in einer Zeile änderbar.

## Considered Options

- **Tabelle im Code** *(gewählt)*: typsicher, testbar, im Review sichtbar. Preis: Jede Änderung braucht ein Release, auch die neue Vorstand-Sektion mit jeder Amtszeit.
- **Rollen und Rechte in der Datenbank mit Oberfläche**: ohne Release änderbar. Braucht aber mehrere Tabellen, eine Verwaltung und Schutz davor, sich auszusperren.
- **Nur Rollen abfragen** (`isCoach || isBoard`): weniger Umbau. Der Schnitt läge dann verstreut an Dutzenden Stellen, wie vorher bei „Admin“.

Für die Rollen eines Mitglieds:

- **Beim Lesen ableiten** *(gewählt)*: Der Sync kann eine Zuweisung von Hand nicht überschreiben, und eine geänderte Zuordnung gilt sofort nach dem Deploy. Preis: Nach Rollen lässt sich nicht in SQL filtern.
- **Der Sync schreibt die fertigen Rollen**: in SQL filterbar, aber der Sync müsste Zuweisungen erkennen und verschonen, und Änderungen griffen erst nach dem nächsten Lauf.

## Consequences

- `users.role` ist tot und entfällt in einem Folge-Release (ADR 0006).
- Superuser ergeben sich allein aus der E-Mail-Adresse in `server/members/roles.ts`. Ändert sie sich in Campai, muss sie auch dort geändert werden.
