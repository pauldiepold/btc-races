# Letzte Seiten: Verwaltung, Login, Fehler, Installieren

Stand: 23. Dezember 2026, geprüft am Code von `develop` (c270317). Design von Paul freigegeben. Mit „(Vorschlag)“ markierte Punkte hat Paul nicht einzeln bestätigt.

Bilder: `screens/`, alle Namen und Zahlen darin sind erfunden. `prototyp.patch` ist der Code hinter den Bildern, zum Nachlesen von Maßen und Klassen. Nicht übernehmen: Er enthält feste Beispielwerte und Buttons ohne Funktion, Tests fehlen. Bei Widersprüchen gilt diese Spec.

Es gelten `docs/agents/design.md` und die vorhandenen Bausteine. Neu ist nur `AppHeroPage`.

## Übersicht

| Heute | Neu |
| --- | --- |
| Bereich „Admin“ mit 3 Reitern, Bereich „Superuser“ mit 3 Reitern | 4 Unterseiten, direkt aus dem Profil erreichbar |
| `/admin/ladv-todos` (Tabelle) | `/admin/ladv-todos`, nach Event gruppiert |
| `/superuser/members` (Tabelle, Modal) | `/admin/mitglieder`, Liste und Sheet |
| `/superuser/notifications` (Kacheln, Tabelle) | `/admin/versand`, Liste und Sheet |
| `/admin/sync`, `/admin/avatare`, `/superuser` | `/admin/system` |
| Login, Link gesendet, Anmeldung bestätigt (Karten) | dieselben Adressen, `AppHeroPage` |
| Nackte 401- und 403-Seite beim Login-Link, englische 404-Seite von Nuxt | eigene Fehlerseiten |
| `/installieren` im alten Rahmen | `/installieren` als Unterseite |

**Entfällt:** Layout `admin`, Komponente `AdminAvatarProcessor` als Seite, Go-Live-Seed samt Endpunkt und `seed-golive`, das Verarbeiten einzelner Avatare.

## 1. Einstieg

Bilder: `profil-superuser`, `profil-admin`, `desktop-menue`

Im Profil stehen unter „Verwaltung“ statt „Admin“ und „Superuser“ diese Zeilen (`AppListRow`):

| Zeile | Icon | Zweite Zeile | Sichtbar für |
| --- | --- | --- | --- |
| LADV-Todos | `i-ph-list-checks` | „9 offen, Meldeschluss morgen“ (die nächste Frist), sonst „Nichts offen“ | Admin, Superuser |
| Mitglieder | `i-ph-users` | „Rollen, Logins und Push“ | Superuser |
| Versand | `i-ph-paper-plane-tilt` | „4 E-Mails fehlgeschlagen“ in `--status-negative`, sonst „Push und E-Mails an Mitglieder“ | Superuser |
| System | `i-ph-gear` | „Campai, LADV und Profilbilder abgleichen“ | Admin, Superuser |

- Die Zahlen lädt das Profil nach, ohne dass etwas springt. Bis dahin und bei einem Fehler steht ein fester Text ohne Zahl da.
- Bei „Versand“ zählen nur Fehler der letzten 7 Tage (Vorschlag). Fehlgeschlagene Jobs werden nie aufgeräumt, die Zeile bliebe sonst für immer rot.
- `UserMenu` am Desktop: dieselben Einträge als eigene Gruppe unter „Profil“ und „Benachrichtigungen“, bei LADV-Todos mit Anzahl.
- Alle vier Seiten: Layout `subpage`, `AppTopBar` mit `large-title`, Zurück über `useBackLink` mit Ziel „Profil“.

**Adressen und Rechte**
- `/admin` leitet weiter auf `/admin/ladv-todos`. Alte Adressen leiten weiter: `/admin/sync`, `/admin/avatare` und `/superuser` auf `/admin/system`, `/superuser/members` auf `/admin/mitglieder`, `/superuser/notifications` auf `/admin/versand`.
- Heute schützt `auth.global.ts` alles unter `/admin` nur für Admins. `/admin/mitglieder` und `/admin/versand` brauchen dort zusätzlich die Rolle Superuser. Die API prüft das schon selbst.

## 2. LADV-Todos

Bilder: `ladv-todos`, `360-ladv-todos`, `hell-ladv-todos`, `desktop-ladv-todos`

