# Spec: Event-Formulare

Stand: 22. Dezember 2026

Event erstellen, Event bearbeiten und Wettkampf aus LADV, im Stil von Event-Liste, Beiträgen und Mein Bereich. Die Spec gilt für Handys ab 360 px Breite und für den Desktop, jeweils dunkel und hell. Bilder liegen in `screens/`, dasselbe mit exakten Maßen und Farben als HTML in `event-formulare.html`. Die Bilder zeigen Beispieldaten. Bei Widersprüchen gilt diese Spec.

## 1. Entscheidungen

| Entscheidung | Begründung | Preis |
| --- | --- | --- |
| Ein gemeinsames Formular für Erstellen und Bearbeiten | Heute sind beide Seiten fast doppelt gebaut | – |
| Die Art kommt aus dem Sheet „Event erstellen“ | Sie ist dort schon gewählt; das Feld im Formular fragt sie ein zweites Mal ab | Falsche Art gewählt heißt zurück und neu wählen |
| Start und Ende statt Dauer | Man kennt die Uhrzeiten, nicht die Minuten; die Event-Seite zeigt auch „18:30–20:00“ | Dauern ab 24 Stunden lassen sich nicht mehr eingeben |
| Meldeschluss, Strecke, Meisterschaft, Priorität als Zeilen | Vier Felder weniger, das Formular bleibt ruhig | Ein Tipp mehr je Angabe |
| Über dem Button steht, wer benachrichtigt wird | Beim Erstellen erfährt man das heute nicht | – |
| LADV zeigt den Wettkampf vor dem Anlegen | Heute legt ein falscher Link sofort ein Event an, und die Nachrichten sind schon unterwegs | Ein neuer Endpunkt |
| Eigene Startzeit bleibt beim LADV-Abgleich erhalten | Heute überschreibt oder löscht der nächtliche Abgleich sie und benachrichtigt alle Angemeldeten | Ändert LADV die Zeit später, sieht man das nur beim Bearbeiten |
| Entwurf auf dem Gerät | Wie bei Beiträgen: Zurück braucht keine Rückfrage | Entwurf fehlt auf anderen Geräten |

## 2. Formular

### Seiten

| Seite | Adresse | Titel | Hauptbutton |
| --- | --- | --- | --- |
| Erstellen | `/events/neu?type=training` | „Neues Training“, „Neuer Wettkampf“, „Neues Social-Event“ | „Training erstellen“, „Wettkampf erstellen“, „Social-Event erstellen“ |
| Bearbeiten | `/events/:id/bearbeiten` | „Training bearbeiten“, „Wettkampf bearbeiten“, „Social-Event bearbeiten“ | „Änderungen speichern“ |

Fehlt `type` oder ist er unbekannt, gilt Training.

### Aufbau

Kopfleiste mit Zurück und Titel, darunter die Felder, unten fest der Fußbereich. Die Navigation ist ausgeblendet.

| Reihenfolge | Feld | Training, Social | Wettkampf | Wettkampf aus LADV (nur Bearbeiten) |
| --- | --- | --- | --- | --- |
| 1 | Name | Pflicht | Pflicht | Pflicht |
| 2 | Datum, Start, Ende | Datum ist Pflicht | Datum ist Pflicht | Datum ist Pflicht |
| 3 | Ort | ja | ja | ja |
| 4 | Zeilen: Meldeschluss, Strecke, Meisterschaft | – | ja | ja |
| 5 | Zeile: Priorität | – | nur Admins und Superuser | nur Admins und Superuser |
| 6 | Beschreibung | ja | ja | ja |
| 7 | Link | „Link“ | „Ausschreibung“ | entfällt, kommt aus LADV |

Beim Bearbeiten darf ein Datum fehlen, wenn das Event schon vorher keins hatte („Termin offen“). Ein vorhandenes Datum lässt sich nicht löschen.

**Platzhalter**

| Feld | Training | Wettkampf | Social |
| --- | --- | --- | --- |
| Name | z. B. Bahntraining | z. B. Berlin-Marathon | z. B. Sommerfest |
| Ort | z. B. Stadion am Park | gleich | z. B. Vereinsheim |
| Beschreibung | Treffpunkt, Ablauf, was mitzubringen ist | gleich | gleich |
| Link | https:// | https:// | https:// |

