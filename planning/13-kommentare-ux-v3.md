# Kommentare UX v3: Chat-Strom mit Aktions-Sheet

> Übergabe aus einer Design-Session (claude.ai Canvas „Kommentare v3“, Artboard „Chat-Strom mit Aktions-Sheet“).
> Der Canvas ist privat. Dieses Dokument ist die vollständige Spezifikation.
> Falls `planning/design/kommentare-v3.html` existiert: das ist der HTML-Export des Artboards, nur als visuelle Referenz.

## Ziel

Die bestehenden Kommentare (`app/components/threads/*`, `EventComments.vue`, `pages/beitraege/[id].vue`) bekommen ein Chat-Layout, das auf dem Handy bedienbar ist. Backend-Regeln, Polling und Notifications bleiben unverändert.

## Entscheidungen

1. **Event-Seite: Reihenfolge aufsteigend** (älteste oben, neueste unten), wie auf der Beitragsseite. Ersetzt PRD `12-threads-und-kommentare-prd.md` B1 für die Event-Seite.
    - Begründung: Links/rechts ausgerichtete Sprechblasen liest man von oben nach unten. Absteigend mit Blasen liest sich rückwärts.
    - Gegen endloses Scrollen: Es werden nur die **letzten 6 Kommentare** gezeigt. Darüber steht der Button „N ältere Kommentare anzeigen“, der den Rest einblendet (rein clientseitig, die Daten sind schon geladen).
    - Eingabe **unter** dem Strom, nicht sticky, kein Auto-Scroll auf der Event-Seite.
    - Als ADR festhalten: `docs/adr/0006-event-kommentare-aufsteigend.md`.
2. **Aktionen per Tap → Bottom-Sheet** (`UDrawer`, Nuxt UI v4). Die Hover-Toolbar in `CommentItem.vue` (`group-hover:flex`) entfällt komplett, weil Hover auf Touch-Geräten nicht funktioniert.
    - **Jede** nicht gelöschte Sprechblase ist ein `<button>` und öffnet das Sheet, auch fremde Kommentare für normale Mitglieder.
    - Gelöschte Kommentare (Tombstone) sind nicht antippbar.
3. **Kein „Melden“.**
4. **Eingabe kompakt:** einzeiliges, mitwachsendes Feld + quadratischer Senden-Button. Die Reiter Schreiben/Vorschau und das Label „Markdown“ entfallen. Markdown wird weiterhin gerendert.
5. **Avatare** an fremden Kommentaren.

## Sheet-Inhalt

Kopfzeile (klein, muted): `Dein Kommentar · 09:02` bzw. `<Autor> · 09:02`.

Aktionen in dieser Reihenfolge, nur wenn erlaubt (Rechte aus `useThreadComments`, Server bleibt SSOT):

| Aktion | Sichtbar wenn | Verhalten |
|---|---|---|
| Anheften / Lösen | `canPinComment(c)` | `togglePin(c)`. Sind schon 3 angeheftet und `c` ist nicht angeheftet: Eintrag deaktiviert, rechts Hinweis „max. 3 angeheftet“. Toast „Angeheftet“ / „Gelöst“. Icon `i-ph-push-pin` in Primary. |
| Bearbeiten | `canEditComment(c)` | Sheet schließen, Inline-Edit starten (bestehendes `startEditComment`). |
| Text kopieren | immer (nicht gelöscht) | `navigator.clipboard.writeText(c.body)` (Markdown-Rohtext), Toast „Text kopiert“. |
| Löschen | `canDeleteComment(c)` | Text in Error-Farbe. Zeigt **im selben Sheet** einen Bestätigungsschritt: Titel „Kommentar löschen?“, Text „Im Verlauf steht danach „Kommentar gelöscht“.“, Buttons Abbrechen (outline) / Löschen (error, solid). Ersetzt das bisherige `confirm()`, falls vorhanden. Toast „Kommentar gelöscht“. |