- Ein Abschnitt je Event, in der Reihenfolge der API: nächster Meldeschluss zuerst, ohne Meldeschluss zuletzt. Dazwischen `border-accented`.
- **Kopf des Abschnitts:** links Wochentag, Tag und Monat wie in der Event-Liste, daneben der Eventname als Link zum Event und „Meldeschluss morgen“. Bis 3 Tage vorher `text-warning`, abgelaufen `text-error`, sonst grau (`deadlineUrgency`). Ohne Meldeschluss entfällt die Zeile.
- Rechts der Button „LADV“ zur Meldung (`ladvMeldungLinks().entry`, neuer Tab), nur mit `ladvId`.
- **Zeile je Person:** Avatar 40 px, voller Name, darunter je Art eine Zeile: „Abmelden“ in `--status-negative`, „Anmelden“, „AK ändern“ (mit „alt → neu“), dahinter Disziplin und Altersklasse. Gruppierung und Texte als reine Funktion mit Tests.
- Tipp öffnet wie heute `RegistrationCoachSheet`. Nach dem Speichern verschwindet das Todo, mit dem letzten der ganze Abschnitt. Der Fokus geht dann auf die nächste Zeile, sonst auf den Titel.
- „Aktualisieren“ entfällt. Die Liste nutzt `useCachedList` mit `reloadOnForeground`.
- Leer: `AppEmptyState` mit `accent`, „Alles gemeldet“, „In LADV ist nichts zu tun.“

## 3. Mitglieder

Bilder: `mitglieder`, `mitglied-sheet`, `mitglieder-sortieren`, `360-mitglieder`, `hell-mitglieder`, `desktop-mitglieder`

**Zeile**
- Avatar 40 px, bei Admins und Superusern mit gelbem Ring. Name 17/23 px.
- Zweite Zeile, einzeilig, in dieser Reihenfolge: Rolle in Akzentfarbe (nur Admin, Superuser), „Inaktiv“, „Abgleich veraltet“ oder „Nicht in Campai“ in `text-warning`, dann „Login heute“, „Login gestern“, „Login vor 4 Tagen“ (bis 13 Tage), „Login am 24. Sept. 2026“ oder „Noch nie eingeloggt“, dann „2 Anmeldungen“. Der Normalfall bekommt kein Etikett.
- `lastLoginAt` ist der letzte Login per Link, nicht der letzte Besuch. Deshalb immer „Login“ schreiben, nie „zuletzt da“.
- Rechts eine Glocke, wenn Push an ist, ab 2 Geräten mit Anzahl.
- Über der Liste: „22 Mitglieder · 11 mit Push“, bezogen auf die gefilterte Liste.

**Sheet zur Person:** Name, E-Mail, darunter Angaben als `dl` wie auf der Event-Seite: Rolle, Letzter Login, Push, Startpass, Sparten, Mitglied Nr., Abgleich. Zusätzlich zum Bild der Mitgliedsstatus, wenn inaktiv. Darunter „Anmeldungen“ mit Anzahl, neueste zuerst, jede Zeile führt zum Event. Beim Laden Platzhalter, bei einem Fehler eine Meldung mit „Erneut versuchen“.

**Suche** in Name und E-Mail: mobil über die Lupe in der Kopfleiste, am Desktop in der Filterzeile.

**Schnellfilter** in `AppFilterBar`: „Admins“ (samt Superuser), „Ohne Push“, „Nie eingeloggt“. Rechts daneben das Icon für alle Filter und die Sortierung.

**Sortierung** im Sheet: Name, Letzter Login, Anmeldungen, Push-Geräte, Letzter Abgleich. Ein zweiter Tipp dreht die Richtung um. Name beginnt mit A bis Z, alles andere mit dem höchsten Wert (`sortMembers` bleibt).

### Ausführliche Filter

Paul möchte Mitglieder ausführlich filtern können. Das Sheet im Bild zeigt nur einen Teil davon und ist hier **kein fertiges Design**. Umfang und Aufbau klärt Paul beim Grillen vor der Umsetzung. Fest steht nur: Alle heutigen Filter (Rolle, Push, Abgleich) bleiben erhalten.

Vorschlag für den Umfang:

