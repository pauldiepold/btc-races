# Spec: Mein Bereich

Stand: 22. Dezember 2026

„Meine Anmeldungen“, „Profil“ und „Benachrichtigungen“ mit Push-Dialog, im Stil von Event-Detailseite, Event-Liste und Beiträgen. Die Spec gilt für Handys ab 360 px Breite und für den Desktop, jeweils dunkel und hell. Bilder liegen in `screens/`, dasselbe mit exakten Maßen und Farben als HTML in `mein-bereich.html`. Die Bilder zeigen Beispieldaten. Bei Widersprüchen gilt diese Spec.

## 1. Entscheidungen

| Entscheidung | Begründung | Preis |
| --- | --- | --- |
| Anmeldungen zeigen nur Kommendes, das nächste Event zuerst | Heute steht das am weitesten entfernte Event oben, Vergangenes folgt direkt darunter | – |
| Vergangene Anmeldungen auf eigener Seite | Gleiches Muster wie in der Event-Liste | Ein Tipp mehr |
| Zeile wie die ruhige Zeile der Event-Liste: keine Icons der Art, keine farbigen Kästen | Beide Listen sehen gleich aus und bleiben ruhig | – |
| Zusagen haben kein Status-Icon, nur Abweichungen | Wer hier steht, ist angemeldet | Anders als in der Event-Liste |
| „Nicht dabei“ fehlt in der Liste | Absagen sind keine Anmeldungen; ändern kann man sie über die Event-Liste | – |
| Zeile zeigt eigene Disziplinen und den LADV-Stand | Das will man vor einem Wettkampf wissen | Server muss mehr Felder liefern |
| Benachrichtigungen: eine Zeile je Thema, Schalter im Sheet | Heute stehen bis zu 22 Schalter und 11 Erklärungen auf einer Seite | Ein Tipp mehr je Änderung |
| „Push auf diesem Gerät“ ist ein eigener Schalter ganz oben | Heute kann man Push nur ein-, aber nicht ausschalten | – |
| Push je Thema lässt sich immer einstellen | Die Themen gelten für das Konto, nicht für das Gerät. Heute kann man sie am Laptop nicht ändern, wenn Push nur am Handy an ist | – |
| Ausloggen fragt nach und beendet Push auf dem Gerät | Heute kommen nach dem Ausloggen weiter Nachrichten an | Ein Tipp mehr |
| „Darstellung“ bekommt „System“ | Die Wahl fehlt heute. Voreinstellung bleibt „Dunkel“ | – |

## 2. Meine Anmeldungen (`/anmeldungen`)

### Aufbau

1. **Kopfleiste**, klebt oben: großer Titel „Meine Anmeldungen“, rechts „Vergangene Anmeldungen“ (Uhr-Icon wie in der Event-Liste).
2. **Liste** nach Monaten, das nächste Event zuerst. Ein Event von heute zählt noch als kommend. „Termin offen“ steht als letzter Abschnitt. Monate kleben wie in der Event-Liste.

Darüber schweben der Art-Filter und die Navigation. Es gibt keinen Footer und keine Suche.

### Was in der Liste steht

| Anmeldung | Kommend | Vergangen |
| --- | --- | --- |
| Angemeldet, Dabei | ja | ja |
| Vielleicht | ja | nein |
| Abgemeldet (nur LADV-Wettkämpfe) | ja | nein |
| Nicht dabei | nein | nein |
| Event abgesagt | ja, außer bei „Nicht dabei“ und „Abgemeldet“ | nein |

### Zeile

Die ganze Zeile ist ein Link zur Event-Seite.

| Platz | Inhalt | Regel |
| --- | --- | --- |
| Datumsspalte | Wochentag, Tag | Wie in der Event-Liste, „Heute“ in der Akzentfarbe |
| Zeile 1 | Name, rechts der Status als Icon | Der Name bricht um und wird nie abgeschnitten. Icon nur bei Abweichungen, sonst nutzt der Name die ganze Breite |
| Zeile 2 | Startzeit, Ort | Einzeilig. Entfällt, wenn beides fehlt |
| Zeile 3 | Angaben unten, getrennt mit „ · “ | Bricht zwischen Angaben um. Entfällt, wenn nichts zutrifft |