### Datum, Start, Ende

- Alle drei öffnen die Auswahl des Geräts. Leer zeigen sie „Wählen“ beim Datum und „–“ bei den Zeiten.
- Ist ein Datum gewählt, steht der Wochentag im Label: „Datum · Do“.
- Ende geht nur mit Start. Ohne Start ist das Feld gesperrt.
- Ändert man den Start, wandert das Ende mit. Löscht man den Start, ist auch das Ende leer.
- Ein Ende vor dem Start zählt für den nächsten Tag. Ist es gleich dem Start, gilt kein Ende.
- Gespeichert wird weiter die Dauer in Minuten.
- Bestehende Events, deren Dauer sich so nicht zeigen lässt (ohne Startzeit oder ab 24 Stunden): Ende bleibt leer, und die Dauer bleibt gespeichert, solange niemand Start oder Ende ändert.

### Zeilen

- Links die Angabe, rechts der Wert. Ohne Wert steht grau „Keine Angabe“, bei der Meisterschaft „Keine“.
- Meldeschluss öffnet direkt die Datumsauswahl des Geräts.
- Die anderen öffnen ein Sheet mit den Möglichkeiten. Ein Tipp wählt und schließt das Sheet.

| Zeile | Möglichkeiten |
| --- | --- |
| Strecke | Bahn, Straße, Trail, Keine Angabe |
| Meisterschaft | BBM, NDM, DM, Keine |
| Priorität | A, B, C, Keine Angabe |

### Hinweise am Feld

Beide stehen in der Warnfarbe unter dem Feld und sperren nichts.

| Fall | Text |
| --- | --- |
| Datum in der Vergangenheit, neu gewählt | „Das Datum liegt in der Vergangenheit.“ |
| Meldeschluss nach dem Datum | „Der Meldeschluss liegt nach dem Wettkampf.“ |

### Hauptbutton

Der erste zutreffende Fall gilt.

| Fall | Beschriftung |
| --- | --- |
| Kein Name | „Name fehlt“, gesperrt |
| Kein Datum | „Datum fehlt“, gesperrt |
| Link ist keine Adresse | „Link stimmt nicht“, gesperrt |
| Bearbeiten, nichts geändert | „Änderungen speichern“, gesperrt |
| Wird gesendet | Beschriftung bleibt, dazu das Ladezeichen, gesperrt |
| Bereit | siehe „Seiten“ |

Ein Link ohne `https://` am Anfang wird beim Verlassen des Felds ergänzt.

### Wer benachrichtigt wird

Die Zeile steht im Fußbereich über dem Button. Mit offener Tastatur ist sie ausgeblendet.

| Fall | Text |
| --- | --- |
| Erstellen, auch aus LADV | „Mitglieder werden benachrichtigt.“, grau |
| Bearbeiten: Datum, Start oder Ort geändert | „9 Angemeldete werden benachrichtigt.“, in der Warnfarbe; bei einer Person „1 Angemeldeter wird benachrichtigt.“ |
| Gleicher Fall, Superuser | Dieselbe Zeile mit Schalter, am Anfang an. Ausgeschaltet steht grau „Niemand wird benachrichtigt.“ |
| Bearbeiten, sonst | keine Zeile |

Die Zeile entfällt auch, wenn niemand angemeldet ist, das Event abgesagt ist oder das neue Datum in der Vergangenheit liegt. Der Server verschickt dann nichts. Gezählt werden die Status `registered`, `yes` und `maybe`.

### Nach dem Absenden

- **Erstellen:** Das neue Event öffnet sich. Zurück führt von dort zur Liste, nicht ins Formular.
- **Bearbeiten:** Zurück zum Event mit dem Toast „Event gespeichert“.
- **Fehler:** Alles bleibt stehen, ein Toast nennt den Fehler.

### Entwurf

Wie in der Spec „Beiträge“, Abschnitt 4, mit denselben Texten. Dazu:

- Getrennt gespeichert je Art beim Erstellen und je bearbeitetem Event. Der LADV-Import hat keinen Entwurf.
- Beim Bearbeiten enthält der Entwurf nur die geänderten Felder. Sie werden auf den aktuellen Stand gelegt; so überschreibt ein alter Entwurf keine fremden Änderungen.
- Der Schalter „Niemand wird benachrichtigt“ gehört nicht zum Entwurf.

