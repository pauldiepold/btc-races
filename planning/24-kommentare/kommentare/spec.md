# Kommentare: Anforderungen

Stand: 23. Dezember 2026. Gestaltung mit Paul abgestimmt. Alle Punkte sind bestätigt (24. Dezember 2026). Umsetzung und Entscheidungen: Issue #423.

Bilder: `screens/`. Alle Zustände zum Nachmessen: `kommentare.html`. Bei Widersprüchen gilt das Issue, danach diese Spec.

**Gilt für** den Chat unter Events und unter Beiträgen, beide nutzen `ThreadsThreadChat`. Zeilen mit Zusagen gibt es nur bei Events.

**Unverändert:** Kopfleiste, angeheftete Zeile oben, Pfeil zum neuesten Kommentar, Rechte, Startposition beim Öffnen, die Vorschau auf der Event-Seite.

## 1. Kommentar (`event.png`, `event-hell.png`)

- Avatar (34 px) oben links neben dem Namen statt unten neben der Blase, mit Foto oder Initialen wie bisher. Admins behalten den gelben Ring.
- Name, „Admin“ und Uhrzeit stehen in einer Zeile über der Blase: Name 14/20 px, 700; Uhrzeit 13 px, `text-muted`. Die Zeitzeile unter der Blase entfällt. „bearbeitet“ steht hinter der Uhrzeit.
- Eigene Kommentare stehen rechts, ohne Name und Avatar, mit der Uhrzeit darüber.
- Blase: Schrift 16/22 px statt 14 px, kein Rahmen, `rounded-md`, Innenabstand 8 px oben, 9 px unten, 13 px seitlich, höchstens 300 px breit.
- Mehrere Kommentare einer Person kurz hintereinander teilen sich wie bisher eine Kopfzeile. Sie zeigt die Uhrzeit des ersten. Wurde ein späterer bearbeitet, steht „bearbeitet“ klein unter seiner Blase.
- Abstand: 18 px zwischen Personen, 3 px innerhalb einer Folge.
- Der Tag („Heute“) steht mittig ohne Linien, 13/18 px, 600, `text-muted`.
- Besteht ein Kommentar nur aus ein bis drei Emojis, steht er groß (44 px) und ohne Blase. Mit Zitat oder angeheftet behält er sie.

| Fläche | Farbe |
| --- | --- |
| Blase anderer | `--ui-bg-accented` |
| Eigene Blase | `--accent-bg-strong` |
| Angehefteter Kommentar im Verlauf, auch ein eigener | `--accent-bg` |
| Gelöscht | keine Fläche, gestrichelter Rahmen, kursiv „Kommentar gelöscht“ |

## 2. Reaktionen (`antippen.png`, `alle-emojis.png`)

- Jedes Emoji ist möglich, nicht nur eine feste Auswahl.
- Ein Tipp auf einen Kommentar öffnet wie bisher die Aktionen. Neu steht darüber eine Reihe mit fünf schnellen Emojis (👍 ❤️ 😂 🎉 💪) und einem Plus. Eigene Reaktionen sind darin markiert.
- Das Plus öffnet alle Emojis: Suche auf Deutsch, zuletzt benutzte, nach Gruppen.
- Unter dem Kommentar steht je Emoji ein Etikett mit Anzahl: 28 px hoch, `rounded-full`, 6 px Abstand. Hat man selbst so reagiert, `--accent-bg-strong`, sonst `bg-elevated` mit Rahmen `border-accented`. Viele Reaktionen brechen in die nächste Zeile um. Die Tippfläche ist größer als das Etikett.
- Ein Tipp auf ein Etikett setzt oder entfernt die eigene Reaktion. Gibt es keine mehr, verschwindet das Etikett.
- Neue Reaktionen anderer erscheinen ohne Neuladen, so wie heute neue Kommentare.
- Eine Person kann mehrere verschiedene Emojis vergeben, auch am eigenen Kommentar.
- Wer reagiert hat, zeigt langes Drücken auf das Etikett, am Desktop das Darüberfahren.
- Reaktionen lösen keine Benachrichtigung aus und ändern weder die Letzte Aktivität noch die Anzahl der Kommentare.
- Wird ein Kommentar gelöscht, verschwinden seine Reaktionen.