| Filter | Werte | Daten |
| --- | --- | --- |
| Rolle | Mitglied, Admin, Superuser | vorhanden |
| Mitgliedsstatus | Aktiv, Inaktiv | vorhanden |
| Sparte | alle Werte, die in `sections` vorkommen | vorhanden |
| Startpass | Mit, Ohne | vorhanden |
| Push | An, Aus | vorhanden |
| Letzter Login | letzte 7 Tage, letzte 30 Tage, länger her, nie | vorhanden |
| Anmeldungen | mit, ohne | vorhanden |
| Abgleich mit Campai | Aktuell, Veraltet, Nie | vorhanden |
| Profilbild | Mit, Ohne | vorhanden (`avatarUrl`) |
| Geschlecht | w, m | in der Tabelle `users`, fehlt in `GET /api/superuser/members` |
| Alter oder Altersklasse | Bereiche | `birthday`, fehlt in der API |
| Im Verein seit | Zeitraum | `membershipEnterDate`, fehlt in der API |

Vorschlag für das Verhalten, nach dem Muster der Event-Liste:
- Filter gelten zusammen (UND) und wirken sofort. Der Button im Sheet nennt die Trefferzahl.
- Gesetzte Filter stehen über der Liste und lassen sich einzeln entfernen, wie in `EventActiveFilters`. Das Icon zählt sie. Die Sortierung zählt nicht mit.
- Ein Schnellfilter setzt denselben Zustand wie der Filter im Sheet, es gibt keine zweite Logik.
- Filter, Suche und Sortierung stehen in der Adresse (`useListFilter` mit eigenem `parse` und `toQuery`). `parse`, Filtern und Trefferzahl sind reine Funktionen mit Tests.

Offene Fragen fürs Grillen:
1. Welche Filter braucht Paul wirklich, und wofür?
2. Mehrere Werte je Filter (Laufen oder Triathlon) oder immer nur einer?
3. Zeigt die Liste ohne Filter auch inaktive Mitglieder? Heute ja.
4. Bleiben die drei Schnellfilter die richtigen?
5. Soll sich das Ergebnis weiterverwenden lassen, etwa E-Mail-Adressen kopieren?
6. Bekommt die Sortierung bei so vielen Filtern ein eigenes Sheet?

## 4. Versand

Bilder: `versand`, `versand-sheet`, `hell-versand`, `desktop-versand-dialog`

Eine Zeile ist ein Notification-Job, eine Zustellung ist ein Empfänger auf einem Kanal.

**Hinweis oben,** nur wenn Jobs `pending` oder `processing` sind: „1 Nachricht wartet“, „Geht in höchstens einer Minute raus“, Button „Jetzt senden“ (`POST /api/admin/notifications/process`). Auf Preview läuft die Queue nur stündlich, dort steht „Geht in höchstens einer Stunde raus“. Ein Lauf verschickt höchstens 50 Zustellungen. Bei großem Versand wartet danach noch etwas, der Hinweis bleibt dann stehen. Die Kacheln mit Gesamtzahlen entfallen.

**Liste,** nach Tagen gruppiert („Heute“, „Gestern“, „Mo, 21. Dez.“), neueste zuerst:
- Art in Alltagssprache (Tabelle unten), rechts die Uhrzeit.
- Darunter Event oder Beitrag und die Zahl der Empfänger: „Bahntraining · an 12“. Gezählt werden Personen, nicht Zustellungen.
- Dritte Zeile nur bei Abweichung: „Wartet auf den Versand“ in `text-warning` oder „4 von 24 fehlgeschlagen“ in `--status-negative`. Ist der ganze Job gescheitert und hat keine Zustellungen, steht dort „Nicht verschickt“.
- „Ältere laden“ statt Seitenzahlen, 20 je Schritt.

**Filter:** „Wartet“ und „Fehlgeschlagen“, im Sheet dazu die Art. Beide filtern auf dem Server, sonst fehlen Treffer auf späteren Seiten. „Fehlgeschlagen“ muss auch Jobs mit Status `done` finden, bei denen einzelne Zustellungen gescheitert sind. Das kann `GET /api/admin/notifications` heute nicht.