**Reihenfolge in Zeile 3**

1. „Abgesagt“
2. Eigene Disziplinen, ohne Altersklasse. Hat ein Wettkampf keine, steht hier „Wettkampf“, außer bei „Abmeldung noch nicht in LADV“
3. LADV-Stand, nur bei LADV-Wettkämpfen
4. Meldeschluss, nur bei „Vielleicht“ und Wettkämpfen, Regeln und Texte wie in der Event-Liste

Priorität, Strecke, Meisterschaft, Zahl der Zusagen und LADV-Todos stehen hier nicht.

**LADV-Stand**

| Fall | Text |
| --- | --- |
| Wunschstand und LADV-Stand gleich | „In LADV gemeldet“ mit Haken |
| Nichts gemeldet | „Noch nicht in LADV gemeldet“ |
| Gemeldet, aber anders als gewünscht | „Änderung noch nicht in LADV“ |
| Abgemeldet, aber noch gemeldet | „Abmeldung noch nicht in LADV“, ohne Disziplinen |

Bei abgesagten Events und bei Vergangenem entfällt der LADV-Stand, die Disziplinen bleiben.

**Status**

| Fall | Anzeige |
| --- | --- |
| Angemeldet, Dabei | kein Icon |
| Vielleicht | graues Fragezeichen, `i-ph-question-fill` |
| Abgemeldet | graues Kreuz, `i-ph-x-circle-fill` |
| Event abgesagt | kein Icon. „Abgesagt“ in Rot in Zeile 3, der Name durchgestrichen und grau, die Startzeit grau |

Das Icon hat `role="img"` und den Status als `aria-label`, am Desktop zusätzlich als `title`.

### Art-Filter

- Wettkampf, Training, Social: Bedienung und Verhalten beim Scrollen wie in der Event-Liste, aber ohne Regler-Icon.
- Er erscheint nur, wenn die Liste ungefiltert mindestens zwei Arten enthält, und erst mit den Daten.
- Die Auswahl steht in der Adresse, im selben Format wie auf der Startseite. Steht eine Art in der Adresse, ist der Filter immer da.
- Zurück vom Event führt an dieselbe Stelle, mit demselben Filter.

### Vergangene Anmeldungen (`/anmeldungen/vergangen`)

Kopfleiste mit Zurück und „Vergangene Anmeldungen“. Gleiche Zeilen und Filterleiste, neueste zuerst, eigener Filter. In der Navigation bleibt „Meine Anmeldungen“ aktiv.

## 3. Profil (`/profil`)

### Aufbau

1. **Kopfleiste:** großer Titel „Profil“, keine Icons.
2. **Person:** Avatar, Name, E-Mail, darunter Sparten. Admins und Superuser haben den gelben Ring und vor den Sparten „Admin“ oder „Superuser“ in der Akzentschrift. Mitglieder haben keinen Ring.
3. **Zeilen** in drei Gruppen:

| Gruppe | Zeile | Zweite Zeile | Wann |
| --- | --- | --- | --- |
| ohne Titel | Benachrichtigungen | „Push auf diesem Gerät ist an“ oder „… aus“. Bis das feststeht „Push und E-Mail“ | immer |
| | Darstellung, mit Auswahl System, Hell, Dunkel | – | immer |
| | App installieren | – | nicht in der installierten App |
| Verwaltung | Admin | „LADV-Todos, Avatare, API-Sync“ | Admins und Superuser |
| | Superuser | „Mitglieder und Benachrichtigungen“ | Superuser |
| ohne Titel | Fragen oder Probleme? | „Schreib uns in Campai“ | immer, öffnet einen neuen Tab |
| | Ausloggen | – | immer |

