# Spec: Event-Liste mobil

Stand: 22. Dezember 2026

Die Startseite wird eine kompakte Liste mit Monatsabschnitten, der Art-Filter schwebt über der Navigation, und vergangene Events bekommen eine eigene Seite. Die Spec gilt für Handys ab 360 px Breite und für den Desktop, jeweils dunkel und hell. Gezeichnet ist jeder Zustand: Bilder in `screens/`, dasselbe mit exakten Maßen und Farben als HTML in `event-liste.html`. Die Bilder zeigen Beispieldaten. Bei Widersprüchen gilt diese Spec.

**Überholt:** „Zeile“, „Status und Meldeschluss in Zeile 3“ und die zugehörigen Maße ersetzt [`../liste-ruhiger/spec.md`](../liste-ruhiger/spec.md). Die Bilder hier zeigen noch die alte Zeile.

## 1. Entscheidungen

Alle Punkte sind mit Paul abgestimmt.

| Entscheidung | Begründung | Preis |
| --- | --- | --- |
| Startseite zeigt nur kommende Events | Hauptzweck ist, das nächste Event zu finden | „Alle Events“ entfällt |
| Vergangene Events auf eigener Seite, neueste zuerst | Werden selten gesucht, das Uhr-Icon genügt | Ein Tipp mehr |
| Art-Filter schwebt unten, alle anderen Filter im Sheet | Art ist der wichtigste Filter und liegt am Daumen | Leiste und Navigation verdecken unten Inhalt |
| Zeilen mit Datumsspalte und Monatsabschnitten statt Karten | Mehr Events je Bildschirm, gleiche Bausteine wie die Detailseite | – |
| Kein Zu- oder Absagen in der Liste | Antworten gehören auf die Event-Seite | – |
| „Neue Beiträge“ entfällt auf der Startseite | Beiträge haben einen eigenen Tab | Neue Beiträge fallen weniger auf, bis #291 kommt |
| Meldeschluss steht in der Zeile | Heute steht dort nur „Offen“, die Frist erfährt man erst auf der Event-Seite | – |
| Weitere Filter schalten die Art auf Wettkampf | Alle weiteren Filter betreffen nur Wettkämpfe; mit „Training“ käme sonst immer eine leere Liste | Ein Wechsel zu Training oder Social löscht sie |
| Filter und Suche stehen in der Adresse | Zurück vom Event führt in dieselbe gefilterte Liste | – |
| „So funktioniert’s“ nur noch für Gäste | Mitglieder kennen den Ablauf | – |

## 2. Aufbau

### Kommende Events (`/`)

1. **Kopfleiste**, klebt oben: Titel „Events“, dann Vergangene Events, Suchen, Event erstellen. Kein Logo.
2. **Aktive Filter**, nur wenn gesetzt: je Filter ein Wort mit ×, zum Entfernen. Die Zeile klebt unter der Kopfleiste. Die Art steht hier nicht, sie ist unten sichtbar.
3. **Liste** nach Monaten, etwa „Mai 2026“. Der Monat klebt oben, bis der nächste ihn ablöst.
4. **Termin offen:** Events ohne Datum, als letzter Abschnitt.

Darüber schweben die Filterleiste und die Navigations-Pille. Es gibt keinen Footer.

### Vergangene Events (`/events/vergangen`)

- Kopfleiste mit Zurück, „Vergangene Events“ und Suchen. Kein Erstellen.
- Gleiche Liste und Filterleiste, neueste zuerst.
- Eigene Filter: Beim Öffnen ist nichts gesetzt, beim Zurückgehen gelten die Filter der Startseite wieder.
- In der Navigation bleibt „Events“ aktiv.

### Zeile

Die ganze Zeile ist ein Link zur Event-Seite.

