# Spec: Beiträge

Stand: 22. Dezember 2026

Liste, einzelner Beitrag, Schreiben und Bearbeiten im Stil von Event-Detailseite und Event-Liste. Die Spec gilt für Handys ab 360 px Breite und für den Desktop, jeweils dunkel und hell. Bilder liegen in `screens/`, dasselbe mit exakten Maßen und Farben als HTML in `beitraege.html`. Die Bilder zeigen Beispieldaten. Bei Widersprüchen gilt diese Spec.

## 1. Entscheidungen

| Entscheidung | Begründung | Preis |
| --- | --- | --- |
| Zeilen statt Karten, neueste Aktivität zuerst | Mehr Beiträge je Bildschirm, gleiche Bausteine wie die Event-Liste | – |
| Räume als schwebender Filter statt Reiter | Gleiches Muster wie die Arten in der Event-Liste; die Reiter sind auf dem Handy zu breit | „Ankündigungen“ ist in der Leiste nur ein Megafon |
| Autor steht im Beitrag, sein Avatar in der Liste | Heute sieht man nirgends, wer einen Beitrag geschrieben hat | Server muss den Autor mitliefern |
| Zeile zeigt den neuesten Kommentar | Erklärt, warum der Beitrag oben steht, und sagt oft schon genug | Server muss ihn mitliefern |
| Events ohne Kommentare fehlen in der Liste | Heute erzeugt jedes neue Event einen leeren Eintrag und verdrängt Beiträge | – |
| Ein Beitrag öffnet am Anfang, nicht am Ende | Heute springt die Seite am Text vorbei zum letzten Kommentar | Ein Tipp mehr zum neuesten Kommentar |
| Schreiben und Bearbeiten auf eigener Seite statt im Dialog | Lange Texte brauchen Platz neben der Tastatur | – |
| Entwurf wird auf dem Gerät gespeichert | Kein Textverlust beim Wechsel der App; Zurück braucht keine Rückfrage | Entwurf fehlt auf anderen Geräten |
| Raum ist nur vorausgewählt, wenn die Liste gefiltert ist | Bei Admins ist heute „Ankündigungen“ vorausgewählt, ein Versehen erreicht alle Mitglieder | Ein Tipp mehr |
| Einfache Zeilenumbrüche und eingefügte Links funktionieren | Heute verschwinden Umbrüche, und Adressen sind nicht antippbar | Gilt auch für Kommentare und E-Mails, auch für alte Texte |

## 2. Liste (`/beitraege`)

### Aufbau

1. **Kopfleiste**, klebt oben: Titel „Beiträge“, rechts Suchen (Lupe) und „Neuer Beitrag“ (Plus).
2. **Liste**, neueste Aktivität zuerst.

Darüber schweben der Raum-Filter und die Navigations-Pille. Es gibt keinen Footer.

### Zeile

Die ganze Zeile ist ein Link. Beiträge führen zum Beitrag, Events zu ihrer Kommentar-Seite.

| Platz | Beitrag | Event |
| --- | --- | --- |
| Links | Avatar des Autors | Kreis mit Kalender-Icon, gleiche Fläche wie ein Avatar |
| Zeile 1 | Titel, höchstens zwei Zeilen, über die volle Breite | Eventname, wird nie abgeschnitten |
| Zeile 2 | Neuester Kommentar: „Robin: …“, eigener „Du: …“. Ohne Kommentare der Anfang des Texts | Neuester Kommentar |
| Zeile 3 | Raum und Zeitpunkt der letzten Aktivität, etwa „Races · 08:15“; rechts die Anzahl der Kommentare | „Event am 5. Mai · 07:58“, ohne Datum „Event ohne Termin · Gestern“; rechts die Anzahl |

- Nur der Titel ist hervorgehoben. Zeile 2 und 3 sind grau und immer einzeilig.
- Der Name des Autors steht nur im Beitrag. In der Liste nennt ihn der Avatar, für Screenreader als Text.
- Ankündigungen zeigen statt des Raums „Ankündigung“, in Textfarbe und halbfett.
- Die Trennlinie beginnt erst beim Text, nicht am Bildschirmrand. Unter der letzten Zeile entfällt sie. Die Kopfleiste bekommt ihre Linie erst beim Scrollen.
- Zeitpunkt: heute die Uhrzeit, gestern „Gestern“, in den fünf Tagen davor der Wochentag („So“), sonst „28. Apr.“, in anderen Jahren „12. Jan. 2025“.
- Null Kommentare: Die Anzahl entfällt. Gelöschte zählen nicht und erscheinen nicht als neuester.
- Gelöschtes Mitglied: Personen-Icon als Avatar, im Beitrag dazu „Unbekannt“.