4. **Fuß**, nur mobil: Website, Instagram, GitHub als Icons und die Copyright-Zeile. Das steht heute im Footer, den es mobil nicht mehr gibt.

Der Campai-Link kommt von der Startseite (`app/pages/index.vue`).

### Ausloggen

Rückfrage „Ausloggen?“ mit „Ausloggen“ (rot) und „Eingeloggt bleiben“:

- Push ist hier an: „Danach bekommst du auf diesem Gerät keine Push-Nachrichten mehr. Zum Einloggen brauchst du wieder einen Link per E-Mail.“
- Push ist hier aus: nur der zweite Satz.

Beim Ausloggen wird zuerst Push auf diesem Gerät abgemeldet, dann die Sitzung beendet. Scheitert das Abmelden von Push, wird trotzdem ausgeloggt. Entwürfe von Beiträgen werden gelöscht (Spec Beiträge).

## 4. Benachrichtigungen (`/profil/benachrichtigungen`)

### Aufbau

1. **Kopfleiste:** Zurück und „Benachrichtigungen“. Die Navigation bleibt sichtbar.
2. **Push auf diesem Gerät:** eine Zeile mit Schalter, siehe Abschnitt 5.
3. **Themen** in Gruppen: links das Thema, rechts die aktiven Kanäle als „Push, E-Mail“, „Push“, „E-Mail“ oder „Aus“.
4. „E-Mails gehen an alex@example.org.“, mit der eigenen Adresse.

### Themen

| Gruppe | Thema | Text im Sheet | Typen | Pflicht |
| --- | --- | --- | --- | --- |
| Aus dem Verein | Ankündigungen | Wichtiges vom Vorstand. Ankündigungen gehen immer an alle Mitglieder. | `thread_announcement` | Push, E-Mail |
| | Neue Events | Wenn jemand ein Training, einen Wettkampf oder ein Social-Event anlegt. | `new_event` | – |
| | Kommentare | Neue Kommentare in Beiträgen und Events, an denen du beteiligt bist. Für einzelne stellst du das dort über die Glocke ein. | `thread_new_comment` | – |
| Zu deinen Anmeldungen | Terminänderungen | Wenn sich Datum, Uhrzeit oder Ort eines Events ändern, für das du angemeldet bist. | `event_changed` | – |
| | Absagen | Wenn ein Event abgesagt wird, für das du angemeldet bist, oder doch stattfindet. | `event_canceled`, `event_uncanceled` | E-Mail |
| | Erinnerungen | 5 Tage vor Meldeschluss und 2 Tage vor dem Event. | `reminder_deadline_athlete`, `reminder_event` | – |
| | Anmeldebestätigung | Wenn du dich für einen LADV-Wettkampf angemeldet hast. | `registration_confirmation` | – |
| | Anmeldung durch Admins | Wenn ein Admin dich für einen Wettkampf anmeldet oder deine Anmeldung ändert. | `admin_registered_member`, `admin_changed_member_registration` | E-Mail |
| | LADV-Meldung | Wenn der Coach dich in LADV gemeldet oder wieder abgemeldet hat. | `ladv_registered`, `ladv_canceled` | E-Mail |
| Für Admins | Ablaufende Meldefristen | 3 Tage vor Ablauf der Meldefrist, für alle aktiven Events. | `reminder_deadline_admin` | – |
| | Späte Anmeldungen | Wenn sich jemand kurz vor Meldeschluss für einen LADV-Wettkampf anmeldet. | `admin_late_registration` | – |
| | Änderungen nach LADV-Meldung | Wenn ein Mitglied seine Disziplinen ändert oder sich abmeldet, nachdem der Coach in LADV gemeldet hat. | `athlete_changed_after_ladv`, `athlete_canceled_after_ladv` | E-Mail |

„Späte Anmeldungen“ fehlt heute auf der Seite. Admins bekommen diese Nachrichten, können sie aber nicht abschalten.