## 3. Wettkampf aus LADV

### Importieren (`/events/ladv-importieren`)

1. **Kopfleiste:** Zurück und „Wettkampf aus LADV“.
2. **Link zur Ausschreibung**, darunter „Öffne die Ausschreibung auf ladv.de und kopiere die Adresse hierher.“ „ladv.de“ öffnet einen neuen Tab. Der Text entfällt, sobald etwas im Feld steht.
3. **„Nicht in LADV? Wettkampf selbst anlegen“** führt zum normalen Formular. Die Zeile entfällt, sobald die Vorschau lädt.
4. **Vorschau:** lädt von selbst, sobald ein gültiger Link im Feld steht. Aufbau wie eine Zeile der Event-Liste, unter dem Tag zusätzlich der Monat. Sie ist nicht antippbar.
5. **„Wie wird gemeldet?“**, erscheint mit der Vorschau. Nichts ist vorausgewählt.

| Auswahl | Erklärung | Typ |
| --- | --- | --- |
| Über LADV | Mitglieder wählen in der App ihre Disziplinen, der Coach meldet sie in LADV. | `ladv` |
| Direkt beim Veranstalter | Alle melden sich selbst an, etwa per E-Mail oder Formular. In der App steht nur, wer startet. | `ladv_external` |

| Fall | Am Feld oder an der Vorschau | Hauptbutton |
| --- | --- | --- |
| Feld leer | – | „Link fehlt“, gesperrt |
| Kein Link zu einer Ausschreibung | „Das ist kein Link zu einer Ausschreibung. Er beginnt mit ladv.de/ausschreibung/detail/.“, rot | „Link stimmt nicht“, gesperrt |
| Vorschau lädt | Platzhalter in Größe der Vorschau | „Ausschreibung lädt …“, gesperrt |
| LADV kennt die Ausschreibung nicht | „Diese Ausschreibung gibt es in LADV nicht.“, rot | „Link stimmt nicht“, gesperrt |
| LADV nicht erreichbar | „LADV ist gerade nicht erreichbar.“, rot | „Erneut versuchen“ |
| Schon in der App | Vorschau, darunter „Dieser Wettkampf ist schon in der App.“, keine Auswahl | „Zum Wettkampf“ |
| In LADV abgesagt | Vorschau mit rotem Etikett „Abgesagt“, keine Auswahl | „In LADV abgesagt“, gesperrt |
| Meldeweg fehlt | Vorschau und Auswahl | „Meldeweg fehlt“, gesperrt |
| Bereit | Vorschau und Auswahl | „Wettkampf erstellen“ |

- Der Fehler zum Link erscheint beim Einfügen sofort, beim Tippen erst beim Verlassen des Felds.
- Ein neuer Link verwirft Vorschau und Auswahl.
- „Mitglieder werden benachrichtigt.“ steht nur dort, wo der Button gesperrt ist oder ein Event anlegt, also nicht bei „Erneut versuchen“, „Zum Wettkampf“ und „In LADV abgesagt“.
- Von „Zum Wettkampf“ und nach dem Anlegen führt Zurück zur Liste.

### Bearbeiten

- Ganz oben steht „Aus LADV importiert. Was du hier änderst, bleibt beim nächsten Abgleich erhalten.“
- Weicht ein Feld von LADV ab, steht darunter der Wert aus LADV und „Übernehmen“: „LADV: 17:30 Uhr“. Das gilt für Name, Datum, Start, Ort, Meldeschluss und Strecke.
- Weichen Datum und Start ab, stehen zwei Zeilen untereinander.
- „Übernehmen“ setzt nur das Feld im Formular. Gespeichert wird mit dem Hauptbutton.
- Liefert LADV keine Startzeit, gibt es dazu keinen Hinweis.

## 4. Zustände