### Raum-Filter

- Megafon (Ankündigungen), Training, Team, Races, Social. Höchstens einer ist aktiv, ein zweiter Tipp hebt ihn auf. Ohne Auswahl stehen alle da.
- Das Megafon hat `aria-label="Ankündigungen"`.
- Ein Raum zeigt auch die Kommentare seiner Events, wie heute.
- Die Auswahl steht in der Adresse (`?raum=training`) und beginnt die Liste wieder oben.
- Verhalten beim Scrollen wie in der Event-Liste: Die Navigation fährt aus dem Bild, der Filter rutscht 70 px tiefer und bleibt.
- Zurück vom Beitrag führt an dieselbe Stelle, mit demselben Raum und derselben Suche.

### Suche

Bedienung wie in der Event-Liste:

- Das Suchfeld ersetzt Titel und Icons der Kopfleiste und bekommt den Fokus. × leert und schließt es.
- Der Raum gilt weiter. Mit offener Tastatur sind Navigation und Raum-Filter ausgeblendet.
- Die Suche steht in der Adresse, neben dem Raum. Jede Änderung beginnt die Liste wieder oben.

Für Beiträge gilt:

- Gesucht wird in Titel, Text, Eventname und Name des Autors, ohne Groß- und Kleinschreibung. Mehrere Wörter müssen alle vorkommen, egal wo.
- Kommentare werden nicht durchsucht.
- Die Reihenfolge bleibt: neueste Aktivität zuerst.
- Steht ein Suchwort nur im Text, zeigt Zeile 2 diese Stelle statt des neuesten Kommentars: „… fällt das Training in der Halle aus“.

## 3. Beitrag (`/beitraege/:id`)

### Aufbau

1. **Kopfleiste:** Zurück, Titel (erst nach dem Scrollen), Benachrichtigungen (Glocke), „⋯“ nur für Autor und Admins.
2. **Raum**, bei Ankündigungen Megafon und „Ankündigung“.
3. **Titel**
4. **Autor:** Avatar, Name, bei Admins „Admin“, darunter Datum und Uhrzeit.
5. **Text**
6. **„Kommentare (6)“**, darunter der angeheftete Kommentar und der Chat. Beides ist unverändert von der Kommentar-Seite der Events. Die angeheftete Zeile klebt beim Scrollen unter der Kopfleiste.
7. **Eingabe**, fest am unteren Rand. Die Navigation ist hier ausgeblendet.

### Verhalten

- Der Beitrag öffnet am Anfang.
- Solange das Ende nicht zu sehen ist, schwebt rechts über der Eingabe ein runder Button mit Pfeil nach unten, „Zum neuesten Kommentar“.
- Links aus Benachrichtigungen über neue Kommentare öffnen am Ende (`/beitraege/12#neueste`). Links aus Ankündigungen und ältere Links öffnen am Anfang.
- Nach dem eigenen Senden geht es ans Ende, beim Nachladen nicht.
- Kommt ein Kommentar dazu, während man weiter oben liest, bekommt der Pfeil-Button einen gelben Punkt.

### „⋯“ (Beitrag verwalten)

Sheet mit „Beitrag bearbeiten“ und „Beitrag löschen“ (rot).

**Rückfrage beim Löschen**

- Titel „Beitrag löschen?“, Text „Der Beitrag und seine 11 Kommentare sind danach für niemanden mehr sichtbar. Das lässt sich nicht zurücknehmen.“ Bei einem Kommentar „und sein Kommentar“, ohne Kommentare nur „Der Beitrag ist danach …“.
- Buttons „Beitrag löschen“ (rot) und „Nicht löschen“.
- Danach zurück zur Liste mit dem Toast „Beitrag gelöscht“. Zurück führt nicht wieder zum gelöschten Beitrag.