**Sheet**
- Je Kanal „8 von 12“: grün, wenn alles ankam, rot bei Fehlern. Kanäle ohne Zustellung entfallen. `skipped` zählt nicht als Fehler und steht als „1 übersprungen“ darunter (inzwischen inaktives Mitglied).
- „Fehlgeschlagen“ mit Anzahl: je Grund eine Fläche mit verständlichem Text, darunter der Originaltext in `font-mono`, danach die Namen mit Kanal. Übersetzt werden 429 („Zu viele E-Mails auf einmal, der Anbieter hat abgelehnt“) und 410 („Gerät hat Push abgeschaltet“), sonst steht nur der Originaltext da.
- Zeilen „Alle Empfänger“ und „Technische Daten“ klappen im selben Sheet auf. Technische Daten: Job-Nummer, Versuche, Fehler des Jobs, Payload.
- Fester Button „An 4 erneut senden“ (`POST /api/admin/notifications/:id/retry`), nur bei Fehlern. Schon Zugestelltes geht nie noch einmal raus. Danach Toast „Geht gleich noch einmal raus“, die Zeile steht auf „Wartet auf den Versand“.

| Art | Text |
| --- | --- |
| `new_event` | Neues Event |
| `event_changed` | Event geändert |
| `event_canceled` | Event abgesagt |
| `event_uncanceled` | Event findet doch statt |
| `thread_announcement` | Ankündigung |
| `thread_new_comment` | Neuer Kommentar |
| `registration_confirmation` | Anmeldebestätigung |
| `admin_registered_member` | Anmeldung durch Admin |
| `admin_changed_member_registration` | Änderung durch Admin |
| `ladv_registered` | In LADV gemeldet |
| `ladv_canceled` | In LADV abgemeldet |
| `athlete_changed_after_ladv` | Disziplinen geändert |
| `athlete_canceled_after_ladv` | Abmeldung nach LADV |
| `admin_late_registration` | Späte Anmeldung |
| `reminder_event` | Erinnerung ans Event |
| `reminder_deadline_athlete` | Meldeschluss, an Mitglieder |
| `reminder_deadline_admin` | Meldeschluss, an Admins |

## 5. System

Bilder: `system`, `system-ergebnisse`, `system-admin`, `system-rueckfrage`, `360-system`, `hell-system`

### Daten abgleichen (Admin und Superuser)

Drei Zeilen mit Button rechts. Ergebnis oder Fehler stehen unter der Zeile, nicht als Toast.

| Zeile | Zweite Zeile | Button | Ergebnis |
| --- | --- | --- | --- |
| Mitglieder aus Campai | „Zuletzt heute, 06:12“ | Abgleichen | „2 neu · 19 aktualisiert · 1 deaktiviert“, Übersprungene nur, wenn es welche gibt |
| Wettkämpfe aus LADV | „Zuletzt heute, 02:00 · läuft jede Nacht“ | Abgleichen | „12 abgeglichen · 3 aktualisiert · 1 abgesagt“, Fehler in Rot |
| Profilbilder | „17 geladen · 2 fehlen · 1 veraltet“ | „3 laden“, gesperrt bei „Alle geladen“ | Fortschritt, siehe unten |

- Zuletzt: der neueste Wert aus `users.lastSyncedAt` bzw. `events.ladvLastSync`. Dafür fehlt ein Endpunkt. Ein manueller Sync eines einzelnen Events verschiebt den LADV-Wert, das ist in Ordnung.
- Während des Abgleichs lädt der Button, die anderen Zeilen bleiben bedienbar. Bei einem Fehler heißt er „Nochmal“.
- **Profilbilder** laufen wie heute im Browser (laden, auf 64 und 128 px verkleinern, speichern). Das Verkleinern zieht aus `AdminAvatarProcessor` in ein Composable um. Solange es läuft: „1 von 3 geladen“, ein Balken und der Button „Anhalten“, der nach dem laufenden Bild stoppt. Danach das Ergebnis; Fehler mit Namen und Grund. „Nochmal“ versucht nur die fehlgeschlagenen.
- Bilder, die Campai nicht hat (404), zählen als „ohne Bild“ und nicht als fehlend. Heute merkt sich das niemand, beim nächsten Öffnen fehlen sie wieder. Das kann so bleiben (Vorschlag).

### Einmalig nach dem Release (Superuser)

Die Kommentare gehen erst mit diesem Release live. Danach brauchen die vorhandenen Events auf Prod einmal einen Kommentarbereich. Den Lauf startet Paul selbst.

- Zeile „Kommentare für Events“, „42 Events haben noch keinen Kommentarbereich“, Button „Anlegen“ (`POST /api/superuser/backfill-event-threads`).
- Der ganze Abschnitt steht nur da, solange Events ohne Kommentarbereich existieren. Die Anzahl liefert `findEventIdsWithoutThread`, dafür fehlt ein lesender Endpunkt.
- Er muss auch auf Prod sichtbar sein. Mehrfaches Ausführen ist ungefährlich.
- Danach kurz das Ergebnis „42 Kommentarbereiche angelegt“, beim nächsten Öffnen ist der Abschnitt weg.

