# Event-Detailseite: mehr Farbe und Hierarchie

Stand: 23. Dezember 2026, geprüft am Code von `develop` (950ac9a). Mit Paul abgestimmt, alle offenen Punkte sind entschieden. Bewusst anders als die Bilder: zweite Zeile bei mehrtägigen Events, Priorität ohne Erklärung.

Bilder: `screens/`, alle Zustände zum Nachmessen: `event-detail.html`. Bei Widersprüchen gilt diese Spec.

**Unverändert:** Kopfleiste, Anmelde-Leiste, Hauptnavigation, alle Sheets, Reihenfolge der Abschnitte, Spaltenbreite am Desktop, die Zeile „LADV-Todos offen“.

## Übersicht

| Abschnitt | Änderung | Komponente |
| --- | --- | --- |
| Titelblock | Datumsblatt statt Datumszeile, Titel etwas größer | `EventTitleBlock` |
| Ort, Meldeschluss | Icons in Akzentfarbe, Restzeit als Etikett, weniger Linien | `EventInfo` |
| Absage | Fläche ohne Rahmen, Datum als letzte Zeile | `EventInfo` |
| Anmeldungen | Zahl in Grün, Avatare rechts | `EventRegistrationsRow` |
| Kommentare | Überschrift mit Anzahl führt zum Chat, die Zeile „Alle 4 Kommentare“ entfällt | `EventComments` |
| Details | Links leichter, übrige Angaben als Liste mit Label, neu mit Priorität, Art, Untergrund, Meisterschaft, WRC | `EventDetails` |

## 1. Titelblock

Zeile mit Priorität und Einordnung bleibt, wie sie ist. Titel: 32 px, Zeilenhöhe 1,1. Bei abgesagten Events durchgestrichen.

Darunter, mit 16 px Abstand, das Datumsblatt und rechts daneben (14 px) zwei Textzeilen.

### Datumsblatt

60 px breit, `rounded-md`, Innenabstand 6 px oben und 7 px unten, mittig. Oben der Monat kurz („Jan“, 13/16 px, 600), darunter der Tag ohne führende Null (30/32 px, 700), beides Space Grotesk. Es zeigt immer den ersten Tag.

| Fall | Fläche | Schrift |
| --- | --- | --- |
| Kommend | `--accent-bg-strong` | `--accent-text` |
| Heute, auch an jedem Tag eines laufenden mehrtägigen Events | `bg-primary` | `text-on-primary` |
| Vergangen oder abgesagt | `--ui-border` | `text-muted` |
| Ohne Datum | `--ui-border` | Icon `i-ph-calendar-blank`, 28 px, `text-muted` |

Abgesagt geht vor heute. Das volle Gelb bedeutet damit dasselbe wie „Heute“ in der Event-Liste.

### Textzeilen

Zeile 1: Space Grotesk 700, 21/27 px. Zeile 2: 15/21 px, 500, `text-muted`. Bei abgesagten Events ist auch Zeile 1 `text-muted`.

| Fall | Zeile 1 | Zeile 2 |
| --- | --- | --- |
| Mit Startzeit | „17:00 Uhr“ oder „18:30–20:00 Uhr“ | Tag, siehe unten |
| Ohne Startzeit | der Tag | „Dauer 1 Std. 30 Min.“, falls bekannt |
| Mehrtägig | „9.–16. Apr. 2027“ | „Ab morgen“, bis 60 Tage „Ab Freitag, in 26 Tagen“, weiter weg keine. Vom ersten bis zum letzten Tag „Läuft gerade“, danach oder abgesagt keine |
| Ohne Datum | „Termin offen“ | keine |

Der **Tag**:

| Abstand | Text |
| --- | --- |
| Heute | „Heute“ |
| Morgen | „Morgen“ |
| 2 bis 60 Tage | „Montag, in 26 Tagen“ |
| Weiter weg, vergangen oder abgesagt | „Mo, 18. Jan. 2027“ (`formatEventDay`) |