## 4. Schreiben (`/beitraege/neu`) und Bearbeiten (`/beitraege/:id/bearbeiten`)

### Aufbau

1. **Kopfleiste:** Zurück und „Neuer Beitrag“ oder „Beitrag bearbeiten“.
2. **Raum:** ein Button je Raum, genau einer ist gewählt. Admins sehen zusätzlich „Ankündigungen“ als eigene Reihe darüber. Beim Bearbeiten steht der Raum nur als Text da, er lässt sich nicht ändern.
3. **Titel:** höchstens 200 Zeichen.
4. **Text:** Das Feld wächst mit, es scrollt die Seite. Darunter „Fett mit \*\*Sternchen\*\*, Listen mit „- “ am Zeilenanfang.“
5. **Fußbereich**, fest am unteren Rand: der Hauptbutton. Die Navigation ist ausgeblendet.

### Hauptbutton

| Fall | Beschriftung |
| --- | --- |
| Kein Raum | „Wähle einen Raum“, gesperrt |
| Kein Titel | „Titel fehlt“, gesperrt |
| Kein Text | „Text fehlt“, gesperrt |
| Mehr als 5000 Zeichen | „Text ist 120 Zeichen zu lang“, gesperrt |
| Bereit | „Veröffentlichen“ |
| Bereit, Ankündigung | „An alle veröffentlichen“ |
| Bearbeiten, geändert | „Änderungen speichern“ |
| Bearbeiten, unverändert | „Änderungen speichern“, gesperrt |

Der erste zutreffende Fall gilt.

### Verhalten

- Ist die Liste nach einem Raum gefiltert, in dem man schreiben darf, ist er vorausgewählt. Sonst keiner.
- Ankündigungen zeigen unter den Räumen in der Warnfarbe „Geht per Push und E-Mail an alle Mitglieder.“ Eine Rückfrage gibt es nicht.
- Beim Bearbeiten einer Ankündigung steht dort in Grau „Mitglieder werden nicht erneut benachrichtigt.“
- Nach dem Veröffentlichen öffnet sich der neue Beitrag, Zurück führt von dort zur Liste. Nach dem Speichern geht es zurück zum Beitrag.
- Scheitert das Senden, bleibt alles stehen, und ein Toast nennt den Fehler. Während des Sendens ist der Button gesperrt.
- Mit offener Tastatur sitzt der Fußbereich auf der Tastatur, und die Schreibmarke bleibt darüber sichtbar.

### Entwurf

- Raum, Titel und Text werden beim Tippen auf dem Gerät gespeichert, getrennt für „neu“ und je bearbeitetem Beitrag.
- Verlassen ist jederzeit ohne Rückfrage möglich. Stand etwas da, erscheint der Toast „Entwurf gespeichert“.
- Beim nächsten Öffnen steht der Entwurf wieder da, darüber „Entwurf von gestern, 21:14“ und „Verwerfen“. „Verwerfen“ stellt den Ausgangszustand her. Der Raum des Entwurfs geht vor dem Raum aus der Liste.
- Veröffentlichen, Speichern und Ausloggen löschen Entwürfe.

## 5. Zustände

| Zustand | Was man sieht |
| --- | --- |
| Liste lädt | Kopfleiste und Filter sofort, darunter Platzhalter in Zeilengröße |
| Liste nicht geladen | „Beiträge konnten nicht geladen werden“, „Prüfe deine Verbindung und versuche es noch einmal.“, „Erneut versuchen“ |
| Neuladen fehlgeschlagen | Die alte Liste bleibt stehen, dazu ein Toast |
| Raum ohne Beiträge | „Noch keine Beiträge in „Social““ und „Ersten Beitrag schreiben“, der Raum ist dort vorausgewählt. Der Button fehlt bei Ankündigungen für alle außer Admins |
| Suche ohne Treffer | „Keine Beiträge gefunden“ und „Suche und Filter zurücksetzen“ |
| Gar keine Beiträge | „Noch keine Beiträge“ und „Ersten Beitrag schreiben“ |
| Beitrag lädt | Titel und Autor sofort, wenn man aus der Liste kommt, sonst Platzhalter |
| Beitrag nicht geladen | Wie bei der Liste, mit „Der Beitrag konnte nicht geladen werden“ |
| Beitrag ohne Kommentare | „Noch keine Kommentare. Schreib den ersten.“ |
| Beitrag gelöscht | „Dieser Beitrag wurde gelöscht“ und „Alle Beiträge“, ohne Eingabe |
| Beitrag gibt es nicht | „Diesen Beitrag gibt es nicht“ und „Alle Beiträge“, ohne Eingabe |
| Bearbeiten ohne Recht oder gelöscht | Weiterleitung zum Beitrag |