## 3. Antworten (`antworten.png`)

- Neue Aktion „Antworten“, als erste in der Liste, für jeden Kommentar.
- Danach ist das Eingabefeld aktiv. Darüber steht, worauf man antwortet: Name und Anfang des Texts in einer Zeile, mit X zum Verwerfen. Das X lässt den getippten Text stehen.
- Die Antwort steht wie jeder Kommentar an ihrer zeitlichen Stelle. Oben in der Blase zeigt sie das Zitat: Name und eine Zeile Text, beim eigenen Kommentar „Du“.
- Ein Tipp auf das Zitat springt zum Original und hebt es kurz hervor.
- Ist das Original gelöscht, steht im Zitat „Kommentar gelöscht“ (`sonderfaelle.png`). Wird es bearbeitet, zeigt das Zitat den neuen Text.

## 4. „Robin ist dabei“, nur bei Events (`event.png`)

- Sagt jemand zu, steht das als Zeile an der zeitlich passenden Stelle: grüner Haken in der Avatar-Spalte (24 px, `--status-positive-bg`, `--status-positive`), daneben der Text in 14/20 px.
- Als Zusage zählt der Status, den auch die Zeile „Anmeldungen“ der Event-Seite zählt, also „Ja“ oder „Angemeldet“. „Vielleicht“ und Absagen stehen nicht im Verlauf.
- Mehrere Zusagen am selben Tag ohne Kommentar dazwischen werden eine Zeile: „Robin ist dabei“, „Sascha und Noa sind dabei“, „Sascha, Noa und 3 weitere sind dabei“. Bis drei Personen stehen alle Namen da. Für einen selbst: „Du bist dabei“, „Du und Noa seid dabei“.
- Ein Tipp auf die Zeile öffnet das Sheet „Anmeldungen“.
- Nimmt jemand die Zusage zurück, verschwindet die Person aus der Zeile.
- Die Zeilen zählen nicht als Kommentare, benachrichtigen nicht und lösen keinen gelben Punkt am Pfeil aus. In der Beiträge-Liste ändern sie nichts.
- Gibt es nur Zusagen und keinen Kommentar, steht darunter weiter „Noch keine Kommentare. Schreib den ersten.“

## 5. Kommentarfeld

- Deutlich kleiner: nur noch ein Feld, 44 px hoch, ohne zweiten Rahmen, mit 6 px Abstand oben und unten. Fläche `--ui-bg-accented`, `rounded-md`, Platzhalter „Kommentar schreiben …“.
- Der gelbe Senden-Knopf (36 px, Tippfläche 44 px) sitzt im Feld und erscheint erst, wenn Text da ist.
- Das Feld wächst wie bisher mit dem Text.

## 6. Desktop

Kein eigener Entwurf: gleiche Darstellung in der zentrierten Spalte. Das Menü am Kommentar bekommt dieselbe Reihe mit Emojis und „Antworten“.

## Nicht enthalten

Start-Countdown im Chat, eigene Farben je Person, Linien zwischen Frage und Antwort, Erwähnungen mit @, Bilder in Kommentaren.

## Entschieden

1. **Zeitpunkt der Zusage:** Es gilt der letzte Wechsel zur Zusage, dafür gibt es ein eigenes Feld. Bei bestehenden Anmeldungen ohne diesen Wert gilt der Zeitpunkt der Anmeldung.
2. **Benachrichtigung bei Antworten:** Die zitierte Person bekommt „Robin T. hat dir geantwortet“ statt der allgemeinen Nachricht. Stummgeschaltet bleibt stumm.
3. **Ältere Geräte:** Kästchen sind in Ordnung. Die Auswahl reicht bis Emoji 15.0, ohne Hautfarben.