- Alles in Berliner Zeit und nach Kalendertagen.
- Blatt und Text sind für Screenreader ausgeblendet. Stattdessen steht dort als `sr-only` der bisherige Text aus `formatEventSchedule`, ohne Datum „Termin offen“.
- Die Regeln als reine Funktion nach `shared/utils/`, test-first. Sie braucht nur `EventBasics`, damit der Block aus der Event-Liste kommend sofort vollständig dasteht.

## 2. Ort und Meldeschluss

- Keine Linien mehr über und unter dem Block. Zwischen Ort und Meldeschluss eine Linie ab dem Text (50 px von links) bis zum rechten Rand. Über dem Block 12 px Abstand zum Datumsblatt.
- Icons für Ort und Meldeschluss in `text-primary`, bei abgesagten Events `text-muted`. Das Info-Icon ohne Meldeschluss bleibt `text-muted`.
- `AppListRow` zeichnet Icons fest in `text-muted`. Dafür eine Prop ergänzen, nicht den Slot `leading` nehmen: Der ändert den Innenabstand.
- Meldeschluss: Label „Meldeschluss“ (14/20 px, `text-muted`), darunter das Datum (16 px, 600). Rechts die Restzeit aus `deadlineCountdown` als Etikett statt in Klammern.

| `deadlineUrgency` | Etikett | Icon |
| --- | --- | --- |
| `normal` | `bg-(--ui-border)`, `text-default` | `text-primary` |
| `soon` (bis 3 Tage) | `--status-tentative-bg`, `--status-tentative` | `--status-tentative` |
| `expired` | `bg-(--ui-border)`, `text-muted` | `text-muted` |

Etikett: 14/20 px, 600, Innenabstand 2 × 8 px, `rounded-sm`. Der Hinweis zur Meldung bleibt darunter.

**Beschreibung:** 10 px Abstand nach oben statt 18 px.

**Absage:** `--status-negative-bg` ohne Rahmen, `rounded-sm`. „Abgesagt“ (Space Grotesk 18/24 px, 700, `--status-negative`), darunter der Grund, falls vorhanden, dann „am Di, 22. Dez. 2026“ (14/20 px). Der Hinweis steht weiter direkt unter dem Titelblock.

**Kontrast:** Kleine Schrift auf farbiger oder grauer Fläche hat überall mindestens 4,5:1. Wo oben `text-muted` auf einer Fläche steht (Datumsblatt, Etikett „abgelaufen“, Absagedatum, Name am angehefteten Kommentar), gilt deshalb `--surface-text-muted`.

## 3. Anmeldungen

- Text links, Avatare rechts vor dem Pfeil. Avatare 40 px statt 36 px, Überlappung wie bisher.
- „7 angemeldet“ in Space Grotesk 18/24 px. Nur die Zahl ist farbig: `--status-positive`, 700. Sie ist so groß wie der Text daneben. Bei vergangenen und abgesagten Events ist sie `text-muted`.
- Ohne Zusagen steht der bisherige Text ohne farbige Zahl.
- `registrationSummary` und `guestRegistrationSummary` liefern Zahl und Text dafür getrennt. Die Texte bleiben gleich, der Button liest sich weiter als „7 angemeldet“.
- Das Icon `i-ph-users`, wenn niemand zugesagt hat, entfällt. Der Pfeil steht wie bisher nur, wenn sich die Liste öffnen lässt.
- Linien oben und unten bleiben, in `border-accented`.

## 4. Kommentare

- Überschrift: „Kommentare“ und dahinter die Anzahl (500, `text-muted`), rechts der Pfeil. Mindestens 44 px hoch.
- Überschrift und Vorschau sind zusammen **ein** Link zum Chat. Die Zeile „Alle 4 Kommentare“ entfällt.
- Angehefteter Kommentar: `--accent-bg` ohne Rahmen.
- Ohne Kommentare: keine Zahl, darunter „Noch keine. Schreib den ersten.“ (`text-muted`).
- Konnten die Kommentare nicht geladen werden: keine Zahl, darunter „Alle Kommentare“, damit der Weg in den Chat bleibt.
- `commentPreview` liefert die Anzahl statt der Beschriftung.