Gäste landen beim Login und danach auf der gewünschten Seite, wie heute.

## 6. Maße und Farben

Nicht Genanntes wie in Event-Liste und Detailseite.

| Element | Wert |
| --- | --- |
| Titel „Beiträge“ | Space Grotesk 700, 28 px |
| Zeile | Innenabstand 16 px oben, unten und seitlich; 14 px zwischen Avatar und Text |
| Avatar | Liste 40 px, Beitrag 36 px, Chat 28 px wie heute; Admins im Beitrag und Chat mit gelbem Ring |
| Titel in der Zeile | Raleway 600, 17 px, Zeilenhöhe 23 px |
| Zeile 2 | 15 px, Zeilenhöhe 21 px, 3 px Abstand davor |
| Zeile 3 | 13 px, Zeilenhöhe 18 px, 7 px Abstand davor |
| Suchfeld | wie in der Event-Liste, Platzhalter „Beiträge suchen“ |
| Raum-Filter | wie die Filterleiste der Event-Liste; das Megafon ist 56 px breit |
| Titel des Beitrags | Space Grotesk 700, 26 px, Zeilenhöhe 1,2; am Desktop 30 px |
| Text des Beitrags | Raleway 400, 16 px, Zeilenhöhe 1,5 |
| „Kommentare (6)“ | Space Grotesk 600, 20 px, 28 px Abstand davor |
| Pfeil-Button | 44 px, 16 px vom rechten Rand, 12 px über der Eingabe, `floating-surface` |
| Raum-Buttons | 44 px hoch, 8 px Abstand, gewählt wie im Filter-Sheet der Event-Liste |
| Felder | Titel 48 px hoch, Text mindestens 200 px; Schrift 16 px, sonst zoomt iOS |
| Hauptbutton | 48 px hoch, über die volle Breite |

Gelb als Schrift (Links, „Admin“, gewählter Raum, Pin) folgt der Akzentschrift aus der Spec der Event-Liste: `#ffb700` im dunklen, `#7c3e0b` im hellen Modus. Das betrifft auch Links in `ThreadsMarkdownBody`.

## 7. Desktop

Ab `lg` dieselben Inhalte in der zentrierten Spalte unter dem bestehenden Header.

| Teil | Desktop |
| --- | --- |
| Kopf der Liste | Titel 30 px, rechts der gelbe Button „Neuer Beitrag“ |
| Raum-Filter | Zeile unter dem Titel statt schwebend, „Ankündigungen“ ausgeschrieben. Klebt unter dem Header |
| Suche | Das Feld steht immer sichtbar rechts in der Filterzeile und füllt den Rest der Breite |
| Zeile | Graue Fläche beim Überfahren |
| Beitrag | Zurück, „Benachrichtigungen“ und „Verwalten“ mit Text. Die Eingabe klebt am unteren Rand der Spalte |
| Schreiben | Der Hauptbutton steht rechts im klebenden Fußbereich und ist so breit wie sein Text |

## 8. Umsetzung

Stand des Codes: `develop`, Commit 12bd483. Es ist keine Änderung am Datenbankschema nötig. Am besten nach der Event-Liste umsetzen: Kopf ohne Zurück, Filterleiste und Akzentschrift entstehen dort.

### Bausteine

