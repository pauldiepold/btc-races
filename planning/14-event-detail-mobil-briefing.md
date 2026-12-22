# Design-Briefing: Event-Detailseite mobil

> Eingabe für Claude Design. Ergebnis: drei vergleichbare Layoutvarianten, danach Ausarbeitung des Favoriten.
> Dieses Dokument ist eigenständig; Zugriff auf das Repo ist nicht nötig.

## Auftrag (Runde 1)

Gestalte die Event-Detailseite einer Vereins-App (Berlin Track Club, Leichtathletik) für das Handy in **drei Layoutvarianten A, B und C**. Die App ist eine installierte Web-App und soll sich wie eine native App anfühlen.

- Sechs Artboards, 390 × 844 px: jede Variante in den Zuständen **„offen“** (noch nicht angemeldet) und **„angemeldet“**.
- Darunter je Variante ein siebtes bis neuntes Artboard mit der **ganzen Seite** in voller Scrollhöhe, Zustand „angemeldet“.
- Dunkler Modus. Überall **identischer Inhalt** (siehe unten), damit nur das Layout verglichen wird.
- Noch keine Sheets, keine Admin-Ansicht, kein heller Modus. Das folgt in Runde 2.

## Was die Seite leisten muss

In dieser Reihenfolge wichtig für ein Mitglied:

1. Was ist es, wann, wo?
2. Bin ich angemeldet, und bis wann kann ich etwas ändern?
3. Wer kommt noch?
4. Was wird besprochen?
5. Details: Wettbewerbe, Veranstalter, Dokumente

## Gilt für alle Varianten

- **Kompakte Leiste oben**, mit Platz für die Statusleiste des Geräts: links Zurück-Pfeil, rechts Teilen und „⋯“. Der Eventname erscheint darin erst, wenn der große Titel weggescrollt ist. Kein Logo.
- **Schwebende Navigation unten bleibt**: zentrierte Pille mit vier runden Icon-Feldern (je 48 px, Pille gesamt ca. 218 × 62 px), 16 px über dem sicheren unteren Rand. Icons: Events (aktiv, gelb gefüllt), Beiträge, Meine Anmeldungen, Profil. Keine Beschriftung. Sie verschwindet beim Runterscrollen und kommt beim Hochscrollen zurück.
- **Kein Footer.**
- Touch-Ziele mindestens 44 × 44 px, Fließtext mindestens 16 px, Nebentexte mindestens 12 px.
- Seltenes und Admin-Aktionen liegen hinter „⋯“, nicht auf der Seite.
- Ort, Dokumente und „Alle Wettbewerbe“ sind antippbare Zeilen über die volle Breite, mit Pfeil.
- Status nie nur über Farbe zeigen, immer mit Text.

## Die Varianten

Sie unterscheiden sich darin, wo die Anmeldung sitzt und wie der Inhalt gegliedert ist.

### A: Leiste über der Navigation

- Schmale schwebende Leiste direkt über der Navigations-Pille: links Status, rechts Aktion.
- Offen: „Meldeschluss in 5 Tagen“ + Button „Anmelden“. Angemeldet: „Angemeldet · 800 m, 1500 m“ + „Ändern“.
- Antippen öffnet später ein Sheet.
- Verschwindet die Navigation beim Scrollen, rutscht die Leiste nach unten und **bleibt sichtbar**.
- Inhalt: eine durchgehende Scrollseite.
- Zu lösen: Leiste und Pille dürfen zusammen nicht zu schwer wirken.

### B: Statuskarte oben

- Karte direkt unter Titel, Datum und Ort: Status, gewählte Disziplinen, Meldeschluss, Aktion.
- Sie scrollt mit. Unten schwebt nur die Navigation.
- Inhalt: eine durchgehende Scrollseite.
- Zu lösen: Die Karte ist klar das wichtigste Element, ohne den Titel zu erdrücken.

### C: Knopf neben der Navigation

- Eigener runder Knopf rechts neben der Pille, gleiche Höhe. Offen: gelb mit Plus. Angemeldet: grün mit Haken.
- Pille und Knopf stehen zusammen mittig.
- Inhalt in drei Reitern unter dem Titel: **Info**, **Anmeldungen (14)**, **Kommentare (8)**. Die Reiter bleiben beim Scrollen oben stehen.
- Der Status steht zusätzlich als kurze Textzeile unter dem Titel.
- Für C zeigt das Artboard mit ganzer Seite den Reiter „Anmeldungen“.
- Zu lösen: Der Knopf muss ohne Beschriftung verständlich sein.

## Inhalt (fiktiv, überall gleich verwenden)

