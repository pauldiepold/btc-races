# Gesamtbild der App: sechs globale Anpassungen

Stand: 23. Dezember 2026, geprüft am Code von `develop` (c270317). Mit Paul abgestimmt. Mit „(Vorschlag)“ markierte Punkte hat Paul nicht einzeln bestätigt.

Bilder in `screens/`, aufgenommen in der laufenden App mit einem Prototyp und Testdaten. Bei Widersprüchen gilt diese Spec. Die Teile hängen nicht voneinander ab.

**Nicht Teil dieser Spec:** Admin- und Superuser-Seiten, Login, Installieren und der Chat. Sie haben eigene Entwürfe.

| Teil | Änderung | Bild |
| --- | --- | --- |
| 1 | Verlauf unter den schwebenden Leisten | `verlauf.png` |
| 2 | Datumsblatt statt Kalender-Icon in der Beitragsliste | `beitraege.png` |
| 3 | „Als Nächstes“ bei Meine Anmeldungen | `als-naechstes.png` |
| 4 | Anmeldungen für Coaches ruhiger | `anmeldungen-coach.png` |
| 5 | Gleiche Linien und Abschnittstitel | `linien-ueberschriften.png` |
| 6 | Push-Hinweis als Zeile, auch am Desktop | `push-hinweis.png` |

## 1. Verlauf unter den Leisten

Zwischen und unter den schwebenden Leisten soll kein Text der Seite mehr hervorschauen. Über den Leisten bleibt alles voll sichtbar.

- In `AppFloating`, nur unter `lg`: eine Ebene über die volle Breite, hinter dem Inhalt der Leiste, ohne Tippfläche. Damit gilt sie für Navigation, Filterleiste, Anmelde-Leiste und Login-Leiste.
- Sie beginnt an der Oberkante der Leiste. Bis 24 px ist sie durchsichtig, ab 60 px deckend in `--ui-bg`. Nach unten reicht sie über den Bildschirmrand hinaus, auch wenn die Leiste eine Etage höher schwebt.
- `AppFloating` braucht dafür `isolate`, sonst liegt die Ebene hinter der Seite statt hinter der Leiste.
- Die Ebene fährt mit der Leiste mit. Eine eigene Animation gibt es nicht.

Im Prototyp als `before:` an der Wurzel von `AppFloating`:

```
isolate before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:-bottom-60 before:-z-1
before:bg-linear-to-b before:from-transparent before:from-[24px] before:to-(--ui-bg) before:to-[60px]
before:content-[''] lg:before:hidden
```

## 2. Datumsblatt in der Beitragsliste

In `ThreadListRow` steht bei Event-Threads ein kleines Datumsblatt statt des runden Kalender-Icons. Beiträge behalten den Avatar.

| Element | Wert |
| --- | --- |
| Blatt | 40 × 40 px, `rounded-md`, Inhalt mittig, Space Grotesk |
| Monat | „Jan“, 11/12 px, 600 |
| Tag | ohne führende Null, 19/20 px, 700 |

| Fall | Fläche | Schrift |
| --- | --- | --- |
| Heute, auch an jedem Tag eines laufenden mehrtägigen Events | `bg-primary` | `text-on-primary` |
| Kommend | `--ui-border` | Tag `text-default`, Monat `--surface-text-muted` |
| Vergangen oder abgesagt | `--ui-border` | beides `--surface-text-muted` |
| Ohne Datum | `--ui-border` | Icon `i-ph-calendar-blank`, 20 px |

- Kommende Blätter sind hier grau, nicht gelb wie auf der Event-Seite: In Listen steht wenig Farbe.
- Monat, Tag und Zustand liefert `eventDateBlock`.
- **Dritte Zeile:** Das Datum des Events entfällt, weil es im Blatt steht. Aus „Wettkampf am 17. Januar 2027 · 19:18“ wird „Wettkampf · 19:18“. Bisher las sich die Uhrzeit wie eine Startzeit. „Training ohne Termin“ bleibt.
- Das Blatt ist für Screenreader ausgeblendet. Das volle Datum samt Zeitraum steht dafür als `sr-only` in der dritten Zeile, also der bisherige Text aus `threadRowOrigin`.
- `ThreadListSkeleton` bleibt: Vor dem Laden ist nicht bekannt, welche Zeile ein Event ist.

## 3. „Als Nächstes“ bei Meine Anmeldungen

Über den Monaten steht die nächste eigene Anmeldung groß. Nur bei den kommenden, nicht unter „Vergangene Anmeldungen“.