### Sheet je Thema

- Titel ist das Thema, darunter der Text und je eine Zeile für Push und E-Mail.
- Die ganze Zeile ist antippbar. Änderungen gelten sofort, es gibt keinen Speichern-Button.
- Ein Pflicht-Kanal zeigt statt des Schalters ein Schloss und „Immer an“.
- Ist Push auf diesem Gerät nicht aktiv, steht unter „Push“ der Hinweis „Auf diesem Gerät ist Push aus“. Der Schalter bleibt bedienbar.
- Scheitert das Speichern, springt der Schalter zurück. Im Sheet steht „Das wurde nicht gespeichert. Versuche es noch einmal.“ Ist das Sheet schon zu, erscheint derselbe Text als Toast.

## 5. Push

### Zeile „Push auf diesem Gerät“

Der erste zutreffende Fall gilt.

| Fall | Zweite Zeile | Rechts |
| --- | --- | --- |
| Status noch unbekannt | Platzhalter | Platzhalter |
| iPhone oder iPad, App nicht installiert | „Geht auf dem iPhone nur in der installierten App“ | „So geht’s“ |
| Browser kann kein Push | „Dieser Browser unterstützt kein Push“ | – |
| Vom Nutzer blockiert | „In den Einstellungen des Geräts blockiert“ | „So geht’s“ |
| Wird gerade ein- oder ausgeschaltet oder abgeglichen | „Einen Moment …“ | Schalter, gesperrt |
| Am Gerät an, Server kennt es nicht | „Verbindung zum Server fehlt“, Warnfarbe | „Verbinden“ |
| An | „An“ | Schalter an |
| Aus | „Aus“ | Schalter aus |

- Einschalten öffnet hier direkt die Frage des Browsers, ohne Dialog davor. Lehnt man ab, wechselt die Zeile zu „blockiert“. Schließt man die Frage nur, bleibt der Schalter aus.
- Ausschalten meldet nur dieses Gerät ab. Die Themen bleiben, wie sie sind.
- „Verbinden“ versucht den Abgleich noch einmal. Scheitert er, bleibt die Zeile stehen, dazu ein Toast.
- Kommt man aus den Einstellungen zurück in die App, wird der Status neu gelesen.

### Dialog „Push aktivieren“

Er öffnet sich über „Aktivieren“ im Hinweis auf der Startseite und im Banner am Desktop. Er erklärt, was kommt, bevor der Browser fragt. Je nach Gerät zeigt er:

| Fall | Titel | Inhalt | Button |
| --- | --- | --- | --- |
| Bereit | Push aktivieren | Vier Zeilen: Ankündigungen und neue Events, Kommentare, Absagen und Terminänderungen, Meldefristen und LADV-Meldungen. Darunter, wo man das einstellt | „Push aktivieren“ |
| iPhone, nicht installiert | Erst die App installieren | „Apple erlaubt Push nur für Apps auf dem Home-Bildschirm. Installiere die App, öffne sie von dort und schalte Push hier ein.“ | „Anleitung öffnen“ |
| Blockiert | Push erlauben | Schritte für das eigene Gerät, siehe unten | – |

„So geht’s“ auf der Seite Benachrichtigungen öffnet denselben Dialog im passenden Fall. Beim Aktivieren dreht sich im Button das Ladezeichen. Scheitert es, bleibt der Dialog offen und zeigt „Push konnte nicht aktiviert werden. Versuche es noch einmal.“ Nach Erfolg schließt er sich, dazu der Toast „Push ist aktiviert“. Wird die Frage des Browsers abgelehnt, wechselt er zu „Push erlauben“.

**Schritte bei „Push erlauben“**