### Testen (Superuser)

„Test-Push senden“, „An alle mit Push, 11 Mitglieder auf 13 Geräten“. Rückfrage mit `AppConfirm` nennt beide Zahlen, Button „An alle senden“. Ergebnis als Toast: „An 12 von 13 Geräten verschickt“, dazu Abgelaufene und Fehler, wenn es welche gibt. Auch auf Prod sichtbar, wie heute.

### Nur auf Preview (Superuser, nur wenn nicht `isLive`)

„Testdaten neu anlegen“ in Rot. **Heute löscht dieser Button die Datenbank ohne Rückfrage.** Neu: `AppConfirm` mit `destructive`, „Datenbank löschen und neu füllen?“, Button „Löschen und neu füllen“. Während des Laufs bleibt die Rückfrage offen, `cancelDisabled` gesetzt. Schlägt es fehl, steht der Fehler darin. Weil der Seed auch die Mitglieder neu anlegt, danach neu laden.

## 6. Login und Fehlerseiten

Bilder: `login`, `hell-login`, `desktop-login`, `link-gesendet`, `link-abgelaufen`, `anmeldung-bestaetigt`, `nicht-gefunden`

**Neuer Baustein `AppHeroPage`:** Seite mit einer einzigen Aussage. Oben Laufbahnen als Linien in Gelb, die nach unten ausblenden, in der Mitte das Logo, ein Icon oder „404“. Darunter Titel (28 px, zentriert), Text und Slot für Felder und Buttons (48 px hoch). Die Bahnen sind reiner Schmuck (`aria-hidden`) und stehen still. Im Hoch- und Querformat und bei offener Tastatur muss der Hauptbutton erreichbar bleiben: Bei wenig Höhe werden die Bahnen kleiner.

| Seite | Zeichen | Titel | Text | Buttons |
| --- | --- | --- | --- | --- |
| `/login` | Logo | Einloggen | Du bekommst einen Link per E-Mail. Ein Passwort brauchst du nicht. | Feld „E-Mail-Adresse, wie beim BTC hinterlegt“, „Link anfordern“ |
| `/link-gesendet` | `i-ph-paper-plane-tilt-bold` | Schau in dein Postfach | Der Link ging an … und gilt 15 Minuten. Nichts da? Sieh auch im Spam nach. | „Andere Adresse verwenden“ |
| Link ungültig oder abgelaufen | `i-ph-timer-bold` | Zeit abgelaufen | Der Link gilt 15 Minuten und nur einmal. Hol dir einfach einen neuen. | „Neuen Link anfordern“ |
| `/anmeldung-bestaetigt` | `i-ph-check-bold` | Du bist drin | Du kannst dieses Fenster schließen. In der App bist du gleich eingeloggt. | „Hier im Browser weiter“ |
| 404 | „404“ | Aus der Bahn geraten | Diese Seite gibt es nicht oder nicht mehr. | „Zu den Events“, „Zurück“ |
| Andere Fehler (Vorschlag) | `i-ph-warning-bold` | Da ist etwas gestolpert | Versuch es noch einmal. Klappt es weiter nicht, schreib uns in Campai. | „Neu laden“, „Zu den Events“ |

- Alle mit Layout `subpage` und ohne Hauptnavigation. Login und Link gesendet haben Zurück.
- Sie folgen der gewählten Darstellung, `colorMode: 'dark'` entfällt (Vorschlag).
- **Login:** Alles am Ablauf bleibt: Turnstile samt Texten im Button („Bots werden disqualifiziert…“), Weiterleitung über `redirect`, `claimId` in der iPhone-App, Fehlermeldungen vom Server direkt am Feld. Das Bild zeigt den Zustand nach bestandener Prüfung. Einen Hinweis „Mitglied werden“ gibt es nicht.
- **Link gesendet:** Die Adresse geht über den Zustand im Browser mit, nie über die URL. Fehlt sie (nach Neuladen), heißt es „Der Link ist unterwegs und gilt 15 Minuten.“ „Die App wartet auf deinen Tipp in der Mail“ steht nur da, solange auf den Claim gewartet wird. Läuft er ab, wechselt die Seite auf „Zeit abgelaufen“.
- **Login-Link:** `server/routes/magic-link/[token].get.ts` wirft heute Fehler, und man landet auf einer nackten Seite ohne Button. Neu leitet die Route bei einem ungültigen oder abgelaufenen Token auf die Seite „Zeit abgelaufen“, `redirect` bleibt dabei erhalten. Bei inaktiver Mitgliedschaft derselbe Aufbau: „Deine Mitgliedschaft ist nicht aktiv“, „Wende dich bitte an den BTC.“
- Die neue Adresse (Vorschlag: `/login/abgelaufen`) in `auth.global.ts` öffentlich machen.
- **Fehlerseite:** `app/error.vue` anlegen. Sie liegt außerhalb der Layouts und darf selbst keine Daten laden. Buttons über `clearError({ redirect })`. „Zurück“ nur, wenn es einen Verlauf in der App gibt. Technische Meldungen nie anzeigen.