### Welche Anmeldung

Die erste der sichtbaren Liste, die ein Datum hat, nicht abgesagt ist und deren Status nicht `canceled` ist. „Vielleicht“ zählt mit. Der Art-Filter wirkt auch hier: Mit „Wettkampf“ steht oben der nächste Wettkampf (Vorschlag).

- Sie fehlt dafür in ihrem Monat. Ein Monat, der dadurch leer ist, entfällt.
- Gibt es keine passende, entfällt der Block, und die Seite sieht aus wie bisher.
- Die Auswahl als reine Funktion nach `shared/utils/my-registrations.ts`, test-first.

### Aufbau

Titel „Als Nächstes“ als `h2`, gestaltet wie die Monate, aber nicht klebend. Darunter ein Link zum Event über die volle Breite, mit `border-accented` am unteren Rand. Die Linie steht auch, wenn nichts mehr folgt.

| Element | Wert |
| --- | --- |
| Innenabstand | 16 px seitlich samt sicherem Rand, 12 px oben, 20 px unten, danach 12 px bis zum ersten Monat |
| Datumsblatt | wie auf der Event-Seite: 60 px breit, Farben aus `eventDateBlock`, 14 px Abstand zum Text |
| Name | Space Grotesk 21/26 px, 700, bricht um |
| Zeit | 15/21 px, 4 px Abstand: `title` aus `eventDateBlock` in 600 und `text-default`, dahinter „ · “ und `subtitle` in `text-muted` |
| Ort | 15/21 px, `text-muted`, einzeilig abgeschnitten, über `shortEventLocation` |
| Angaben | 14/20 px, `text-muted`: dieselben wie in der Zeile (`myRegistrationDetails`), mit Farben und Haken |
| „Vielleicht“ | Icon rechts oben wie in der Zeile |

Beispiele: „18:30 Uhr · Heute“, „11:00 Uhr · Samstag, in 17 Tagen“, „25. März – 3. Apr. 2027“.

- Das Datumsblatt kommt jetzt an zwei Stellen in derselben Größe vor. Aus `EventTitleBlock` als eigene Komponente herausziehen, samt Fall ohne Datum. Das kleine Blatt aus Teil 2 als Größe derselben Komponente.
- `MyRegistration` hat keine Dauer, deshalb steht hier nur die Startzeit.
- Für Screenreader das volle Datum als `sr-only`, wie im Titelblock.
- Fokus und Druckfläche wie bei `EventRowBase`.
- `focusTarget` der Liste trifft jetzt „Als Nächstes“. Das `h2` braucht dafür wie die Monate `tabindex="-1"` und den Fokusrahmen.
- **Platzhalter:** Beim Laden steht oben ein Block in derselben Größe (Blatt 60 px, Name einzeilig, zwei Zeilen), darunter die bisherigen Zeilen.

## 4. Anmeldungen für Coaches

Betrifft das Sheet „Anmeldungen“ (`RegistrationListSheet`, `RegistrationListItem`). Die Reiter ändern sich für alle, der Rest nur für Coaches.

- **Übersicht oben:** Die drei Zähler „LADV ok“, „Diff“ und „Abmelden offen“ entfallen. Stattdessen steht dort ein Button „5 LADV-Todos offen“, bei einem „1 LADV-Todo offen“: Icon `i-ph-warning-circle-fill` (20 px, `--status-tentative`), Text 15 px in 600, Pfeil 16 px. Höhe 44 px. Er öffnet die vorhandene Ansicht nur mit Todos (`todosOnly`). Ohne offene Todos und in der Todo-Ansicht selbst entfällt er. Danach geht der Fokus auf „Alle Anmeldungen“.
- **Reiter:** Die Zahl steht ohne farbigen Kasten hinter dem Wort, Space Grotesk 500, `text-muted`.
- **Zeile:** Das Etikett neben dem Namen entfällt. Rechts vor dem Pfeil steht ein Icon, 20 px:

| Stand | Icon | Farbe | Vorgelesen (Vorschlag) |
| --- | --- | --- | --- |
| `ok` | `i-ph-check-circle-fill` | `--status-positive` | „In LADV erledigt“ |
| `diff` | `i-ph-warning-circle-fill` | `--status-tentative` | „LADV-Todo offen“ |
| `pending` | `i-ph-x-circle-fill` | `--status-negative` | „In LADV noch abzumelden“ |

