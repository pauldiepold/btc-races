# Spec: Event-Detailseite mobil

Stand: 22. Dezember 2026. Gilt für Handys ab 360 px Breite, dunkel und hell. Das Desktop-Layout bleibt, wie es ist.

Visuelle Referenz: Leinwand „Event-Detailseite mobil“, Seiten „Favorit A“ und „Zustände“ (https://claude.ai/artifact/JNvZeA5HP42UkhEhQ9TY8j). Bei Widersprüchen gilt diese Spec.

## 1. Entscheidungen

| Entscheidung | Begründung | Preis |
|---|---|---|
| Anmeldung in einer schwebenden Leiste über der Navigations-Pille (Variante A) | Wichtigste Aktion der Seite; Status und Aktion bleiben beim Scrollen sichtbar | Leiste und Pille verdecken unten bis zu 126 px Inhalt, dazu kommt der Abstand zum Rand |
| Statuskarte oben (B) verworfen | Status ist nach dem Scrollen weg, die Karte schiebt die Teilnehmer nach unten | – |
| Keine Reiter auf der Seite | Mit kompakten Zeilen ist die Seite kurz genug; Reiter wären neben Leiste und Pille eine dritte feste Ebene und würden den angehefteten Kommentar verstecken | Ein Tipp mehr bis zur Liste und zum Chat |
| Anmeldungen als eine Zeile, Liste im Sheet | Spart rund 450 px | Notizen und Disziplinen stehen erst im Sheet |
| Status-Reiter im Anmeldungen-Sheet | Bewährt sich in der heutigen App | – |
| Kommentare als Vorschau, Chat im Vollbild | Im Verein eher kurze Absprachen; die Eingabezeile braucht den unteren Rand für sich | Kommentare v3 zieht in eine eigene Ansicht um, sein Chat-Layout bleibt |
| Rückfrage beim Abmelden nach Fristende | Dieser Schritt lässt sich nicht rückgängig machen | Ein Tipp mehr |
| Kein „⋯“ für normale Mitglieder | Sie haben dort keine Einträge | – |

## 2. Aufbau von oben nach unten

1. **Kopfleiste:** Zurück, Eventname (erst nach dem Scrollen), Teilen, „⋯“ nur für Admins und Superuser. Kein Logo.
2. **Titelblock:** Priorität (Quadrat mit Buchstabe) und Art, Titel, Datum mit Uhrzeit.
3. **Absage-Hinweis**, nur bei abgesagten Events.
4. **Ort:** antippbare Zeile mit Pfeil.
5. **Meldeschluss:** Datum, Restzeit, Hinweis zur Meldung. Entfällt bei Training, Social und abgesagten Events.
6. **Beschreibung**
7. **Anmeldungen:** eine antippbare Zeile.
8. **Kommentare:** angehefteter Kommentar, neuester Kommentar, Zeile „Alle 8 Kommentare“.
9. **Details:** Alle Wettbewerbe, Veranstalter, Dokumente.

Darüber schweben die Leiste und die Navigations-Pille. Es gibt keinen Footer.

### Zeile „Anmeldungen“

- Bis zu drei überlappende Avatare, dann „14 angemeldet“, darunter „Alex, Kim und 12 weitere“.
- Avatar ist das Profilbild; ohne Bild stehen die Initialen im Kreis.
- Ist man selbst angemeldet, steht man vorn: „Du, Alex und 12 weitere“.
- Training, Social und Wettkämpfe zum Selbstmelden: zweite Zeile „3 vielleicht, 2 nein“.

### Vorschau „Kommentare“

- Der neueste Kommentar steht einzeilig und wird abgeschnitten, eigene beginnen mit „Du:“.
- Ohne Kommentare gibt es nur die Zeile „Ersten Kommentar schreiben“.

## 3. Maße

| Element | Wert |
|---|---|
| Seitenrand | 16 px |
| Kopfleiste | 52 px plus sicherer oberer Rand (im Entwurf 47 px) |
| Titel | Space Grotesk 700, 30 px, Zeilenhöhe 1,15 |
| Datum | Space Grotesk 600, 18 px |
| Abschnittstitel | Space Grotesk 600, 20 px |
| Fließtext | Raleway 400, 16 px, Zeilenhöhe 1,5 |
| Nebentext | Raleway, 14 px; im Chat Namen 13 px |
| Zeilen | Ort und „Alle 8 Kommentare“ mind. 52 px, Anmeldungen mind. 68 px |
| Abstand vor Abschnitten | 28 px |
| Avatare | Zeile 36 px (6 px Überlappung), Liste 40 px, Chat 32 px |
| Navigations-Pille | 218 × 62 px, Felder 48 px, 16 px über dem sicheren unteren Rand |
| Leiste | seitlich 16 px, 8 px über der Pille; 56 px hoch, als reine Statusleiste 48 px |
| Buttons in der Leiste | 44 px hoch, voll rund |
| Buttons in Sheets | 48 px hoch, Radius 2,4 px |
| Sheet | obere Ecken 16 px, höchstens 770 px von 844 px Höhe |
| Leerraum am Seitenende | 192 px mit Leiste, 136 px ohne |

- Der Leerraum am Seitenende sorgt dafür, dass nichts dauerhaft verdeckt ist. Der sichere untere Rand ist darin mit 34 px eingerechnet.
- In der App `env(safe-area-inset-*)` statt der festen Werte aus dem Entwurf verwenden.
- Touch-Ziele sind mindestens 44 × 44 px.

## 4. Farben

| Rolle | Dunkel | Hell |
|---|---|---|
| Hintergrund | `#09090b` | `#ffffff` |
| Erhöhte Fläche, Sheet | `#18181b` | `#ffffff` |
| Rahmen | `#27272a` | `#e4e4e7` |
| Text | `#fafafa` | `#18181b` |
| Nebentext | `#a1a1aa` | `#71717a` |
| Primär | `#ffb700`, Text darauf `#09090b` | gleich |
| Angemeldet (Text / Fläche) | `#4ade80` / `#12291b` | `#166534` / `#dcfce7` |
| Vielleicht (Text / Fläche) | `#fbbf24` / `#33260a` | `#92400e` / `#fef3c7` |
| Abgemeldet, abgesagt (Text / Fläche) | `#f87171` / `#311517` | `#b91c1c` / `#fee2e2` |
| Schwebende Fläche | `rgba(24,24,27,.82)` | `rgba(255,255,255,.86)` |
| Rahmen schwebend | `#3f3f46` | `#d4d4d8` |
| Eigene Chat-Blase | `#3a2c08` | `#ffe9b0` |

- `#ffb700` gilt auch im dunklen Modus. Das `#ffd71b` aus dem alten Design System nicht verwenden.
- Schwebende Elemente: `backdrop-filter: blur(16px)` und ein weicher Schatten. Keine Verläufe.
- Status immer mit Text zeigen, nie nur über Farbe.

## 5. Verhalten beim Scrollen

- **Runter** (mehr als 6 px, ab 24 px Scrollhöhe): Die Pille fährt nach unten aus dem Bild. Die Leiste rutscht 70 px tiefer an ihren Platz und bleibt sichtbar.
- **Hoch** (mehr als 6 px) oder ganz oben: Beide kehren zurück.
- Dauer 250 ms, `cubic-bezier(0.16, 1, 0.3, 1)`. Bei `prefers-reduced-motion` ohne Animation.
- Das Nachfedern am Seitenanfang und -ende darf die Pille nicht umschalten.
- Der Eventname erscheint in der Kopfleiste, sobald der große Titel ganz weggescrollt ist. Das über die Position des Titels lösen, nicht über einen festen Wert, weil er bis zu drei Zeilen lang sein kann. In der Kopfleiste steht er einzeilig und wird abgeschnitten.

## 6. Leiste: alle Zustände

### Wettkampf mit LADV-Meldung durch die Coaches

| Zustand | Leiste | Aktion |
|---|---|---|
| Offen | „Meldeschluss in 5 Tagen“ | „Anmelden“ (gelb) öffnet das Anmelde-Sheet |
| Angemeldet | grün, Haken, „Angemeldet · 800 m, 1500 m“ | „Ändern“ öffnet das Sheet |
| Angemeldet, mehr als zwei Disziplinen | „Angemeldet · 3 Disziplinen“ | „Ändern“ |
| Abgemeldet, Frist läuft | rot, „Abgemeldet“ | „Neu anmelden“ öffnet das Sheet |
| Frist abgelaufen, nicht angemeldet | „Meldefrist abgelaufen“ | keine |
| Frist abgelaufen, angemeldet | grün, wie angemeldet | „Abmelden“ mit Rückfrage |
| Kein LADV-Startpass | „Kein LADV-Startpass“, „Wende dich an den Vorstand“ | keine |
| Nicht eingeloggt | „Meldeschluss in 5 Tagen“ | „Jetzt einloggen“ |
| Abgesagt | keine Leiste, Hinweis unter dem Datum | keine |
| Laden | Platzhalter in gleicher Größe | keine |

### Direkte Antwort ohne Sheet

| Event | Leiste | Hinweis |
|---|---|---|
| Training, Social | „Dabei?“ mit „Ja“, „Vielleicht“, „Nein“ | kein Meldeschluss, keine LADV-Infos |
| Wettkampf zum Selbstmelden | „Anmelden“, „Vielleicht“, „Nein“ | „Du meldest dich eigenständig beim Veranstalter an.“ beim Meldeschluss |

- Ein Tipp speichert sofort. Die gewählte Antwort ist getönt und hat ein Icon, „Anmelden“ wird zu „Angemeldet“.
- Ein zweiter Tipp auf die gewählte Antwort nimmt sie zurück.
- Bei Wettkämpfen zum Selbstmelden bleiben die Antworten auch nach dem Meldeschluss änderbar. Die Leiste ändert sich dann nicht, beim Meldeschluss steht „(abgelaufen)“.

## 7. Sheets und Vollbild

Alle Sheets haben Griff, Titel und Schließen-Button. Sie schließen auch per Tipp auf den abgedunkelten Hintergrund.

**Anmelden / Anmeldung ändern**

- Eine Zeile je Disziplin mit Checkbox. Ist sie gewählt, erscheint rechts die Altersklasse.
- Notiz: „öffentlich, optional“.
- Hinweis: „Die Meldung bei LADV erfolgt durch die Coaches.“
- Button „Anmelden“ oder „Änderungen speichern“. Ohne Disziplin ist er gesperrt und zeigt „Wähle mindestens eine Disziplin“.
- Beim Ändern zusätzlich „Abmelden“ in Rot.
- Geöffnete Tastatur: Das Sheet sitzt auf der Tastatur, die Liste scrollt, Notizfeld und Hauptbutton bleiben sichtbar. Hinweis und „Abmelden“ sind so lange ausgeblendet.

**Rückfrage nach Fristende**

- Titel „Wirklich abmelden?“, Text „Die Meldefrist ist abgelaufen. Du kannst dich danach nicht wieder anmelden.“
- Buttons „Abmelden“ und „Angemeldet bleiben“.

**Anmeldungen**

- Reiter mit Anzahl. LADV-Wettkampf: Angemeldet, Abgemeldet. Sonst: Angemeldet, Vielleicht, Nein.
- Je Person Avatar, Name, Disziplinen mit Altersklasse und Notiz; bei Training und Social nur Avatar und Name.
- Die eigene Zeile steht oben und heißt „Du“.

**Kommentare (Vollbild)**

- Kopf mit Zurück, „Kommentare (8)“ und Eventname. Darunter fest der angeheftete Kommentar.
- Chat nach Kommentare v3, ältester oben, beim Öffnen ans Ende gescrollt.
- Eingabezeile fest am unteren Rand. Leiste und Pille sind hier ausgeblendet.

**„⋯“ (Event verwalten)**

| Eintrag | Admin | Superuser |
|---|---|---|
| Person anmelden | ja | ja |
| Event bearbeiten | ja | ja |
| LADV-Meldeliste | ja | ja |
| LADV-Sync starten, mit Zeitpunkt des letzten Syncs | ja | ja |
| Event absagen (rot) | ja | ja |
| Event löschen (rot) | nein | ja |

**Event absagen (Rückfrage)**

- Titel „Event absagen?“, Text „Anmelden ist danach nicht mehr möglich. Event, Anmeldungen und Kommentare bleiben sichtbar.“
- Feld „Grund“, für alle sichtbar. Pflicht, weil der Absage-Hinweis ihn anzeigt.
- Buttons „Event absagen“ (rot) und „Nicht absagen“.

**Event löschen (Rückfrage, nur Superuser)**

- Titel „Event löschen?“. Der Text nennt Eventname, Zahl der Anmeldungen und Kommentare und verweist auf das Absagen als Alternative.
- Buttons „Endgültig löschen“ (rot) und „Nicht löschen“. Danach zurück zur Eventliste.

## 8. Weitere Seitenzustände

- **Abgesagt:** rote Hinweisfläche unter dem Datum mit „Abgesagt am …“ und Grund. Die Anmeldungen heißen „14 waren angemeldet“.
- **Nicht eingeloggt:** nur die Anzahl der Anmeldungen, nicht antippbar, mit „Namen und Kommentare nach dem Einloggen“. Der Abschnitt Kommentare entfällt. Die Namen dürfen auch nicht in der Antwort des Servers stehen.
- **Laden:** Titel, Datum und Ort sofort, der Rest als Platzhalter in Endgröße, damit nichts springt.

## 9. Umsetzung mit Nuxt UI

| Teil | Baustein |
|---|---|
| Sheets | `UDrawer` |
| Status-Reiter im Sheet | `UTabs` mit Badge |
| Avatare | `UAvatar`, `UAvatarGroup` |
| Formular | `UCheckbox`, `USelect`, `UInput`, `UButton` |
| Platzhalter | `USkeleton` |
| Leiste | eigene Komponente, ein Zustand als Eingabe |

Icons: Phosphor im Linienstil, aktive und Status-Icons gefüllt. Verwendet: `arrow-left`, `share-network`, `dots-three`, `map-pin`, `hourglass-medium`, `caret-right`, `push-pin`, `check-circle`, `question`, `x-circle`, `clock`, `warning-circle`, `lock`, `calendar-x`, `user`, `x`, `paper-plane-right`. Navigation: `calendar-dots`, `chats-circle`, `calendar-check`, `user`. „⋯“-Sheet: `user-plus`, `pencil-simple`, `list-checks`, `arrows-clockwise`, `calendar-x`, `trash`.

Den Zustand der Leiste an einer Stelle berechnen. Vorschlag zur Reihenfolge, der erste Treffer gilt: Laden, abgesagt, nicht eingeloggt, direkte Antwort, angemeldet, Frist abgelaufen, kein Startpass, abgemeldet, offen. Bei „angemeldet“ entscheidet die Frist zwischen „Ändern“ und „Abmelden“.

Barrierefreiheit: Icon-Buttons mit `aria-label`, Antworten mit `aria-pressed`, Sheets mit Fokusfalle und Fokus-Rückgabe.

## 10. Offen

1. **Vergangene Events:** Empfohlen ist, die schwebende Anmelde-Leiste auszublenden und in der Zeile „Anmeldungen“ „12 waren angemeldet“ zu zeigen. Noch nicht bestätigt und nicht entworfen.
2. **Zurück-Geste:** Schließt sie zuerst ein offenes Sheet oder den Chat? Empfohlen ist ja; gehört zum Ticket für das Navigationsverhalten.
3. **Links aus Benachrichtigungen:** Führt ein neuer Kommentar direkt in den Chat? Empfohlen ist ja.

## Nicht Teil dieser Spec

- Navigationsverhalten und Seitenübergänge (eigenes Ticket)
- Umbau der Kommentare (Kommentare v3, #301), abgesehen vom neuen Ort
- Desktop-Layout