| Teil | Baustein |
| --- | --- |
| Rahmen | Layout `subpage` auf allen vier Seiten; `mobileNav: false` auf Beitrag, Schreiben und Bearbeiten |
| Kopfleiste der Liste | `AppTopBar` mit großem Titel und Suchfeld, aus der Event-Liste |
| Raum-Filter | Die Filterleiste der Event-Liste: Den gemeinsamen Teil nach `app/` ziehen, Einträge als Eingabe |
| Zeile | neu `threads/ThreadListRow.vue` |
| Beitragskopf | neu `threads/ThreadPostHeader.vue` |
| Kommentare | `ThreadsThreadChat`, erweitert um einen Slot über dem angehefteten Kommentar, den Startpunkt (Anfang oder Ende) und den Pfeil-Button. Die Kommentar-Seite der Events startet weiter am Ende und bekommt den Button mit |
| Glocke | `ThreadsThreadOverrideButton` |
| „⋯“ | neu `threads/ThreadAdminMenu.vue`, Vorbild `EventAdminMenu` |
| Rückfrage | `AppConfirm` statt `window.confirm` |
| Formular | neu `threads/ThreadForm.vue` für Schreiben und Bearbeiten |
| Seite mit festem Hauptbutton | neu in `app/`: Fußbereich, der mit `useAreaAboveKeyboard` auf der Tastatur sitzt. Die Event-Formulare sollen ihn auch nutzen |

`ThreadListEntry`, `ThreadsPinnedComments` und `ThreadOverrideMenu` entfallen. Die erste nutzt bis zum Umbau der Event-Liste noch die Startseite.

### Daten

- `GET /api/threads`: je Eintrag zusätzlich Autor (Name, Avatar) und neuester nicht gelöschter Kommentar (Text, Autor). Beides mit je einer Abfrage für alle Einträge, nicht je Zeile.
- Die Liste ruft mit `excludeEmptyEventThreads=true` ab und filtert Räume und Suche im Browser. Der Beitragstext ist in der Antwort schon enthalten.
- `GET /api/threads/:id`: zusätzlich Autor (Name, Avatar, Admin). Die Namensform „Robin T.“ gibt es in `list-comments-with-authors.ts`.
- `GET /api/threads/:id` liefert gelöschte Beiträge heute mit Titel und Text aus. Beides leeren, wie es `listComments` bei gelöschten Kommentaren tut.
- Anlegen, Bearbeiten und Löschen gibt es schon. `POST /api/threads` liefert die `id` für die Weiterleitung.

### Markdown

In `shared/utils/markdown.ts` `breaks` und `linkify` einschalten, dazu `md.linkify.set({ fuzzyLink: false })`. Sonst wird aus „gemacht.Am Montag“ ein Link.

### Logik als reine Funktionen in `shared/utils/`, test-first

- Zeitpunkt der Zeile, in Berliner Zeit wie in `comment-stream.ts`. `relativeTime` hängt an der Uhr des Geräts und passt hier nicht.
- Zeile 2: neuester Kommentar oder Textanfang, aufbauend auf `markdownToLine`
- Suche: Treffer je Eintrag und die Textstelle für Zeile 2, ohne Markdown-Zeichen
- Zustand des Hauptbuttons
- Vorauswahl des Raums aus Entwurf, Filter und Rechten
- Entwurf lesen und schreiben; Unlesbares wird ignoriert

### Stolperfallen

- **Routen:** `beitraege/[id].vue` wird `beitraege/[id]/index.vue`, sonst wäre „Bearbeiten“ eine verschachtelte Seite.
- **Zurück:** `labelForPrevious` in `back-link.ts` kennt „Schreiben“ und „Bearbeiten“ nicht. Nach dem Veröffentlichen `navigateTo` mit `replace: true`, nach dem Speichern `router.back()`, bei direktem Aufruf ersetzen.
- **Löschen:** Kam man aus der Liste, `router.back()`, sonst zur Liste mit `replace`.
- **Startpunkt:** `scrollToTop: false` ist für den Chat gedacht. Der Beitrag braucht es nur mit `#neueste`.
- **Entwurf:** Schlüssel mit der Id des Mitglieds, erst nach dem Einhängen lesen, sonst passen Server und Browser nicht zusammen.
- **Mitwachsendes Feld:** Safari hält die Schreibmarke nur über der Tastatur, nicht über dem Fußbereich. Dafür `scroll-padding-bottom` in Höhe des Fußbereichs setzen und am Gerät prüfen.
- **Texte:** Der Toast „Du folgst diesem Thread“ in `useThreadOverride` und „Neuer Kommentar in einem Thread“ in den Benachrichtigungen nennen einen internen Begriff. Besser „Du bekommst jeden neuen Kommentar“ und „Neuer Kommentar“.