## 7. App installieren

Bild: `installieren-iphone`

- Layout `subpage`, Kopfleiste mit Zurück zum Profil, für Gäste zu den Events.
- Auswahl „iPhone“, „Android“, „Desktop“ in der Form von `AppColorModeSelect`, das Gerät ist wie heute vorausgewählt.
- iPhone: Hinweis „Das geht nur in Safari“ in Orange (`--status-tentative-bg`).
- Schritte als nummerierte Liste mit Linie, das Symbol zum Suchen steht rechts. Texte bleiben.
- Darunter zwei Zeilen: „Danach Push einschalten“ (führt zu den Benachrichtigungen; ist Push an, „Push ist an“ ohne Link; für Gäste entfällt sie) und nur beim iPhone „Oben steht noch eine Adresszeile?“. Diese öffnet ein Sheet mit dem heutigen Text aus „Hat es geklappt?“.
- In der installierten App steht statt der Anleitung „Die App ist schon installiert“.

## 8. Außerdem nachziehen

- `docs/agents/design.md`: `AppHeroPage` in die Tabelle, Bahnen als weitere erlaubte Stelle für Gelb.
- `FEATURES.md`: Abschnitte Admin, Superuser und Login. `GLOSSARY.md`: „Versand“ und „Zustellung“, falls Paul die Begriffe so will.
- `labelForPrevious` in `back-link.ts` kennt die neuen Seiten noch nicht: Vom Event zurück zu LADV-Todos und Mitgliedern soll echtes Zurück sein, mit der alten Scroll-Position.
- Tests zu `nav`, `route-class` und `back-link` nennen alte Adressen.
- Alle neuen Endpunkte prüfen die Rolle auf dem Server. Keine Änderung am Datenbankschema nötig.

**Zu klären:** Der Kommentar in `member-sync-state.ts` sagt, der Campai-Abgleich laufe täglich. In `cron-worker/wrangler.toml` steht dafür kein Eintrag. Läuft er woanders, „läuft jede Nacht“ ergänzen. Läuft er nicht, werden nach 48 Stunden alle Mitglieder als „Abgleich veraltet“ markiert.

## Abnahme

1. Sieht aus wie die Bilder: dunkel, hell, 360 px, Desktop.
2. Rollen: Ein Admin sieht nur LADV-Todos und System ohne die unteren drei Abschnitte und kommt auch per Adresse nicht auf Mitglieder und Versand. Ein Mitglied kommt auf keine der Seiten.
3. Alle alten Adressen leiten weiter.
4. LADV-Todo speichern: Zeile weg, Zahl im Profil stimmt, letzte Zeile führt zu „Alles gemeldet“.
5. Versand: Ein Job mit Status `done` und einzelnen Fehlern erscheint unter „Fehlgeschlagen“. Erneut senden trifft nur die Fehlgeschlagenen.
6. System: Fehler von Campai und LADV stehen an ihrer Zeile. „Testdaten neu anlegen“ fragt nach und fehlt auf Prod.
7. Kommentarbereiche: Der Abschnitt ist mit Superuser auf Prod da und nach dem Anlegen weg.
8. Login: abgelaufener, schon benutzter und erfundener Link führen zu „Zeit abgelaufen“, von dort geht es nach dem Login zum ursprünglichen Ziel. Der Ablauf in der iPhone-App funktioniert weiter.
9. 404 als Gast und eingeloggt. Unbekannte Events führen weiter zur Event-Liste mit der Meldung „Event nicht gefunden“.