| Gerät | Schritte |
| --- | --- |
| iPhone, installierte App | Öffne die Einstellungen deines iPhones. · Tippe auf „Mitteilungen“ und dann auf „Berlin Track Club“. · Schalte „Mitteilungen erlauben“ ein. · Komm hierher zurück und schalte Push ein. |
| Android, installierte App | Halte das App-Icon gedrückt und öffne die App-Info. · Tippe auf „Benachrichtigungen“ und erlaube sie. · Komm hierher zurück und schalte Push ein. |
| Browser | Öffne links in der Adressleiste die Website-Einstellungen. · Erlaube „Benachrichtigungen“. · Lade die Seite neu und schalte Push ein. |

Die Wege in den Einstellungen sind nicht an Geräten geprüft, bitte vor dem Release einmal nachgehen.

## 6. Zustände

| Zustand | Was man sieht |
| --- | --- |
| Anmeldungen laden | Kopfleiste sofort, darunter Platzhalter in Zeilengröße, noch kein Filter |
| Anmeldungen nicht geladen | „Anmeldungen konnten nicht geladen werden“, „Prüfe deine Verbindung und versuche es noch einmal.“, „Erneut versuchen“ |
| Neuladen fehlgeschlagen | Die alte Liste bleibt stehen, dazu ein Toast |
| Keine kommenden | „Keine kommenden Anmeldungen“ und „Events ansehen“ |
| Filter ohne Treffer | „Kein Wettkampf in deinen Anmeldungen“ und „Wettkämpfe ansehen“, entsprechend „Kein Training …“ und „Trainings ansehen“, „Kein Social-Event …“ und „Social-Events ansehen“. Der Button führt zur Startseite mit dieser Art |
| Keine vergangenen | „Noch keine vergangenen Anmeldungen“, ohne Button. Mit Filter wie oben, ebenfalls ohne Button |
| Benachrichtigungen laden | Platzhalter für die Push-Zeile und die Themen |
| Benachrichtigungen nicht geladen | Die Push-Zeile bleibt bedienbar, darunter „Einstellungen konnten nicht geladen werden“ und „Erneut versuchen“ |

Das Profil braucht keine Ladeanzeige, die Daten stehen in der Sitzung. Gäste landen auf allen Seiten beim Login, wie heute.

## 7. Maße und Farben

Nicht Genanntes wie in Event-Liste und Beiträgen. Für die Zeile gilt die Änderung „Ruhigere Zeile in der Event-Liste“ (`liste-ruhiger/spec.md`). Farben kommen aus den vorhandenen Tokens, Akzentschrift aus der Spec der Event-Liste.

| Element | Wert |
| --- | --- |
| Zeile der Anmeldungen | Innenabstand 13 px oben und unten; Trennlinie beginnt beim Text und endet 16 px vor dem Rand, nach der letzten Zeile eines Monats entfällt sie |
| Datumsspalte, Name | Wie in der Event-Liste |
| Zeilen 2 und 3 | 14 px, Zeilenhöhe 20 px, `text-muted`, je 2 px Abstand davor. Startzeit halbfett in `text-default` |
| Status-Icon | 20 px, `text-muted`, mittig zur ersten Zeile des Namens, 8 px Abstand |
| Knapper Meldeschluss | `--status-tentative`, halbfett, ohne Icon; sonst `text-muted` |
| „Abgesagt“ | `--status-negative`, halbfett |
| Monat | Space Grotesk 600, 16 px; 14 px Abstand oben, 2 px unten, Höhe 38 px; ohne Linie |
| Avatar im Profil | 72 px, bei Admins Ring 2 px in `#ffb700` |
| Name im Profil | Space Grotesk 600, 22 px; E-Mail 15 px, Sparten 14 px |
| Zeilen im Profil | `AppListRow`: 56 px, mit zweiter Zeile 64 px; Icon 22 px; 26 px zwischen Gruppen |
| Auswahl Darstellung | Buttons 38 px hoch, 44 px mit Rand, Schrift 14 px |
| Push-Zeile | mindestens 76 px hoch, Linie über die volle Breite |
| Zeile je Thema | mindestens 52 px, Thema 16 px halbfett, Kanäle 15 px grau. Lange Themen brechen um, die Kanäle nicht |
| Gruppentitel | Space Grotesk 600, 16 px, 24 px Abstand davor |
| Schalter | 48 × 28 px, an in `#ffb700`. Der Knopf ist im dunklen Modus schwarz, sonst weiß |
| Schalterzeile im Sheet | 60 px |