| Zustand | Was man sieht |
| --- | --- |
| Bearbeiten lädt | Kopfleiste und gesperrter Button sofort, Platzhalter in Größe der Felder. Ist die Art noch unbekannt, heißt der Titel „Event bearbeiten“ |
| Nicht geladen | „Event konnte nicht geladen werden“, „Prüfe deine Verbindung und versuche es noch einmal.“, „Erneut versuchen“, ohne Fußbereich |
| Event gibt es nicht | Weiterleitung zur Liste mit dem Toast „Event nicht gefunden“, wie heute |
| Kein Recht | Weiterleitung zum Event mit dem Toast „Nur Admins oder wer das Event erstellt hat, können es bearbeiten.“ |

Gäste landen beim Login und danach auf der gewünschten Seite, wie heute.

## 5. Maße und Farben

Nicht Genanntes wie in der Spec „Beiträge“, Abschnitt 6: Felder, Labels, Hauptbutton und Entwurfszeile sind gleich.

| Element | Wert |
| --- | --- |
| Abstand zwischen Feldern | 20 px |
| Datum, Start, Ende | Verhältnis 1,55 : 1 : 1, 8 px Abstand, 48 px hoch |
| Beschreibung | mindestens 96 px, wächst mit |
| Zeilen | mindestens 52 px, Linie oben, unten und dazwischen. Angabe 16 px halbfett, Wert 15 px in Textfarbe, ohne Wert grau |
| Sheet mit Möglichkeiten | Zeilen 52 px. Die gewählte in der Akzentschrift mit Haken |
| Hinweis am Feld | 14 px halbfett, Icon 20 px, 10 px Abstand davor |
| LADV-Wert | Zeile 44 px, 14 px; „Übernehmen“ fett, Tippfläche 44 px hoch |
| Zeile im Fußbereich | 14 px, Glocke 20 px, 12 px über dem Button; mit Schalter 44 px hoch |
| Vorschau | Linien über die volle Breite, Innenabstand 14 px oben und unten, 16 px seitlich |
| Auswahl „Wie wird gemeldet?“ | Innenabstand 12 px, 8 px Abstand. Gewählt: Rahmen `#ffb700`, Fläche wie im Filter-Sheet der Event-Liste, Titel in der Akzentschrift, Haken |
| Fehler am Link | `--status-negative` |

## 6. Desktop

Ab `lg` dieselben Inhalte in der zentrierten Spalte unter dem bestehenden Header.

| Teil | Desktop |
| --- | --- |
| Kopfleiste | Zurück mit Text („Events“ oder „Event“), daneben der Titel |
| Fußbereich | Klebt unten in der Spalte. Links, wer benachrichtigt wird, rechts der Button, so breit wie sein Text |
| Sheets | Erscheinen als Dialog |
| Datum und Zeiten | Felder des Browsers, auch per Tastatur ausfüllbar |

## 7. Umsetzung

Stand des Codes: `develop`, Commit 9c79fc1. Es ist keine Änderung am Datenbankschema nötig. Nach Event-Liste und Beiträgen umsetzen: Das Sheet „Event erstellen“, die Akzentschrift, der feste Fußbereich und die Entwürfe entstehen dort. `AppSwitchRow` und der Slot am Ende von `AppListRow` kommen aus „Mein Bereich“; fehlen sie noch, hier anlegen.

### Bausteine

| Teil | Baustein |
| --- | --- |
| Rahmen | Layout `subpage` mit `mobileNav: false` auf allen drei Seiten |
| Formular | neu `event/EventForm.vue`, für Erstellen und Bearbeiten. Die Seiten laden, senden und leiten weiter |
| Fußbereich | Baustein aus „Beiträge“, erweitert um einen Platz über dem Button |
| Zeilen | `AppListRow` mit Slot am Ende |
| Auswahl im Sheet | neu in `app/`: `AppSheet` mit einer Radiogruppe, Einträge als Eingabe |
| LADV-Wert mit „Übernehmen“ | `LadvDiffHint.vue` nach `event/` verschieben und umbauen |
| Vorschau | Datumsspalte und Zeilen aus `event/EventListRow.vue` teilen, nicht kopieren |
| Entwurf | Funktionen aus „Beiträge“, Schlüssel und Felder als Eingabe |

### Server

