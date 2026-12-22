# Event-Kommentare aufsteigend, mit Fenster der letzten 6

> Teilweise abgelöst durch [ADR 0008](0008-event-kommentare-eigene-seite.md): Fenster der letzten 6 und Inline-Darstellung entfallen, die aufsteigende Reihenfolge bleibt.

Die Event-Seite zeigt Kommentare wie die Beitragsseite **aufsteigend** (älteste oben, neueste unten). Damit die Seite nicht endlos lang wird, sind zunächst nur die **letzten 6** Kommentare sichtbar; ein Button „N ältere Kommentare anzeigen“ blendet den Rest clientseitig ein und bleibt danach ausgeklappt. Bei eingeklappter Liste zieht ein neuer Kommentar (eigener oder per Polling) das Fenster nach. Die Eingabe steht unter dem Strom, nicht sticky, ohne Auto-Scroll. Die Beitragsseite bleibt ungefenstert. Das löst PRD 12, B1 für die Event-Seite ab.

Blasen liest man von oben nach unten; ein absteigender Strom (neueste oben) zerreißt Antworten und widerspricht dem Chat-Layout (Folgen, Tages-Trenner, Zeitzeile unter Folgenende).

## Considered Options

- **Aufsteigend + Fenster von 6** *(gewählt)*: Konsistent mit der Beitragsseite, Seite bleibt kurz. Preis: ein Klick für ältere Kommentare; der erste sichtbare Kommentar muss immer eine Folge beginnen (Name) und einen Tages-Trenner davor haben.
- **Absteigend, Eingabe oben (PRD 12, B1)**: Verhindert Scrollen, bricht aber die Leserichtung der Blasen und das Folgen-Layout.
- **Aufsteigend ohne Fenster**: Einfach, aber die Event-Seite (LADV-Daten, Anmeldungen) wird bei vielen Kommentaren endlos lang.

## Consequences

- `buildCommentStream` nimmt eine optionale Fenstergröße und liefert `hiddenCount`. Gelöschte Kommentare zählen zum Fenster, die Überschrift zählt nur nicht gelöschte.
- Das Einblenden ist reiner Client-State; kein Server-Paging, alle Kommentare werden weiter geladen.