| Platz | Inhalt | Regel |
| --- | --- | --- |
| Datumsspalte | Wochentag, Tag | Heute steht „Heute“ in der Akzentfarbe. Ohne Datum steht „–“ |
| Zeile 1 | Icon der Art, Name, Priorität | Der Name bricht um und wird nie abgeschnitten |
| Zeile 2 | Startzeit, Ort, Anzahl der Zusagen | Der Ort ist einzeilig und wird abgeschnitten. Ohne Startzeit steht nur der Ort. Kurzform des Orts wie heute |
| Zeile 3 | Strecke, Meisterschaft, WRC, dann Status, Meldeschluss, LADV-Todos | Entfällt, wenn nichts davon zutrifft. Bricht bei Platzmangel um |

### Status und Meldeschluss in Zeile 3

| Fall | Anzeige |
| --- | --- |
| Angemeldet, Dabei | grün, mit Haken |
| Vielleicht | gelbbraun, dahinter der Meldeschluss |
| Abgemeldet | rot |
| Nicht dabei | grau, ohne Fläche |
| Keine Antwort, Frist in mehr als 3 Tagen | „Meldeschluss 28. Mai“, grau |
| Keine Antwort, Frist in höchstens 3 Tagen | „Meldeschluss heute“, „morgen“ oder „in 2 Tagen“, in der Warnfarbe |
| Keine Antwort, Frist vorbei | „Meldefrist abgelaufen“, grau |
| Abgesagt | „Abgesagt“ in Rot, ersetzt Status und Meldeschluss |
| LADV-Todos, nur Admins und Superuser | „2 LADV-Todos“ mit Rahmen, zusätzlich zum Status |

Training und Social haben keinen Meldeschluss. Bei vergangenen Events entfällt er immer.

## 3. Verhalten

### Filterleiste

- Wettkampf, Training, Social: höchstens eine Art ist aktiv. Ein zweiter Tipp hebt sie auf.
- Rechts öffnet das Regler-Icon das Filter-Sheet. Eine Zahl daran zählt die weiteren Filter, ohne die Art.
- Ein weiterer Filter setzt die Art auf Wettkampf. Ein Wechsel zu Training oder Social löscht die weiteren Filter.
- Jede Änderung an Filter oder Suche beginnt die Liste wieder oben.

### Filter-Sheet

- Hinweis „Gelten nur für Wettkämpfe.“, dann Strecke, Meisterschaft, Priorität, Disziplin, Altersklasse und „Nur WRC-Events“.
- Gruppen ohne passende Events in der Liste fehlen, wie heute.
- Filter wirken sofort. Unten stehen „Zurücksetzen“ und „3 Events anzeigen“; dieser Button schließt das Sheet.
- „Zurücksetzen“ löscht die Filter im Sheet, nicht die Art.

### Event erstellen

Sheet mit vier Zeilen: Training, Wettkampf aus LADV, Wettkampf, Social. Training steht oben, weil es am häufigsten vorkommt. Alle Mitglieder dürfen Events anlegen.

### Suche

- Das Suchfeld ersetzt Titel und Icons der Kopfleiste und bekommt den Fokus. × leert und schließt es.
- Gesucht wird wie heute in Name, Ort und Beschreibung. Art und Filter gelten weiter.
- Mit offener Tastatur sind Navigation und Filterleiste ausgeblendet, danach kommen sie zurück.
- Ohne Treffer auf der Startseite bietet die Liste „In vergangenen Events suchen“ an. Der Suchbegriff wandert mit, die Filter nicht.

### Scrollen und Zurück

- Beim Runterscrollen fährt die Navigation aus dem Bild, die Filterleiste rutscht 70 px tiefer und bleibt sichtbar. Beim Hochscrollen kommen beide zurück. Schwellen und Dauer wie auf der Detailseite.
- Zurück vom Event führt an dieselbe Stelle, mit denselben Filtern und derselben Suche.
- Zurück schließt zuerst ein offenes Sheet.

## 4. Zustände