### Abnahme

1. Training wählen, etwas suchen, Beitrag öffnen, Zurück: gleiche Stelle, gleicher Raum, gleiche Suche.
2. Ein Beitrag mit vielen Kommentaren öffnet am Titel. Der Pfeil führt ans Ende und verschwindet dort.
3. Die Benachrichtigung über einen Kommentar öffnet am Ende.
4. Text tippen, App schließen, neu öffnen: Der Entwurf ist da. Nach dem Veröffentlichen ist er weg.
5. Als Admin ohne Filter „Neuer Beitrag“ öffnen: Kein Raum ist gewählt.
6. Zwei Zeilen und eine eingefügte Adresse schreiben: Umbruch und Link stimmen im Beitrag und im Kommentar.
7. Ein neues Event ohne Kommentare erscheint nicht in der Liste.
8. Als Mitglied, Autor und Admin, bei 360 px und am Desktop, hell und dunkel, am iPhone mit offener Tastatur.

## Nicht Teil dieser Spec

- Zähler und Markierung für Ungelesenes (#291)
- Suche in Kommentaren; dafür müsste der Server suchen
- Bilder, Reaktionen
- Raum nachträglich ändern
- Nachladen in Schritten; die Liste lädt wie heute alles auf einmal

## Bilder

| Datei | Zeigt |
|---|---|
| `screens/handy-liste.png` | Handy: Alle Beiträge |
| `screens/handy-raum.png` | Handy: Raum Training gewählt |
| `screens/handy-suche.png` | Handy: Suche mit Treffern |
| `screens/handy-suche-leer.png` | Handy: Suche ohne Treffer |
| `screens/handy-360.png` | Handy: Liste bei 360 px |
| `screens/handy-beitrag.png` | Handy: Beitrag beim Öffnen |
| `screens/handy-beitrag-ende.png` | Handy: Beitrag, am Ende der Kommentare |
| `screens/handy-eigen.png` | Handy: Eigener Beitrag |
| `screens/handy-menue.png` | Handy: Eigener Beitrag: verwalten |
| `screens/handy-loeschen.png` | Handy: Rückfrage beim Löschen |
| `screens/schreiben-neu.png` | Schreiben: Neuer Beitrag |
| `screens/schreiben-tastatur.png` | Schreiben: Mit offener Tastatur |
| `screens/schreiben-ankuendigung.png` | Schreiben: Ankündigung, nur Admins |
| `screens/schreiben-entwurf.png` | Schreiben: Entwurf wiederhergestellt |
| `screens/schreiben-bearbeiten.png` | Schreiben: Beitrag bearbeiten |
| `screens/zustand-laden.png` | Zustände: Liste lädt |
| `screens/zustand-fehler.png` | Zustände: Liste nicht geladen |
| `screens/zustand-leer.png` | Zustände: Raum ohne Beiträge |
| `screens/zustand-sonderfaelle.png` | Zustände: Sonderfälle in den Zeilen |
| `screens/zustand-beitrag-laden.png` | Zustände: Beitrag lädt |
| `screens/zustand-ohne-kommentare.png` | Zustände: Ankündigung ohne Kommentare |
| `screens/zustand-geloescht.png` | Zustände: Gelöschter Beitrag |
| `screens/hell-liste.png` | Hell: Alle Beiträge |
| `screens/hell-raum.png` | Hell: Raum Training gewählt |
| `screens/hell-suche.png` | Hell: Suche mit Treffern |
| `screens/hell-beitrag.png` | Hell: Beitrag beim Öffnen |
| `screens/hell-beitrag-ende.png` | Hell: Beitrag, am Ende der Kommentare |
| `screens/hell-ankuendigung.png` | Hell: Ankündigung schreiben, nur Admins |
| `screens/hell-loeschen.png` | Hell: Rückfrage beim Löschen |
| `screens/desktop-liste.png` | Desktop: Alle Beiträge |
| `screens/desktop-beitrag.png` | Desktop: Beitrag |
| `screens/desktop-neu.png` | Desktop: Neuer Beitrag |
| `screens/desktop-hell.png` | Desktop: Heller Modus |
