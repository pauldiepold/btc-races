# Listen, Daten im Speicher und Zurück

Ergänzt `design.md`.

## Liste im Speicher

- `useCachedList` zeigt den letzten Stand im ersten Render und lädt danach neu. Schlägt das fehl, bleibt er stehen, dazu ein Toast. Ist die Liste auf einer Seite nur Zusatz, etwa als Zahl im Profil: ohne `staleTitle`, dann gibt es keinen Toast, und `outdated` sagt, wann ein fester Text ohne Zahl hingehört.
- **Was gerade zu sehen ist, lädt still neu, wenn die App nach vorn kommt** (`useForegroundReload`). `useCachedList` bringt das mit, eine neue Seite mit eigenen Daten bindet es mit `catchUp` ein. Ausgenommen sind Formulare und Kommentare, die das Polling holt.
- Einen Toast bekommt nur, wer etwas ausgelöst hat (Seitenbesuch, eigene Änderung): `update`. Alles andere, auch der neue Tag, lädt mit `catchUp` still.
- `refresh` leert bei einem Fehler die Daten und ist nur für „Erneut versuchen“ ohne Liste. Bei Event und Beitrag heißt das Gegenstück ohne Leeren `reload` (`useEventDetail`, `useEventThread`).
- Filtert der Server, liegt je Filter eine eigene Liste im Speicher. Die Komponente mit der Liste lädt dann selbst und bekommt den Filter als `:key`. „Ältere laden“ fragt mit höherem `limit` alles noch einmal ab, so stimmt auch der Stand der oberen Zeilen. Vorbild `NotificationJobList`.
- Wer Status, Zusagen oder LADV-Todos eines Events ändert, ruft danach `refreshEventLists()` auf. `reload` der Event-Seite tut das schon.
- Den aktuellen Stand mit `readCachedData` lesen. `payload.data` kennt nur, was `useAsyncData` selbst geladen hat.
- `useAsyncData` lädt bei vorhandenem Cache nicht neu. Die Seite stößt das nach dem Einhängen selbst an.

## Zurück an dieselbe Stelle

- Die Scroll-Position stimmt nur, wenn die Seite im ersten Render ihre volle Höhe hat. Ohne Stand im Speicher deshalb: vorwärts Platzhalter, mit Zurück auf die Daten warten (`history.state.forward`).
- Lädt eine Liste neben etwas, das über ihr erscheinen kann, hält sie ihre Platzhalter, bis beides feststeht (`hold` in `NotificationJobList`). Weiß erst der Browser, ob dort etwas erscheint, beim Aufbau entscheiden und dabei bleiben (Vorbild `usePushNotice`).
- Steuert die Seite ihren Scroll-Stand selbst, braucht sie `scrollToTop: false`, gilt das nur für manche Adressen, eine Funktion (Vorbild Beitrag mit `postStart`).
- `sr-only`-Text in einer Liste braucht einen Vorfahren mit `relative`. Sonst wirkt `overflow-anchor: none` am Dokument in Chrome nicht.

## Filter in der Adresse

- Der Filter gilt sofort, die Adresse zieht nach und ersetzt den Verlaufseintrag. Änderungen nur über `change` aus `useListFilter`, es richtet auch den Listenanfang aus.
- Hat die Seite weitere Sheets, etwa für die Sortierung oder zu einer Zeile, `sheetOpen` auch bei ihnen setzen (Vorbild `app/pages/admin/mitglieder.vue`). Sonst landet eine eben getippte Suche in deren Verlaufseintrag und geht beim Schließen verloren.
- Unbekannte und widersprüchliche Werte aus der Adresse verwirft `parse` still (Vorbild `parseEventFilter`).
- Der Hauptbutton im Filter-Sheet nennt die Trefferzahl.

## Klebendes über der Liste

Was über der Liste klebt, erhöht `--event-filters-top`. Daraus und aus der Höhe der aktiven Filter wird `--event-list-top`, die Oberkante der Monate. Andere Listen haben eigene Namen nach demselben Muster (`--thread-list-top`, `--member-…`, `--job-…`).