| Zustand | Was man sieht |
| --- | --- |
| Laden | Kopfleiste und Filterleiste sofort, darunter Platzhalter in der Größe echter Zeilen |
| Laden fehlgeschlagen | „Events konnten nicht geladen werden“, „Prüfe deine Verbindung und versuche es noch einmal.“, Button „Erneut versuchen“. Heute steht hier fälschlich „Keine Events gefunden“ |
| Neuladen fehlgeschlagen | Die alte Liste bleibt stehen, dazu ein Toast |
| Filter ohne Treffer | „Keine kommenden Events gefunden“ und „Suche und Filter zurücksetzen“ |
| Suche ohne Treffer | zusätzlich „In vergangenen Events suchen“ als gelber Button |
| Gar keine Events | „Keine kommenden Events“, ohne Button |

### Gäste

- Sie sehen nur Wettkämpfe, mit Anzahl der Zusagen, aber ohne Status. Die Anzahl zeigt auch die Detailseite.
- Statt der Navigation schwebt unten „Trainings und Anmeldung für Mitglieder“ mit dem gelben Button „Einloggen“.
- Ein Art-Filter wäre sinnlos. Das Regler-Icon sitzt deshalb in der Kopfleiste, an der Stelle von „Event erstellen“.
- „So funktioniert’s“ mit den drei Schritten steht unter der Liste.

### Hinweis auf Push

Der heutige Banner steht im Standard-Layout und fiele mit dem Umbau weg. Die Startseite ist der wichtigste Ort dafür, deshalb wird er zur ersten Zeile der Liste.

- Er scrollt mit und erscheint unter den gleichen Bedingungen wie heute.
- „Aktivieren“ ist hier nicht gelb. „×“ blendet ihn dauerhaft aus.
- Ob er nötig ist, weiß erst der Browser. Ist das beim Aufbau der Seite noch unbekannt, erscheint er erst beim nächsten Besuch der Liste. So springt nichts.

## 5. Maße und Farben

| Element | Wert |
| --- | --- |
| Kopfleiste | 52 px plus sicherer Rand, wie `AppTopBar` |
| Titel „Events“ | Space Grotesk 700, 28 px |
| Titel „Vergangene Events“ | wie in `AppTopBar`, 17 px |
| Monat | Space Grotesk 600, 16 px, Zeile 39 px hoch |
| Zeile | Innenabstand 12 px oben und unten, 16 px seitlich |
| Datumsspalte | 34 px breit, 14 px Abstand; Tag Space Grotesk 700, 24 px; Wochentag 13 px |
| Name | Raleway 600, 17 px, Zeilenhöhe 23 px |
| Zeilen 2 und 3 | 14 px, Zeilenhöhe 20 px |
| Filterleiste | seitlich 16 px, 48 px hoch, 8 px über der Navigation; Buttons 44 px hoch, Text 14 px |
| Login-Leiste für Gäste | 56 px hoch, 16 px über dem sicheren Rand |
| Leerraum am Seitenende | 192 px, für Gäste 150 px, jeweils mit 34 px sicherem Rand |

Bei 360 px passen alle drei Arten und das Regler-Icon in die Leiste. Tippflächen sind mindestens 44 px hoch.

Farben kommen aus den Tokens in `main.css`. Neu ist nur Gelb als Schrift und Auswahl, weil `#ffb700` auf Weiß nicht lesbar ist:

| Rolle | Dunkel | Hell |
| --- | --- | --- |
| Akzentschrift: „Heute“, aktive Filter, Priorität, gewählte Art | `#ffb700` | `#7c3e0b` (`yellow-900`) |
| Fläche der gewählten Art in der Leiste | `#4a370c` | `#ffe9b0` |
| Fläche im Sheet und hinter der Priorität | `#2b2006` | `#fff4d1` |
| Warnfarbe für knappe Fristen und LADV-Todos | `--status-tentative` | gleich |

Gewählte Filter tragen zusätzlich `aria-pressed`, damit nicht nur die Farbe zählt.

## 6. Umsetzung

Stand des Codes: `develop`, Commit 12bd483. Es ist keine Änderung am Datenbankschema nötig.

### Bausteine