- **Titel:** Abendsportfest Mitte
- **Art:** Wettkampf · LADV · Bahn, Priorität **B** (kleines gelbes Quadrat mit Buchstabe)
- **Datum:** Sa, 16. Mai 2026, 17:30 Uhr
- **Ort:** Stadion am Park, Berlin
- **Meldeschluss:** So, 10. Mai 2026 (in 5 Tagen)
- **Beschreibung:** „Schnelle Bahn und gute Felder über die Mittelstrecke. Wir treffen uns um 16 Uhr am Eingang.“
- **Eigene Anmeldung:** 800 m und 1500 m, Altersklasse Männer. Notiz: „Komme direkt von der Arbeit.“
- **Hinweis:** „Die Meldung bei LADV erfolgt durch die Coaches.“
- **Wettbewerbe:** 100 m, 200 m, 400 m, 800 m, 1500 m, 5000 m, Weitsprung
- **Veranstalter:** Musterverein Berlin
- **Dokument:** Ausschreibung.pdf
- **Anmeldungen:** 14 angemeldet, 2 abgemeldet. Zeilen mit Avatar (Initialen), Name und Disziplinen:
  - Alex Beispiel: 800 m · Männer, 1500 m · Männer
  - Kim Muster: 1500 m · Frauen
  - Robin Test: 5000 m · Männer, Notiz „Suche Mitfahrgelegenheit“
  - Sascha Probe: 400 m · Frauen, 800 m · Frauen
- **Kommentare (8):** Chat-Layout, ältester oben, eigene rechts in gelblicher Blase, fremde links mit Avatar. Darüber ein angehefteter Kommentar. Eingabezeile unter dem Strom. Dieses Layout ist bereits umgesetzt und **nicht Teil des Entwurfs**, also nur andeuten:
  - Angeheftet, Kim Muster (Admin): „Treffpunkt 16 Uhr am Haupteingang.“
  - Robin Test: „Fährt jemand ab Ostkreuz?“
  - Eigener: „Ja, 15:20 Uhr am Gleis.“

## Gestaltung

| Rolle | Dunkel | Hell (erst Runde 2) |
|---|---|---|
| Hintergrund | `#09090b` | `#ffffff` |
| Erhöhte Fläche | `#18181b` | `#ffffff` |
| Rahmen | `#27272a` | `#e4e4e7` |
| Text | `#fafafa` | `#18181b` |
| Nebentext | `#a1a1aa` | `#71717a` |
| Primär (BTC-Gelb) | `#ffb700` | `#ffb700` |

- Text auf Gelb ist dunkel (`#09090b`).
- Status: grün = angemeldet, amber = vielleicht, rot = abgemeldet oder abgesagt. Jeweils als getönte Fläche mit farbigem Text.
- Überschriften, Datum und Zahlen: **Space Grotesk** (600/700). Alles andere: **Raleway** (400 bis 700).
- Icons: **Phosphor**, Linienstil; aktiv gefüllt.
- Eckenradius heute sehr klein (ca. 2,4 px), Navigation und Avatare voll rund. Schwebende Elemente dürfen runder sein, Karten und Buttons bleiben kantig.
- Charakter: sportlich, klar, dicht, aber ruhig. Gelb sparsam, nur für Aktion und Aktives. Keine Verläufe, keine Stockfotos.
- Umsetzung später mit Nuxt UI v4 und Tailwind: Standardbausteine bevorzugen (Sheet, Reiter, Badge, Avatar, Button).

## Runde 2 (nur für den Favoriten)

**Anmelde-Sheet**

- Disziplinen auswählen, je mit Altersklasse; mindestens eine ist Pflicht
- Öffentliche Notiz, optional
- Anmelden, Änderungen speichern, abmelden

**„⋯“-Sheet**

- Admin: Person anmelden, Event bearbeiten, LADV-Sync (mit Zeitpunkt des letzten Syncs), LADV-Meldeliste, Event absagen
- Superuser zusätzlich: Event löschen
- Normale Mitglieder haben hier derzeit keine Einträge; dann entfällt „⋯“

**Zustände**

| Zustand | Anzeige |
|---|---|
| Frist abgelaufen, nicht angemeldet | „Meldefrist abgelaufen“, keine Aktion |
| Frist abgelaufen, angemeldet | nur Abmelden möglich |
| Abgemeldet | Status rot, erneut anmelden möglich |
| Abgesagt | deutlicher Hinweis mit Datum und Grund, keine Aktion |
| Kein LADV-Startpass | Hinweis „Wende dich an den Vorstand“, keine Aktion |
| Nicht eingeloggt | „Jetzt einloggen“, nur Anzahl der Anmeldungen, keine Namen, keine Kommentare |
| Laden | Titel, Datum und Ort sofort sichtbar, Rest als Platzhalter |

**Andere Event-Typen**

- Wettkampf ohne LADV-Meldung durch Coaches: Anmelden, Vielleicht, Nein; keine Disziplinwahl. Hinweis: „Du meldest dich eigenständig beim Veranstalter an.“
- Training und Social: Ja, Vielleicht, Nein; kein Meldeschluss, keine LADV-Infos. Zeigen, wie die drei Antworten im gewählten Layout ohne Umweg erreichbar sind.

**Außerdem:** heller Modus, langer Eventname (drei Zeilen), 360 px Breite, geöffnete Tastatur im Sheet.

## Übergabe zurück ins Repo

Am Ende eine schriftliche Spec, wie bei „Kommentare v3“: Entscheidungen mit Begründung, Aufbau von oben nach unten, Maße und Abstände, Verhalten beim Scrollen, Inhalt der Sheets und alle Zustände. Dazu der HTML-Export als visuelle Referenz.

## Nicht im Entwurf

- Navigationsverhalten und Seitenübergänge (eigenes Ticket)
- Umbau der Kommentare (Kommentare v3, #301)
- Desktop-Layout: bleibt vorerst, wie es ist