- Die Texte ersetzen die Labels in `LADV_INDICATORS`. Der Tooltip bleibt am Icon. „Diff“ kommt in der Oberfläche nicht mehr vor.
- Icons mit `-fill` in den `.vue`-Dateien ausschreiben, sonst fehlen sie im Client-Bundle.
- Der eigene Avatar bleibt in der Statusfarbe.

## 5. Linien und Abschnittstitel

**Linien im Inhalt** sind überall `border-accented` bzw. `divide-accented`, wie in den Listen seit #395: zwischen Zeilen, um Blöcke von Zeilen, in Sheets und Formularen. Dazu gehören:

- `profil/index.vue`, `profil/benachrichtigungen.vue` (dort als `before:bg-(--ui-border)`), `PushDeviceRow`, `PushNotice`, `NotificationTopicSheet`, `NotificationTopicSkeleton`
- `AppChoiceRow`, `EventCreateSheet`, `EventAdminMenu`, `EventFilterSheet`, `EventDetails`, `EventForm`, `EventFormSkeleton`, `EventLadvPreview`
- `RegistrationListSheet`, `RegistrationCoachSheet`, `RegistrationMemberSheet`, `RegistrationDisciplinePicker`
- `ThreadAdminMenu`, `ThreadOverrideButton`

**Linien des Rahmens** bleiben `border-default`: Kopfleiste, Fußbereich von Sheets und Formularen, Chat-Eingabe, Desktop-Header. `--ui-border` selbst nicht ändern, daran hängen auch Avatare und Platzhalter.

**Ort auf der Event-Seite:** Die Linie zwischen Ort und Meldeschluss (`EventInfo`) endet 16 px vor dem Rand statt am Bildschirmrand.

**Abschnittstitel über Zeilen** sehen aus wie die Monate: Space Grotesk 14/20 px, 600, `text-muted`. Das betrifft „Verwaltung“ im Profil und die Gruppen in den Benachrichtigungen. Der Platzhalter dort zieht mit. Die großen Titel „Kommentare“ und „Details“ auf der Event-Seite bleiben.

## 6. Push-Hinweis

- Text in `PushNotice`: „Push-Nachrichten“, darunter „Absagen und Fristen“. Damit bleibt er bei 360 px zweizeilig.
- Die Zeile steht jetzt auch am Desktop über der Event-Liste, unter der Filterzeile (`lg:hidden` entfällt).
- `PushBanner` entfällt in allen Layouts, auch in `admin`. Danach die Komponente löschen.
- Wann die Zeile erscheint, regelt weiter `usePushNotice`. Am Desktop kommt der Hinweis damit wie am Handy erst, wenn die App den Zustand des Browsers schon kennt, also nicht beim allerersten Laden.
- Wer den Hinweis geschlossen hat, sieht ihn auch am Desktop nicht mehr. Der Schlüssel im Speicher bleibt gleich.

## Nachziehen in der Dokumentation

- `docs/agents/design.md`: Regel zu Linien im Inhalt und Linien des Rahmens; Abschnittstitel wie die Monate; Verlauf bei `AppFloating`; Regel zu Gelb um „heute“ in der Beitragsliste und „Als Nächstes“ ergänzen; Datumsblatt in der Tabelle der Bausteine.
- `FEATURES.md`: Beitragsliste, Meine Anmeldungen, Anmeldungen-Sheet, Push-Hinweis.

## Abnahme

1. Sieht aus wie die Bilder, dunkel und hell, bei 360 px und am Desktop.
2. Event-Liste langsam scrollen: Über der Filterleiste verblasst nichts, unter ihr bleibt kein lesbarer Text. Auch wenn die Navigation aus- und wieder einfährt. Tipps neben den Leisten treffen weiter die Liste.
3. Verlauf auch auf Profil, Event-Seite mit Anmelde-Leiste und als Gast.
4. Beitragsliste mit einem Event von heute, kommend, vergangen, abgesagt, mehrtägig und ohne Termin.
5. „Als Nächstes“: heute, mehrtägig und laufend, „Vielleicht“, Wettkampf mit LADV-Stand, erstes Event abgesagt, nur eine Anmeldung, keine. Art-Filter an und aus. Mit Zurück aus dem Event springt nichts.
6. Coach-Sheet mit und ohne offene Todos, mit abgemeldeter Person, die in LADV noch steht. Als Mitglied keine LADV-Icons.
7. Kein `divide-default` mehr in `app/components` und `app/pages`, außer in Admin- und Superuser-Seiten.
8. Push-Hinweis am Desktop: kein gelbes Band mehr, die Zeile lässt sich aktivieren und schließen.