| Teil | Baustein |
| --- | --- |
| Rahmen | Layout `subpage` auf beiden Seiten |
| Kopfleiste | `AppTopBar`, erweitert um einen Kopf ohne Zurück mit großem Titel und um einen Platz für das Suchfeld |
| Schwebende Leisten | `AppFloating` mit `floating-surface`, `raised` folgt `useNavBarVisibility` |
| Sheets | `AppSheet`; „Event erstellen“ mit `AppListRow` |
| Zeile | neu `event/EventListRow.vue`, ersetzt `EventCard.vue` |
| Filterleiste und Filter-Sheet | neu in `event/`, ersetzen `EventListFilter.vue` |
| Liste mit Monaten und Zuständen | neu in `event/`, von beiden Seiten genutzt |
| Priorität | `EventPriorityBadge`, Schriftfarbe im hellen Modus anpassen |
| Login | `useLoginLink`, damit man danach wieder in der Liste landet |

### Logik als reine Funktionen in `shared/utils/`, test-first

- Filtern und Suchen, samt der Regel zwischen Art und weiteren Filtern
- Gruppieren nach Monat, mit „Termin offen“ am Ende
- Filter in Adresse umwandeln und zurück; unbekannte Werte werden ignoriert
- Text und Dringlichkeit des Meldeschlusses, aufbauend auf `deadlineUrgency` und `deadlineCountdown`

### Daten

- Die Liste je Zeitraum einmal laden und die Art im Browser filtern. Heute löst jeder Wechsel der Art eine Anfrage aus.
- Beim Vorwärtsgehen lädt die Seite nach (`lazy`) und zeigt Platzhalter. Beim Zurückgehen wartet sie auf die Daten, sonst stimmt die Scroll-Position nicht.
- `timeRange=all` nutzt die Startseite dann nicht mehr.

### Stolperfallen

- **Filter und Verlauf:** Ein offenes `AppSheet` hat einen eigenen Verlaufseintrag. Schreibt man die Filter währenddessen in die Adresse, sind sie nach dem Schließen weg. Also erst lokal halten und nach dem Schließen mit `router.replace` übernehmen.
- **Suche:** Auch hier `router.replace`, kurz verzögert, damit nicht jeder Buchstabe einen Eintrag erzeugt.
- **Zurück vom Event:** `labelForPrevious` in `back-link.ts` kennt `/events/vergangen` nicht. Ohne Ergänzung führt Zurück von einem vergangenen Event auf die Startseite. Das Label „Alle Events“ heißt überall „Events“, weil es diese Ansicht nicht mehr gibt.
- **Startwert der Event-Seite:** `useEventListPreview` liest nur `EVENT_LIST_KEY`. Die Liste der vergangenen Events braucht einen eigenen Schlüssel, der dort ebenfalls gelesen wird.
- **Gäste:** `/events/vergangen` braucht `definePageMeta({ public: true })`, sonst leitet die Middleware zum Login um.
- **Klebende Monate:** Ihr Abstand hängt davon ab, ob die Zeile der aktiven Filter sichtbar ist. Am besten über eine CSS-Variable am Container.
- **Startseite ohne Standard-Layout:** Mobil entfallen dort Logo-Header und Footer. „App installieren“ steht schon im Profil. Der Campai-Link „Fragen oder Probleme?“ zieht von der Startseite als Zeile ins Profil um.

### Abnahme

1. Training filtern, Event öffnen, Zurück: gleiche Stelle, gleicher Filter.
2. Vergangene Events öffnen, Event öffnen, zweimal Zurück: erst die vergangenen Events, dann die Startseite mit ihren alten Filtern.
3. Filter im Sheet setzen, Sheet mit Zurück-Geste schließen: Filter bleiben.
4. Suche nach einem vergangenen Event führt mit einem Tipp zum Treffer.
5. Ohne Netz erscheint der Fehler mit „Erneut versuchen“, nicht „Keine Events gefunden“.
6. Als Gast, Mitglied und Admin, bei 360 px und am Desktop, hell und dunkel, am Handy mit offener Tastatur.

## 7. Desktop

Ab `lg` (1024 px) zeigt die Seite dieselbe Liste in der zentrierten Spalte (`--app-column-width`), unter dem bestehenden Header. Logik, Texte und Zustände sind gleich. Diese Teile unterscheiden sich:

