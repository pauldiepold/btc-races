# Änderung: Ruhigere Zeile in der Event-Liste

Stand: 22. Dezember 2026, geprüft am Code von `feat/event-liste-app` (a4c566a). Mit Paul abgestimmt.

Die Zeile zeigt dieselben Angaben mit weniger Farbe und ohne farbige Kästen. Einzige Ausnahme ist die Priorität. Diese Änderung ersetzt „Zeile“, „Status und Meldeschluss in Zeile 3“ und die zugehörigen Maße in der Design-Spec der Event-Liste. Bild: `zeile-neu.png`.

**Wann:** vor #340, denn „Vergangene Events“ nutzt dieselbe Zeile.

## Aufbau

| Platz | Inhalt |
| --- | --- |
| Datumsspalte | Unverändert |
| Zeile 1 | Name, rechts der eigene Status als Icon. Das Icon der Art entfällt |
| Zeile 2 | Unverändert: Startzeit und Ort, rechts die Zahl der Zusagen |
| Zeile 3 | Priorität im Kasten, dann die Angaben unten, getrennt mit „ · “. Entfällt, wenn nichts zutrifft |

**Reihenfolge in Zeile 3** nach der Priorität:

1. „Abgesagt“
2. Strecke, Meisterschaft, WRC. Hat ein Wettkampf nichts davon, steht hier „Wettkampf“
3. Meldeschluss, Regeln und Texte wie bisher
4. LADV-Todos, nur für Admins und Superuser

## Eigener Status

| Status | Icon | Farbe | Name für Screenreader |
| --- | --- | --- | --- |
| `registered` | `i-ph-check-circle-fill` | `--status-positive` | Angemeldet |
| `yes` | `i-ph-check-circle-fill` | `--status-positive` | Dabei |
| `maybe` | `i-ph-question-fill` | `text-muted` | Vielleicht |
| `canceled` | `i-ph-x-circle-fill` | `text-muted` | Abgemeldet |
| `no` | `i-ph-x-circle-fill` | `text-muted` | Nicht dabei |

- Ohne Antwort steht kein Icon, der Name nutzt dann die ganze Breite.
- Das Icon hat `role="img"` und `aria-label`, am Desktop zusätzlich `title`.
- Ist das Event abgesagt, entfällt das Icon.

## Farben und Maße

| Element | Wert |
| --- | --- |
| Status-Icon | 20 px, mittig zur ersten Zeile des Namens, 8 px Abstand |
| Priorität | `EventPriorityBadge` wie bisher (`subtle`), am Anfang von Zeile 3, 8 px Abstand danach, ohne Trennpunkt |
| Zeile 3 | 14 px, Zeilenhöhe 20 px, `text-muted`, kein Icon. 2 px Abstand nach oben, mit Priorität 4 px. Bricht nur zwischen Angaben um |
| Knapper Meldeschluss | `--status-tentative`, halbfett |
| Übriger Meldeschluss | `text-muted` |
| LADV-Todos | `text-default`, halbfett, ohne Rahmen |
| „Abgesagt“ | `--status-negative`, halbfett. Der Name ist durchgestrichen und wie die Startzeit `text-muted` |
| Innenabstand der Zeile | 13 px oben und unten |
| Trennlinien | Beginnen am Text statt am Rand (nach der Datumsspalte), enden 16 px vor dem Rand. Nach der letzten Zeile eines Monats keine |
| Monat | Ohne Linie, 14 px Abstand oben, 2 px unten, Höhe 38 px |

## Umsetzung

- `EventListRow.vue`: `STATUS_BADGES` wird zur Tabelle der Icons oben. `REGISTRATION_STATUS_CLASSES` bleibt für andere Seiten unverändert.
- `EventList.vue`: Linien von `li` in die Zeile verschieben. `scroll-mt` rechnet heute mit 39 px Monatshöhe, neu sind es 38 px.
- `EventListSkeleton.vue`: Höhen, Linien und Monat anpassen, dazu rechts Platzhalter für das Status-Icon.
- Unbenutzt gewordenes `--status-tentative-border` entfernen, falls es niemand mehr nutzt.
- Gäste sehen kein Status-Icon, sonst dieselbe Zeile.

## Abnahme

1. Sieht aus wie `zeile-neu.png`, dunkel und hell, bei 360 px und am Desktop.
2. Ein Training ohne Besonderheit hat zwei Zeilen, auch wenn ich zugesagt habe.
3. Alle fünf Status, abgesagt mit und ohne Zusage, Wettkampf ohne Strecke, nur Priorität, zwei LADV-Todos mit langem Namen.
4. Screenreader liest den Status und die Priorität vor.
5. Beim Laden springt nichts.
6. Der klebende Monat verdeckt beim Scrollen die Zeilen darunter vollständig.