## 8. Desktop

Ab `lg` dieselben Inhalte in der zentrierten Spalte unter dem bestehenden Header.

| Teil | Desktop |
| --- | --- |
| Meine Anmeldungen | Titel 30 px, rechts „Vergangene“ mit Text. Art-Filter als Zeile unter dem Titel statt schwebend, klebt unter dem Header |
| Vergangene Anmeldungen | Zurück-Button „Meine Anmeldungen“ über dem Titel |
| Profil | Wie am Handy, ohne Fuß; der Footer bleibt |
| Benachrichtigungen | Zurück-Button „Profil“ über dem Titel. Sheets erscheinen als Dialog |
| Zeilen | Graue Fläche beim Überfahren |
| Benutzermenü | Bleibt. „Light“ und „Dark“ werden zu „System“, „Hell“ und „Dunkel“. „Ausloggen“ öffnet dieselbe Rückfrage |

## 9. Umsetzung

Stand des Codes: `develop`, Commit 9c79fc1. Es ist keine Änderung am Datenbankschema nötig. Nach der Event-Liste und ihrer Änderung „Ruhigere Zeile“ umsetzen: Kopf ohne Zurück, Zeile, Filterleiste und Akzentschrift entstehen dort.

### Bausteine

| Teil | Baustein |
| --- | --- |
| Rahmen | Layout `subpage` auf allen vier Seiten |
| Zeile der Anmeldungen | neu `registration/MyRegistrationRow.vue`. Datumsspalte und Status-Icon mit `event/EventListRow.vue` teilen, nicht kopieren |
| Liste mit Monaten | Gruppierung und Abschnitte der Event-Liste |
| Art-Filter | Filterleiste der Event-Liste ohne Regler-Icon |
| Zeilen im Profil | `AppListRow`. Es fehlen ein Slot am Ende (Auswahl, Schalter, Kanäle) und das Icon für externe Links |
| Schalterzeile | neu `app/AppSwitchRow.vue` mit `USwitch`, ein `label` um die ganze Zeile. Ersetzt `PreferenceToggle.vue` |
| Themen-Sheet | neu, `AppSheet`; ein Sheet für alle Themen |
| Push-Zeile | neu; nutzt `usePushNotifications` |
| Push-Dialog | `PushModal.vue` auf `AppSheet` umbauen |
| Rückfrage | `AppConfirm`, gemeinsam für Profil und Benutzermenü. Das Ausloggen steht heute doppelt im Code, in ein Composable ziehen |

### Logik als reine Funktionen in `shared/utils/`, test-first

- Auswahl der Anmeldungen für „kommend“ und „vergangen“ nach der Tabelle in Abschnitt 2
- LADV-Stand für Mitglieder, aufbauend auf `diffLadvRegistration`
- Themen mit ihren Typen und Texten, und die Kanäle als Text. Ein Test prüft, dass jeder Typ aus der Registry genau einem Thema zugeordnet ist; dann kann kein Typ mehr fehlen
- Zustand der Push-Zeile aus den Werten von `usePushNotifications`

### Daten

- `/api/me/registrations` liefert zusätzlich `startTime` und `location` des Events. Kommend und Vergangen teilt der Browser auf, beide Seiten nutzen dieselben Daten.
- Beim Vorwärtsgehen `lazy` laden, beim Zurückgehen auf die Daten warten, wie in der Event-Liste.
- Themen mit mehreren Typen gelten als an, wenn alle an sind, wie heute. Ein Tipp setzt alle.

### Stolperfallen