| Teil | Desktop |
| --- | --- |
| Kopf | Titel 30 px, rechts „Vergangene Events“ und der gelbe Button „Event erstellen“, beide mit Text. Er scrollt mit |
| Vergangene Events | Zurück-Button „Events“ über dem Titel, kein „Event erstellen“ |
| Filterzeile | Unter dem Titel statt schwebend: Art, „Filter“ mit Zahl, Suchfeld. Buttons 36 px hoch, Zeile 60 px. Klebt unter dem Header |
| Suche | Das Feld ist immer sichtbar, nichts klappt auf |
| Aktive Filter | Zeile unter der Filterzeile, wie am Handy |
| Monate | Kleben unter der Filterzeile |
| Zeile | Wie am Handy, mit grauer Fläche beim Überfahren |
| Sheets | `AppSheet` zeigt sie von selbst als Dialog |
| Gäste | Filterzeile ohne Art. Die Login-Leiste klebt am unteren Rand der Spalte, wie die Anmelde-Leiste der Detailseite |
| Hinweis auf Push | Bleibt der Banner aus dem Layout, die Zeile in der Liste entfällt |
| Footer | Bleibt wie heute aus dem Layout `subpage` |

## Nicht Teil dieser Spec

- Ziehen zum Aktualisieren, Seitenübergänge, Offline-Betrieb und das Merken der Position je Tab (#314)
- Zähler für ungelesene Beiträge (#291)
- Umbau von „Beiträge“, „Meine Anmeldungen“ und „Profil“, abgesehen von der Campai-Zeile
- Nachladen vergangener Events in Schritten; die Seite lädt wie heute alle auf einmal

## Bilder

| Datei | Zeigt |
|---|---|
| `screens/handy-liste.png` | Handy: Kommende Events |
| `screens/handy-wettkampf-bahn.png` | Handy: Wettkampf, dazu Bahn gefiltert |
| `screens/handy-gescrollt.png` | Handy: Beim Runterscrollen |
| `screens/handy-vergangen.png` | Handy: Vergangene Events |
| `screens/handy-360.png` | Handy: 360 px |
| `screens/handy-suche.png` | Handy: Suche mit Treffern |
| `screens/handy-suche-leer.png` | Handy: Suche ohne Treffer |
| `screens/handy-filter.png` | Handy: Weitere Filter |
| `screens/handy-erstellen.png` | Handy: Event erstellen |
| `screens/zustand-gast.png` | Zustände: Gast |
| `screens/zustand-gast-ende.png` | Zustände: Gast, Ende der Liste |
| `screens/zustand-laden.png` | Zustände: Laden |
| `screens/zustand-fehler.png` | Zustände: Laden fehlgeschlagen |
| `screens/zustand-ohne-treffer.png` | Zustände: Filter ohne Treffer |
| `screens/zustand-push.png` | Zustände: Hinweis auf Push |
| `screens/zustand-sonderfaelle.png` | Zustände: Sonderfälle in den Zeilen |
| `screens/hell-liste.png` | Hell: Kommende Events |
| `screens/hell-wettkampf-bahn.png` | Hell: Wettkampf, dazu Bahn gefiltert |
| `screens/hell-vergangen.png` | Hell: Vergangene Events |
| `screens/hell-filter.png` | Hell: Weitere Filter |
| `screens/hell-gast.png` | Hell: Gast |
| `screens/hell-laden.png` | Hell: Laden |
| `screens/hell-sonderfaelle.png` | Hell: Sonderfälle in den Zeilen |
| `screens/desktop-liste.png` | Desktop: Kommende Events |
| `screens/desktop-wettkampf-bahn.png` | Desktop: Wettkampf, dazu Bahn gefiltert |
| `screens/desktop-vergangen.png` | Desktop: Vergangene Events |
| `screens/desktop-filter.png` | Desktop: Weitere Filter |
| `screens/desktop-erstellen.png` | Desktop: Event erstellen |
| `screens/desktop-gast.png` | Desktop: Gast |
| `screens/desktop-hell.png` | Desktop: Heller Modus |