## 5. Details

Reihenfolge, jede Angabe nur, wenn es sie gibt:

1. **Links**, ohne Trennlinien, mindestens 48 px hoch, 16 px Schrift in 500, Icon 20 px in `text-muted`: „Alle Wettbewerbe“ (`i-ph-list-bullets`, darunter die Disziplinen), Dokumente (`i-ph-file-text`), „Zu LADV“ oder „Ausschreibung“ (`i-ph-link`). Das Label „Dokument“ entfällt.
2. **Linie**, 16 px Abstand zu beiden Rändern, nur wenn darüber Links stehen.
3. **LADV-Beschreibung:** Label, darunter der Text.
4. **Angaben** als `dl`: Label links (104 px breit, `text-muted`), Wert rechts. 15/22 px, normale Stärke, 6 px Innenabstand oben und unten, keine Linien.

| Label | Wert | Wann |
| --- | --- | --- |
| Priorität | nur der Buchstabe, eine Erklärung liefert bei Bedarf der Coach | gesetzt |
| Art | „Wettkampf · LADV“ oder „Wettkampf“ | nur Wettkampf |
| Untergrund | „Bahn“, „Straße“, „Trail“ | gesetzt |
| Meisterschaft | „Berlin-Brandenburgische Meisterschaft (BBM)“, „Norddeutsche Meisterschaft (NDM)“, „Deutsche Meisterschaft (DM)“ | gesetzt und nicht `none` |
| ohne Label, über die ganze Breite | „World Rankings Competition (WRC)“ | `isWrc` |
| Veranstalter, Ausrichter | wie bisher | wie bisher |
| Erstellt von | wie bisher | wie bisher |

- Die Angaben wiederholen absichtlich die Zeile über dem Titel, hier mit Label und ausgeschrieben. Oben bleiben die Kürzel.
- Bei Training und Social entfallen Priorität bis WRC, dort stünde sonst nur noch einmal die Art.
- `eventChampionshipLabels` bleibt für Liste und Filter bei den Kürzeln, die langen Namen kommen daneben.

## 6. Überschriften und Abstände

| Element | Wert |
| --- | --- |
| „Kommentare“, „Details“ | 22 px, 700, `tracking-[-0.02em]` |
| Abstand vor „Kommentare“ | 22 px, dazu die Höhe des Links |
| Abstand vor „Details“ | 30 px |
| Alle Linien der Seite | `border-accented`, wie in den Listen seit #395 |

## 7. Außerdem nachziehen

- `EventDetailSkeleton` und `EventCommentsSkeleton` an die neuen Höhen, Linien und die Avatare rechts anpassen, ebenso den Platzhalter für den Titelblock in `app/pages/[id]/index.vue`.
- `docs/agents/design.md`, Regel zu Gelb: Auf der Event-Seite stehen auch das Datumsblatt und die Icons von Ort und Meldeschluss in Akzentfarbe. Voll gelb ist das Blatt nur heute.
- `GLOSSARY.md`: **Priorität** legt der Coach für den Verein fest.
- `FEATURES.md`, Eintrag „Event-Detailseite“.

## Abnahme

1. Sieht aus wie die Bilder: Wettkampf dunkel und hell, langer Name bei 360 px, Training heute, abgesagt, mehrtägig, vergangen, ohne Termin. Dazu Desktop.
2. Die Farbe des Datumsblatts stimmt gestern, heute und morgen, auch am zweiten Tag eines mehrtägigen Events und kurz nach Mitternacht.
3. Meldeschluss in 4 Tagen, in 3 Tagen, heute und abgelaufen.
4. Aus der Event-Liste kommend und mit Zurück aus dem Chat springt nichts.
5. Gast: Zahlen, kein Abschnitt Kommentare, „Einloggen“ wie bisher.
6. Admin mit offenen LADV-Todos: Die Zeile steht weiter direkt über den Anmeldungen.
7. Screenreader liest das volle Datum einmal vor, die Anmeldungen als „7 angemeldet“ und die Kommentare als einen Link.