- **iPhone zuerst prüfen:** Safari ohne installierte App meldet Push als nicht unterstützt. `needsInstallFirst` muss deshalb vor `isSupported` geprüft werden.
- **Nicht unterstützt:** Heute bietet die Seite in solchen Browsern „Aktivieren“ an, und es passiert nichts, weil `subscribe()` still abbricht.
- **Falscher Zustand beim Laden:** Vor `init()` sieht Push wie „aus“ aus. `usePushNotifications` braucht ein „bereit“, bis dahin gibt es Platzhalter.
- **Erst Push, dann Sitzung:** `DELETE /api/push/subscribe` braucht die Sitzung. `unsubscribe()` darf beim Ausloggen keinen Toast zeigen. Das Abmelden wartet auf den Service Worker; mit einer kurzen Frist absichern, damit das Ausloggen nie hängt.
- **`unsubscribe()` bei Netzfehler:** Es meldet erst den Browser ab, dann den Server. Scheitert der zweite Schritt, danach den Status neu lesen, sonst zeigt der Schalter noch „An“.
- **`subscribe()` bei Netzfehler:** Der Browser ist dann schon angemeldet, `isSubscribed` bleibt aber `false`. Auch hier den Status neu lesen, damit „Verbindung zum Server fehlt“ erscheint. Dieser Fall gilt nur mit `isSubscribed`; `failed` allein heißt auch, dass die Frage des Browsers geschlossen wurde.
- **iPad:** Es meldet sich in Safari meist als Mac, `isIos` erkennt es dann nicht. Zusätzlich `navigator.maxTouchPoints > 1` prüfen.
- **`serverSyncStatus` nach `init()`:** Ohne `reconcile` bleibt er auf `idle`. Für „Push auf diesem Gerät ist an“ im Profil genügt `isSubscribed` und `isGranted`.
- **Zurück:** `labelForPrevious` in `back-link.ts` kennt `/anmeldungen/vergangen` nicht. Ohne Ergänzung führt Zurück vom Event auf die Startseite.
- **Startwert der Event-Seite:** Wie bei den vergangenen Events kann `useEventListPreview` diese Liste nur nutzen, wenn sie alle Felder von `EventBasics` liefert. Sonst weglassen.
- **Texte des Servers:** Die Texte der Registry erscheinen danach nicht mehr auf der Seite. Entweder dort anpassen oder aus der Antwort entfernen, nicht beides pflegen.
- **Link „Benachrichtigungen“ in E-Mails** führt weiter auf `/profil/benachrichtigungen`.

### Abnahme

1. Das nächste Event steht oben. Event öffnen, Zurück: gleiche Stelle, gleicher Filter.
2. Ein Training mit „Nicht dabei“ fehlt, eins mit „Vielleicht“ hat rechts das graue Fragezeichen, eine Zusage kein Icon. Der Screenreader liest den Status vor.
3. Die Zeile sieht neben der Event-Liste gleich aus, auch bei einem abgesagten Event.
4. LADV-Wettkampf in allen vier LADV-Ständen prüfen.
5. Push am Handy an, am Laptop aus: Am Laptop lässt sich Push für „Neue Events“ abschalten.
6. Push auf dem Gerät ausschalten, Test-Push senden: Es kommt nichts an. Wieder einschalten: Es kommt an.
7. Mit aktivem Push ausloggen, Test-Push senden: Es kommt nichts an.
8. Ohne Netz ein Thema ändern: Der Schalter springt zurück, die Meldung steht im Sheet.
9. Als Admin „Späte Anmeldungen“ abschalten.
10. iPhone in Safari, iPhone in der installierten App, Android und Desktop, jeweils mit erlaubtem, blockiertem und noch nicht gefragtem Push.
11. Als Mitglied, Admin und Superuser, bei 360 px und am Desktop, hell und dunkel.

## Nicht Teil dieser Spec

- Liste aller Geräte mit Push
- Name, E-Mail oder Bild in der App ändern; sie kommen aus Campai
- Seite „App installieren“, Admin- und Superuser-Seiten