- **Vorschau:** neu `GET /api/events/ladv-preview?url=…`, mit `requireUserSession`. Antwort: Name, Datum, Startzeit, Ort, Meldeschluss, Strecke, WRC, abgesagt und `existingEventId` (kodiert) oder `null`. Der Endpunkt schreibt nichts. Link lesen und Fehler zuordnen gemeinsam mit `ladv-import.post.ts`.
- **Unbekannte Ausschreibung:** `fetchAusschreibung` wirft heute für „nicht gefunden“ und „nicht erreichbar“ denselben Fehler, beides wird 502. „Nicht gefunden“ soll 404 werden.
- **Link lesen:** `parseLadvIdFromUrl` verlangt heute einen Schrägstrich nach der Nummer. Auch `…/detail/42008` und `…/detail/42008?…` annehmen, aber nur auf `ladv.de` und `www.ladv.de`. Die Funktion nach `shared/utils/ladv.ts` verschieben, das Formular nutzt sie mit.
- **Startzeit beim Abgleich:** In `server/events/merge-ladv-sync.ts` `startTime` von `ladv-always` auf `ladv-protected` stellen. Der Test „übernimmt startTime auch wenn DB-Wert vom letzten LADV-Wert abweicht“ hält das heutige Verhalten fest und muss umgekehrt werden. Dazu Tests für „LADV liefert keine Zeit“ und „Zeit unverändert, LADV ändert sie“.
- **Abweichung anzeigen:** `detectLadvDiff` um `startTime` erweitern. Liefert LADV keine Zeit, ist das keine Abweichung. `timestampToTime` dafür nach `shared/` verschieben. Das Verwalten-Menü nutzt die Funktion auch und zählt die Startzeit dann mit.

### Logik als reine Funktionen in `shared/utils/`, test-first

- Ende aus Start und Dauer und zurück, mit Mitternacht und den nicht darstellbaren Dauern
- Formularwerte aus dem Event, und die geänderten Felder für `PATCH`
- Zustand des Hauptbuttons, je für Formular und Import
- Zeile „Wer benachrichtigt wird“, aufbauend auf `diffEventCoreFields` und `isEventPast`
- Titel und Beschriftungen je Art

### Stolperfallen

- **Nur Geändertes senden:** Heute schickt Bearbeiten alle Felder und überschreibt damit, was andere oder der Abgleich inzwischen geändert haben. `PATCH` kommt mit einzelnen Feldern schon zurecht. Leere Felder als `null` senden.
- **Meisterschaft:** In der Datenbank steht für „keine“ mal `null`, mal `'none'`. Beides als „Keine“ zeigen und ohne Änderung nicht mitschicken.
- **Felder nach Art:** Meldeschluss, Strecke, Meisterschaft und Priorität nur bei `hasCompetitionMetadata` senden, Priorität nur als Admin. Den Link bei LADV nie senden.
- **Datum im Meldeschluss:** Das echte Datumsfeld liegt durchsichtig über der Zeile, sonst öffnet iOS die Auswahl nicht. Am Desktop öffnet `showPicker()` sie beim Klick.
- **Leere Datumsfelder in Safari** zeigen nichts und fallen in der Höhe zusammen. Platzhalter selbst darüberlegen, feste Höhe und `min-width: 0` setzen.
- **Verlauf:** Nach dem Erstellen und bei „Zum Wettkampf“ `navigateTo` mit `replace: true`, ebenso von „Wettkampf selbst anlegen“ zum Formular. Beim Bearbeiten `leaveEdit` aus der heutigen Seite übernehmen.
- **Vorschau-Rennen:** Wird der Link geändert, während noch geladen wird, darf die alte Antwort nicht mehr erscheinen. `latest-loader.ts` löst das.
- **Doppelt importiert:** Legt jemand den Wettkampf zwischen Vorschau und Absenden an, antwortet der Import weiter mit 409. Dann zum Zustand „Schon in der App“ wechseln.
- **Fehlertexte:** Bearbeiten zeigt heute nur „Fehler beim Speichern“. `fetchErrorMessage` nutzen und die Codes `priority_not_allowed` und `event_not_found` übersetzen.

### Abnahme