Der Kommentar, zu dem das Sheet gehört, bekommt währenddessen einen Rahmen in Primary (`border-primary`), damit klar ist, worauf sich das Sheet bezieht. Tipp auf das Overlay schließt das Sheet. Fokus geht beim Schließen zurück auf die Blase.

## Kommentar-Layout (`CommentItem.vue` / `CommentList.vue`)

- **Eigene** Kommentare rechts: `bg-primary/15`, Rahmen `border-primary/25`, kein Avatar, kein Name.
- **Fremde** links: `bg-elevated border border-default`, Avatar 28 px (`UAvatar`, Fallback Initialen) **neben der letzten Blase einer Folge**, Name über der **ersten** Blase einer Folge.
- Coaches/Admins: Avatar mit `ring-2 ring-primary`, hinter dem Namen ein kleines „Coach“ in Primary.
- **Folge** = direkt aufeinanderfolgende Kommentare derselben Person ohne Tages-Trenner dazwischen. Innerhalb einer Folge 2–3 px Abstand, zwischen Folgen 14 px.
- Zeitzeile (`text-xs text-muted`, nicht `dimmed`: Kontrast) nur unter der **letzten** Blase einer Folge: `09:41`, dazu ` · bearbeitet` und vorn `Angeheftet · ` falls angeheftet.
- **Tages-Trenner** zwischen Tagen: Linie – `GESTERN` / `HEUTE` / `Mo, 15. Dez` (eyebrow-Stil) – Linie.
- Max. Breite einer Blase 78 %. Radius `--ui-radius`.
- Tombstone bleibt wie bisher (gestrichelt, kursiv, „Kommentar gelöscht“).
- Inline-Edit: Textarea an der Stelle der Blase mit Rahmen in Primary, darunter rechts Abbrechen / Speichern.

## Wichtig-Block (`PinnedComments.vue`)

Bleibt oberhalb des Stroms. Kompakter: pro Eintrag Pin-Icon links, darüber `Autor · Coach` in Primary (`text-xs font-semibold`), Text darunter. Mehrere Einträge durch `border-primary/20` getrennt.

## Backend-Ergänzung

`CommentWithAuthor` braucht für Avatare `authorAvatarUrl: string | null` (und für die Coach-Markierung `authorRole` oder `authorIsCoach`). Muster wie `server/api/admin/members.get.ts`: `avatarSmall ? \`/api/avatar/${userId}\` : null`. Anpassen in `server/threads/list-comments.ts` (+ Persistence-Query) und dem Typ in `shared/types/threads.ts`.

## Reihenfolge der Umsetzung (je ein PR, jeweils lauffähig)

1. **Avatare + Gruppierung + Tages-Trenner:** Backend-Feld, `CommentItem`/`CommentList`. Hover-Toolbar noch drin lassen.
2. **Aktions-Sheet:** neue Komponente `threads/CommentActionsSheet.vue`, Hover-Toolbar raus, Kopieren + Lösch-Bestätigung.
3. **Kompakte Eingabe:** `CommentComposer.vue` vereinfachen (Enter = Zeilenumbruch auf Mobile, Cmd/Ctrl+Enter sendet weiterhin; Senden-Button 44×44).
4. **Event-Seite aufsteigend:** `EventComments.vue` (Reverse raus, „ältere anzeigen“, Composer unter den Strom) + ADR 0006 + PRD B1 als „überholt durch ADR 0006“ markieren.

Nach jedem Schritt: `pnpm typecheck 2>&1; echo "Exit: $?"` und `pnpm lint:fix`. Unit-Tests für die Gruppierungslogik (reine Funktion, z. B. `shared/utils/comment-grouping.ts`: Liste → Items mit `showName`, `showAvatar`, `showMeta`, Trennern).

## Nicht in Scope

Melden, Reactions, Mentions, Read-State, Änderungen an Rechten oder Polling.