## Bilder

| Datei | Zeigt |
|---|---|
| `screens/anmeldungen.png` | Anmeldungen: Meine Anmeldungen |
| `screens/anmeldungen-wettkampf.png` | Anmeldungen: Wettkampf gefiltert |
| `screens/anmeldungen-vergangen.png` | Anmeldungen: Vergangene Anmeldungen |
| `screens/anmeldungen-sonderfaelle.png` | Anmeldungen: Sonderfälle in den Zeilen |
| `screens/anmeldungen-laden.png` | Anmeldungen: Laden |
| `screens/anmeldungen-fehler.png` | Anmeldungen: Laden fehlgeschlagen |
| `screens/anmeldungen-leer.png` | Anmeldungen: Keine kommenden Anmeldungen |
| `screens/anmeldungen-filter-leer.png` | Anmeldungen: Filter ohne Treffer |
| `screens/anmeldungen-360.png` | Anmeldungen: Bei 360 px |
| `screens/profil.png` | Profil: Profil |
| `screens/profil-admin.png` | Profil: Profil, Admin |
| `screens/ausloggen.png` | Profil: Rückfrage beim Ausloggen |
| `screens/profil-360.png` | Profil: Bei 360 px |
| `screens/benachrichtigungen.png` | Benachrichtigungen: Benachrichtigungen |
| `screens/benachrichtigungen-admin.png` | Benachrichtigungen: Admin, ganze Seite |
| `screens/sheet-neue-events.png` | Benachrichtigungen: Thema: Neue Events |
| `screens/sheet-kommentare.png` | Benachrichtigungen: Thema: Kommentare, Push hier aus |
| `screens/sheet-ladv.png` | Benachrichtigungen: Thema: E-Mail ist Pflicht |
| `screens/sheet-ankuendigungen.png` | Benachrichtigungen: Thema: beides Pflicht |
| `screens/sheet-fehler.png` | Benachrichtigungen: Speichern fehlgeschlagen |
| `screens/benachrichtigungen-laden.png` | Benachrichtigungen: Laden |
| `screens/benachrichtigungen-fehler.png` | Benachrichtigungen: Laden fehlgeschlagen |
| `screens/benachrichtigungen-360.png` | Benachrichtigungen: Admin bei 360 px |
| `screens/push-aktivieren.png` | Push: Dialog von der Startseite |
| `screens/push-aus.png` | Push: Push aus |
| `screens/push-blockiert-zeile.png` | Push: Push blockiert |
| `screens/push-blockiert.png` | Push: Push blockiert: So geht’s |
| `screens/push-iphone-zeile.png` | Push: iPhone ohne installierte App |
| `screens/push-iphone.png` | Push: iPhone: So geht’s |
| `screens/push-verbindung.png` | Push: Verbindung zum Server fehlt |
| `screens/push-kein.png` | Push: Browser ohne Push |
| `screens/hell-anmeldungen.png` | Hell: Meine Anmeldungen |
| `screens/hell-sonderfaelle.png` | Hell: Sonderfälle in den Zeilen |
| `screens/hell-profil.png` | Hell: Profil, Admin |
| `screens/hell-ausloggen.png` | Hell: Rückfrage beim Ausloggen |
| `screens/hell-benachrichtigungen.png` | Hell: Benachrichtigungen |
| `screens/hell-sheet.png` | Hell: Thema: E-Mail ist Pflicht |
| `screens/hell-verbindung.png` | Hell: Verbindung zum Server fehlt |
| `screens/desktop-anmeldungen.png` | Desktop: Meine Anmeldungen |
| `screens/desktop-profil.png` | Desktop: Profil |
| `screens/desktop-benachrichtigungen.png` | Desktop: Benachrichtigungen |
| `screens/desktop-dialog.png` | Desktop: Thema als Dialog |
| `screens/desktop-hell.png` | Desktop: Heller Modus |