1. Plus, Training, nur Name und Datum ausfüllen, erstellen. Zurück führt zur Liste.
2. Training 22:00 bis 00:30 anlegen: Die Event-Seite zeigt „22:00–00:30“. Start auf 21:00 ändern: Ende wird 23:30.
3. Event mit Dauer, aber ohne Startzeit bearbeiten, nur den Namen ändern: Die Dauer bleibt.
4. Startzeit eines Events mit Anmeldungen ändern: Die Zeile nennt die richtige Anzahl. Zurückändern: Sie verschwindet.
5. Als Superuser den Schalter ausschalten und speichern: Es geht keine Nachricht raus.
6. LADV-Wettkampf mit eigener Startzeit, danach Abgleich: Die Zeit bleibt, niemand wird benachrichtigt. „Übernehmen“ holt den Wert aus LADV.
7. LADV-Link einfügen: Die Vorschau erscheint, ohne dass ein Event entsteht. Einen vorhandenen Wettkampf, einen falschen Link und eine unbekannte Nummer prüfen.
8. Text tippen, App schließen, neu öffnen: Der Entwurf ist da. Nach dem Erstellen ist er weg.
9. Zwei Personen bearbeiten dasselbe Event, eine den Ort, eine die Beschreibung: Beide Änderungen bleiben.
10. Als Mitglied, Ersteller, Admin und Superuser, bei 360 px und am Desktop, hell und dunkel, am iPhone mit offener Tastatur und mit leeren Datumsfeldern.

## Nicht Teil dieser Spec

- Art eines Events nachträglich ändern
- Serien und Kopien, etwa für wöchentliche Trainings
- Mehrtägige Events
- Meisterschaft und Priorität schon beim Import setzen; das geht danach über „Bearbeiten“

## Bilder

| Datei | Zeigt |
|---|---|
| `screens/training-leer.png` | Erstellen: Neues Training, leer |
| `screens/training.png` | Erstellen: Neues Training, ausgefüllt |
| `screens/training-tastatur.png` | Erstellen: Mit offener Tastatur |
| `screens/training-hinweis.png` | Erstellen: Datum liegt in der Vergangenheit |
| `screens/training-entwurf.png` | Erstellen: Entwurf wiederhergestellt |
| `screens/wettkampf.png` | Erstellen: Neuer Wettkampf, Admin, ganze Seite |
| `screens/wettkampf-strecke.png` | Erstellen: Strecke wählen |
| `screens/wettkampf-360.png` | Erstellen: Neuer Wettkampf bei 360 px |
| `screens/ladv.png` | LADV-Import: Leer |
| `screens/ladv-laden.png` | LADV-Import: Ausschreibung lädt |
| `screens/ladv-vorschau.png` | LADV-Import: Vorschau aus LADV |
| `screens/ladv-bereit.png` | LADV-Import: Meldeweg gewählt |
| `screens/ladv-vorhanden.png` | LADV-Import: Wettkampf gibt es schon |
| `screens/ladv-falsch.png` | LADV-Import: Falscher Link |
| `screens/ladv-fehler.png` | LADV-Import: LADV nicht erreichbar |
| `screens/bearbeiten.png` | Bearbeiten: Unverändert |
| `screens/bearbeiten-geaendert.png` | Bearbeiten: Startzeit geändert |
| `screens/bearbeiten-superuser.png` | Bearbeiten: Superuser: ohne Nachricht |
| `screens/bearbeiten-ladv.png` | Bearbeiten: Wettkampf aus LADV, Admin, ganze Seite |
| `screens/bearbeiten-laden.png` | Bearbeiten: Laden |
| `screens/bearbeiten-fehler.png` | Bearbeiten: Laden fehlgeschlagen |
| `screens/hell-training.png` | Hell: Neues Training |
| `screens/hell-wettkampf.png` | Hell: Neuer Wettkampf, Admin, ganze Seite |
| `screens/hell-strecke.png` | Hell: Strecke wählen |
| `screens/hell-ladv.png` | Hell: Wettkampf aus LADV |
| `screens/hell-bearbeiten.png` | Hell: Wettkampf aus LADV bearbeiten, ganze Seite |
| `screens/desktop-training.png` | Desktop: Neues Training |
| `screens/desktop-wettkampf.png` | Desktop: Neuer Wettkampf, Strecke als Dialog |
| `screens/desktop-ladv.png` | Desktop: Wettkampf aus LADV |
| `screens/desktop-hell.png` | Desktop: Heller Modus, Wettkampf bearbeiten, ganze Seite |
