# Features

Hochrangige Übersicht aller implementierten Features. Details und Hintergrund in den verlinkten GitHub Issues. Wird durch den `/review`-Skill am Ende jeder Session aktualisiert.

---

## Auth

- Magic-Link-Login (passwordless, E-Mail → Token mit 15 min TTL → Session-Cookie, single-use)
- Session-Schutz: Seiten erfordern Login (Client- + Server-Middleware). Ausgenommen sind die Login-Seiten und öffentliche Seiten wie Eventlisten und Event-Seite
- Login-Sperre für inaktive Mitglieder (`membershipStatus !== 'active'`) — kein Status-Leak nach außen — #33
- Endet die Mitgliedschaft, endet auch eine laufende Session: Jeder API-Request prüft den aktuellen Status (`server/middleware/auth.ts`, `server/members/session-access.ts`). Event-Liste und Event-Seite zeigen dann die Gast-Ansicht, alles andere antwortet mit 401. Verliert eine offene App ihre Session, geht es zum Login und danach zurück auf die Seite, bei einem ungesendeten Kommentar erst über eine Meldung (`app/plugins/lost-session.client.ts`). Scheitert eine Abfrage an Campai, bricht der Mitglieder-Sync ab, statt Fehlende zu deaktivieren — #251
- Rolle und Bereiche gelten nach dem aktuellen Stand der Datenbank, nicht nach dem beim Login: Dieselbe Abfrage je API-Request liest sie mit und schreibt die Session nur bei einer Änderung neu. Rechte ändern sich sofort, die Menüs spätestens nach dem Neuladen — #398
- Login-Redirect-Flow: `?redirect=` Query-Parameter leitet nach Login auf Zielseite weiter, auch aus der Kopfnavigation und in der iPhone-App. Erlaubt sind nur Ziele in der App (`safeRedirectPath` in `shared/utils/login-redirect.ts`) — #33, #342
- Fehlerfeedback beim Login: Inline-Alert statt Toast, inkl. 404 bei unbekannter E-Mail — #51
- Ausloggen mit Rückfrage, gleich in Profil und Benutzermenü (`LogoutConfirm`, `useLogout`): meldet Push auf diesem Gerät still ab, beendet die Sitzung, löscht Entwürfe und lädt die App neu (`runLogout` in `shared/utils/logout.ts`). Hängt das Abmelden von Push, geht es nach 3 Sekunden weiter; „Eingeloggt bleiben“ und jedes andere Schließen brechen ab, solange die Sitzung noch nicht beendet wird; ohne Netz bleibt die Rückfrage mit einer Fehlermeldung offen und die Entwürfe bleiben — #375
- Bot-Schutz via Cloudflare Turnstile (client- + serverseitig verifiziert) — #51
- Rate-Limiting: max. 10 Versuche pro IP / 5 Minuten (Fixed Window via KV) — #51

---

## Hauptnavigation

- Mobil (eingeloggt): schwebende Pille Events · Beiträge · Anmeldungen · Profil, je Icon mit Wort darunter. Beim Wechsel gleitet die gelbe Fläche zum neuen Tab, und dessen Icon federt einmal. Die Leiste blendet beim Runterscrollen (mehr als 6 px, ab 24 px Scrollhöhe) und bei fokussiertem Eingabefeld aus, beim Hochscrollen (mehr als 6 px), am Seitenanfang, bei Routenwechsel und Tastaturfokus ein; Nachfedern schaltet nicht um. Zustand geteilt über `useNavBarVisibility` — #296, #317, #391
- Layouts: „Standard“ (`default`) mit Logo-Header und Footer; „Unterseite“ (`subpage`) mobil nur mit Kopfleiste `AppTopBar` (Zurück, Titel nach dem Wegscrollen des großen Titels, Aktionen), am Desktop mit Kopfnavigation. Nutzen Startseite und Beiträge-Liste (Kopfleiste mit großem Titel, ohne Zurück), vergangene Events, Event-Detailseite, Kommentar-Seite, Beitrag, Schreiben und Bearbeiten sowie Meine und vergangene Anmeldungen, Profil und Benachrichtigungen. Seiten mit eigener Eingabe am unteren Rand blenden die Hauptnavigation per `definePageMeta({ mobileNav: false })` aus — #317, #326, #335, #352, #357, #359, #365
- Ganzer Bildschirm (`viewport-fit=cover`): Header, Kopfleiste, Navigation, Toasts, Dialoge und Sheets halten die sicheren Ränder selbst ein, auch im Querformat — #317, #328
- Farben und Bewegung app-weit: dunkle Schrift auf allen gelben Buttons (zentral in `app.config.ts`), Gelb als Schrift und Auswahl über `--accent-*`, auch in der Desktop-Navigation und am Login-Button, eigene Chat-Blase als Token `--own-bubble-bg`, keine Animationen bei reduzierter Bewegung — #328, #335, #343
- Gelbe Akzente: „Heute“ mit der Tageszahl auf gelber Fläche, mobil das Logo neben dem Titel der Hauptseiten und das Plus als gelber Kreis, leere Listen mit Icon auf zartgelber Fläche — #392
- Regeln für Seiten und Bausteine: [`docs/agents/design.md`](./docs/agents/design.md) — #328
- Gemeinsames Sheet `AppSheet`: unter `lg` Drawer von unten, sonst zentrierter Dialog; fester Kopf und Fußbereich, scrollender Inhalt, sitzt über der Bildschirmtastatur. „Zurück“ schließt das oberste offene Sheet, ohne überzählige Verlaufseinträge (`nextSheetHistory` in `shared/utils/sheet-history.ts`, angebunden in `app/plugins/sheet-history.client.ts`). Darauf aufbauend `AppConfirm` für Rückfragen. Einsatz auf der Event-Detailseite: Wettbewerbe mit Altersklassen, Verwalten-Menü, Anmelde-Sheet, Anmeldungen, eigene Notiz, Coach-Ansicht und „Person anmelden“; im Chat angehefteter Kommentar und Benachrichtigungen — #318, #320, #322, #323, #324, #325, #326
- Antippbare Zeile `AppListRow` (Link, Button oder reine Anzeige) als Baustein für Listen, optional mit Avatar, Badge und weiteren Zeilen — #319, #323
- Desktop: Nav-Links im Header, Benutzermenü rechts; mobil eingeloggt kein Avatar/Burger — #296
- Aktiver Tab per `activeNavTab(path)` inhaltsbasiert (`shared/utils/nav.ts`), Sichtbarkeit per `nextNavBarVisibility` (`shared/utils/nav-bar-visibility.ts`) — #296
- Zurück-Button merkt sich die Herkunft: aus der App zurück dorthin (Label „Beiträge“, „Meine Anmeldungen“, „Events“ …), sonst Fallback eine Ebene höher; einheitlich über `useBackLink` / `resolveBackLink` (`shared/utils/back-link.ts`) — #295
- Beiträge-Liste als kompakte Zeilen im Layout „Unterseite“: Avatar des Autors bzw. Datumsblatt des Events (nur heute gelb, `EventDateTile`), Titel, neuester Kommentar („Du: …“) oder Textanfang, Raum, Zeitpunkt in Berliner Zeit und Anzahl. Sortiert nach der Letzten Aktivität, abgeleitet aus den nicht gelöschten Kommentaren. Event-Threads verweisen auf die Kommentar-Seite des Events, abgesagte sind durchgestrichen, ohne Kommentare fehlen sie. Alles aus einer Abfrage ohne ID-Listen (`listThreads`, `ThreadsThreadListRow`, `shared/utils/thread-list.ts`) — #297, #326, #352, #405
- Die Beiträge-Liste bleibt wie die Eventliste im Speicher (`useThreadList`, gemeinsam: `useCachedList`): Zurück vom Beitrag oder von den Kommentaren eines Events führt ohne Warten an dieselbe Stelle, auch ohne Netz. Sie lädt im Hintergrund neu, auch wenn die App wieder nach vorn kommt; Polling gibt es nicht. Scheitert das, bleibt der alte Stand mit einem Toast — #353
- Raum-Filter der Beiträge-Liste statt Reitern: mobil eine Leiste über der Navigation (Ankündigungen nur als Megafon), am Desktop eine klebende Filterzeile (`ThreadsThreadFilterBar` auf `AppFilterBar`). Höchstens ein Raum ist gewählt, er zeigt auch die Kommentare seiner Events. Gefiltert wird im Browser; der Raum steht in der Adresse (`/beitraege?raum=training`, `ankuendigungen`), überlebt Zurück, Neuladen und Teilen, jede Änderung beginnt die Liste oben, der Tab „Beiträge“ hebt ihn auf (`useThreadFilter`, `shared/utils/thread-filter.ts`) — #354
- Suche in der Beiträge-Liste: mobil über die Lupe in der Kopfleiste, am Desktop immer sichtbar in der Filterzeile. Gesucht wird in Titel, Text, Eventname und angezeigtem Namen des Autors, nicht in Kommentaren; alle Wörter müssen vorkommen. Steht ein Wort nur im Text, zeigt Zeile 2 die Fundstelle. Gilt zusammen mit dem Raum, steht als `suche` in der Adresse (`shared/utils/thread-search.ts`) — #355
- Beitragsseite im Layout „Unterseite“: Raum bzw. „Ankündigung“, Titel, Autor (Avatar, „Admin“), Datum und Text, darunter derselbe Chat wie bei Events. Sie öffnet am Anfang, mit `#neueste` beim neuesten Kommentar; dorthin verlinken die Benachrichtigungen über Kommentare zu Beiträgen, auch bei schon offenem Beitrag. Aus der Liste kommend steht der Beitrag sofort da, die Kommentare laden nach. Gelöschte Beiträge liefert der Server ohne Titel, Text und Kommentare aus, gelöschte und unbekannte zeigen eine Meldung mit „Alle Beiträge“ (`useThreadPost`, `ThreadsThreadPost`, `getThread`) — #357
- Beitrag verwalten: Autor und Admins sehen „⋯“ (Desktop „Verwalten“) mit „Beitrag löschen“ und, wer darf, „Beitrag bearbeiten“. Die Rückfrage nennt die Zahl der Kommentare und bei einem Fehler den Grund. Danach steht man in der Liste, der Eintrag fehlt sofort, und Zurück führt nicht wieder zum gelöschten Beitrag. Dieselbe Rechteregel auf Server und Oberfläche (`ThreadsThreadAdminMenu`, `shared/utils/thread-menu.ts`, `shared/utils/thread-rules.ts`) — #358
- Beitrag schreiben auf eigener Seite (`/beitraege/neu`) statt im Dialog: Raum-Buttons, Titel, mitwachsender Text und fester Hauptbutton, der sagt, was noch fehlt. Vorausgewählt ist nur der gefilterte Raum, und nur, wenn man dort schreiben darf. Bei Ankündigungen steht der Hinweis auf Push und E-Mail an alle, der Button heißt „An alle veröffentlichen“. Danach öffnet sich der Beitrag, Zurück führt zur Liste. Der feste Fußbereich ist ein Baustein ohne Domänen-Wissen (`AppFormPage`, `AppGrowingTextarea`, `ThreadsThreadForm`, `shared/utils/thread-form.ts`) — #359
- Beitrag bearbeiten auf eigener Seite (`/beitraege/:id/bearbeiten`) mit demselben Formular; der Raum steht fest, unverändert ist der Hauptbutton gesperrt. Bearbeiten darf nur der Autor, eine Ankündigung auch jeder Admin, ohne erneute Benachrichtigung. Danach steht man wieder im Beitrag. Ohne Recht oder bei gelöschtem Beitrag leitet die Seite dorthin weiter. Geänderte Beiträge zeigen „· bearbeitet“ hinter dem Datum (`editedAt`), die Letzte Aktivität bleibt gleich (`canEditThread`, `editThread`) — #360
- Entwürfe: Raum, Titel und Text liegen beim Tippen sofort auf dem Gerät, je Mitglied und getrennt für „neu“ und je bearbeitetem Beitrag. Verlassen geht ohne Rückfrage, dann erscheint „Entwurf gespeichert“. Beim nächsten Öffnen steht der Entwurf da, mit Zeitpunkt, „Verwerfen“ und beim Bearbeiten dem Hinweis, wenn der Beitrag inzwischen geändert wurde. Veröffentlichen, Speichern und Ausloggen löschen Entwürfe, eine abgelaufene Session nicht (`useThreadDraft`, `shared/utils/thread-draft.ts`, gemeinsam mit Events `useFormDraft`) — #361, #383
- Kommentare zeigen Autor-Avatare (28 px, Initialen-Fallback); Admins/Superuser mit Primary-Ring und „Admin“-Label. Autor-Anreicherung in `listCommentsWithAuthors` (`server/threads`) — #302
- Markdown in Beiträgen, Kommentaren und E-Mails: einfache Umbrüche bleiben erhalten, eingefügte Adressen mit Protokoll sind antippbar (neuer Tab, Akzentschrift), einzeilige Vorschauen zeigen sie als Text (`shared/utils/markdown.ts`) — #350
- Kommentare als Chat-Strom: aufeinanderfolgende Kommentare derselben Person werden gebündelt (≤ 5 Min, gleicher Tag), Tages-Trenner (Heute/Gestern/Datum), Zeitzeile unter dem Ende eines Bündels bzw. angehefteten/bearbeiteten Kommentaren; alle Zeiten in Europe/Berlin. Reine Funktion `buildCommentStream` in `shared/utils/comment-stream.ts` — #304
- Kommentar-Aktionen per Tipp auf die Sprechblase: Bottom-Sheet (`UDrawer`) mit Anheften/Lösen, Bearbeiten, Text kopieren, Löschen (nur erlaubte Aktionen; höchstens ein angehefteter Kommentar je Beitrag oder Event, „Anheften“ ersetzt den bisherigen mit Hinweis — #316), Lösch-Bestätigung im Sheet statt `confirm()`, Toasts, Blase bleibt über dem Sheet sichtbar, Tastatur-Bedienung samt Fokus-Rückgabe. Hover-Toolbar entfällt. Reine Funktion `buildCommentActions` in `shared/utils/comment-actions.ts` (Mirror zu `server/threads/rules.ts`), Komponente `ThreadsCommentActions` — #305
- Kommentar-Aktionen am Desktop (Maus/Trackpad, `(hover: hover) and (pointer: fine)`, reaktiv via `useFinePointer`): Dropdown (`ThreadsCommentActionsMenu`) an der Blase statt Sheet, gleiche Aktionsliste (`commentActionMenuItems`), Löschen per `UModal` mit geteiltem Bestätigungsinhalt (`ThreadsCommentDeleteConfirm`), Fokus-Rückgabe auf die Blase — #306
- Kommentar-Seite eines Events (`/:id/kommentare`, login-pflichtig): Chat im Vollbild mit fester Eingabezeile unten (auch über der Bildschirmtastatur), „Kommentare (8)“ und Eventname in der Kopfleiste, angehefteter Kommentar einzeilig fest oben (Tipp zeigt ihn ganz im Sheet), Folgen/Stummschalten als Glocke. Beginnt am Ende und springt nach eigenem Senden dorthin, bei Polling-Updates nicht. Solange das Ende nicht zu sehen ist, schwebt über der Eingabe ein Pfeil „Zum neuesten Kommentar“, mit gelbem Punkt, wenn unterdessen einer dazukam (`useChatEnd`, `hasNewComment`). Benachrichtigungen verlinken direkt dorthin, „Zurück“ führt dann zum Event. Wiederverwendbarer Chat `ThreadsThreadChat`, Daten über `useEventThread` — #326, #356, ADR 0008
- Kommentar-Vorschau auf der Event-Seite (`EventComments`, nur eingeloggt): angehefteter Kommentar in höchstens drei Zeilen, neuester in einer („Du: …“), „Alle 8 Kommentare“ bzw. „Ersten Kommentar schreiben“ führt in den Chat; gelöschte zählen nicht mit (`commentPreview` in `shared/utils/comment-preview.ts`). Ältere Links `/:id#kommentare` leiten ohne zusätzlichen Verlaufseintrag in den Chat um; ältere Pushes öffnen ihn auch, wenn das Event schon offen ist — #327, #328, ADR 0008
- Vom Chat zurück steht die Event-Seite sofort an derselben Stelle: Event und Kommentare bleiben im Cache, solange man zwischen den Seiten desselben Events wechselt, und werden danach im Hintergrund aktualisiert (`useEventCache`) — #327

---

## Events

- Startseite: kommende Events als kompakte Liste mit klebenden Monatsabschnitten, „Termin offen“ zuletzt (`EventList`, `EventListRow`). Je Zeile Datum („Heute“ in Berliner Zeit), Name, eigener Status als Icon, Startzeit, Ort und Zusagen; darunter, wenn vorhanden, Priorität, „Abgesagt“, Untergrund, Meisterschaft, WRC (sonst „Wettkampf“), Meldeschluss, solange eine Antwort aussteht (letzte 3 Tage in Warnfarbe), und LADV-Todos (nur Admins). Mit Platzhaltern, Ladefehler samt „Erneut versuchen“ und leerem Zustand. Texte und Gruppen als reine Funktionen in `shared/utils/event-list.ts` — #335
- Die Eventliste bleibt nach dem Verlassen im Speicher (`useEventList`, darunter `useCachedList` und `useDataCache`): Bei der Rückkehr und jedem weiteren Besuch steht sie sofort da, die Scroll-Position stimmt auch ohne Netz, danach wird im Hintergrund aktualisiert. Scheitert das, bleibt der alte Stand mit einem Toast. Wird eine Antwort erst gespeichert, wenn man schon zurück in der Liste ist, lädt sie danach noch einmal (`refreshEventLists`). Login und Logout leeren den Speicher (`list-session.client.ts`, `useLogout`) — #336
- Tageswechsel: Bleibt die App offen, stimmen „Heute“, Meldeschluss und die Aufteilung in kommende und vergangene Events nach Mitternacht in Berlin von selbst wieder, auch wenn sie über Nacht im Hintergrund lag. Scroll-Stand, Filter und Suche bleiben (`useToday`) — #343
- Filter nach Event-Art (nur Mitglieder): mobil eine Leiste über der Navigation, die beim Runterscrollen an deren Stelle rutscht, am Desktop eine klebende Filterzeile (`EventFilterBar`, gemeinsamer Teil `AppFilterBar`). Gefiltert wird im Browser. Der Filter steht in der Adresse (`/?art=training`), ersetzt den Verlaufseintrag und überlebt Zurück, Neuladen und Teilen; jede Änderung beginnt die Liste oben, der Tab „Events“ führt immer zur ungefilterten Liste ganz oben (`useEventFilter`, gemeinsamer Teil `useListFilter`). Zustand, Regeln und Umwandlung in die Adresse als reine Funktionen in `shared/utils/event-filter.ts` — #337
- Weitere Filter für Wettkämpfe: Untergrund, Meisterschaft, Priorität, Disziplin, Altersklasse und WRC im Sheet `EventFilterSheet` (am Desktop Dialog). Sie wirken sofort auf die Liste dahinter, der Button nennt die Trefferzahl. Gruppen ohne passende Events fehlen (`availableCompetitionFilters`). Ein weiterer Filter wählt „Wettkampf“; Aufheben oder Wechsel der Art löscht die weiteren Filter. Das Icon zählt sie, über der Liste stehen sie einzeln zum Entfernen und kleben mit (`EventActiveFilters`). In die Adresse kommen sie erst nach dem Schließen des Sheets, auch per Zurück-Geste (`sheetOpen` in `useListFilter`) — #338
- Suche in Name, Ort und Beschreibung, zusätzlich zu Art und Filtern: mobil über die Lupe, deren Feld die Kopfleiste ersetzt (`v-model:search` in `AppTopBar`, ohne eigenen Verlaufseintrag), am Desktop ein festes Feld in der Filterzeile. Der Suchbegriff kommt kurz nach dem Tippen in die Adresse. Verlässt man die Liste vorher, holt `useListFilter` das nach, auch bei offenem Filter-Sheet. Wann geschrieben wird, entscheidet `shared/utils/filter-address.ts` — #339
- Vergangene Events auf eigener, öffentlicher Seite `/events/vergangen`, neueste zuerst: erreichbar über das Uhr-Icon der Startseite (am Desktop „Vergangene Events“), mit derselben Liste, denselben Filtern und derselben Suche (`EventListPage`). Sie beginnt ungefiltert, beim Zurückgehen gelten wieder die Filter der Startseite. Von einem vergangenen Event führt Zurück dorthin. Findet die Suche keine kommenden Events, führt „In vergangenen Events suchen“ mit dem Suchbegriff, aber ohne Filter weiter — #340
- Gäste sehen in beiden Listen alle Wettkämpfe mit Zusagen und Meldeschluss, ohne eigenen Status und ohne Filter nach Art; das Filter-Icon sitzt mobil in der Kopfleiste. Die Leiste „Trainings und Anmeldung für Mitglieder“ (`EventLoginBar`) führt zum Login und danach in dieselbe Liste samt Filtern und Suche. Unter den kommenden Events steht „So funktioniert’s“ (`EventGuestSteps`) — #342
- Event-Detailseite: eine zentrierte Spalte für Handy und Desktop – Titelblock (Priorität, Art, Untergrund, WRC, Meisterschaft, dazu ein Datumsblatt mit Uhrzeit und Abstand wie „Montag, in 26 Tagen“, voll gelb am Event-Tag; Regeln in `shared/utils/event-date-block.ts`), Absage-Hinweis mit Datum und Grund, Ort als Link zur Karte, Meldeschluss mit Restzeit als Etikett, bei Wettkämpfen Hinweis, wer meldet (auch ohne Meldeschluss), Beschreibung, Zeile „3 LADV-Todos offen“ (nur Admins, nur wenn offen), Anmeldungen, Kommentare und „Details“ (Links zu Wettbewerben, Dokumenten direkt als Datei und LADV bzw. Ausschreibung, darunter LADV-Beschreibung und bei Wettkämpfen Priorität, Art, Untergrund, Meisterschaft und WRC ausgeschrieben, Veranstalter, Ausrichter, „Erstellt von“) — #319, #401
- Aus der Eventliste kommend zeigt die Detailseite sofort deren Daten (`useEventListPreview`), der Rest lädt mit Platzhaltern nach — #319
- Unbekannte oder gelöschte Events führen zur Eventliste mit der Meldung „Event nicht gefunden“, auch beim Direkteinstieg (Status 404) und auf der Kommentar-Seite — #328
- „Event erstellen“ (gelbes Plus in der Kopfleiste, am Desktop mit Text, nur Mitglieder) öffnet ein Sheet mit Training, Wettkampf aus LADV, Wettkampf, Social (`EventCreateSheet`). Der Link „Fragen oder Probleme?“ zum Campai-Raum steht im Profil — #341
- Event erstellen (alle Mitglieder) auf eigener Seite mit festem Hauptbutton, der sagt, was fehlt (`EventForm`, `event-form.ts`): Die Art kommt aus dem Sheet, Pflicht sind nur Name und Datum. Start und Ende statt Dauer, das Ende wandert mit dem Start mit (`event-times.ts`); bei Wettkämpfen dazu Meldeschluss, Untergrund, Meisterschaft und Priorität (nur Admins) als Zeilen. Über dem Button steht, dass die Mitglieder benachrichtigt werden. Ein Datum in der Vergangenheit und ein Ende am nächsten Tag lehnt auch der Server ab — #18, #380
- Event bearbeiten (`/events/:id/bearbeiten`) im selben Formular wie das Erstellen. Gesendet wird nur, was sich geändert hat (`eventPatch`), ohne Änderung ist der Hauptbutton gesperrt. Ein vergangenes Event lässt sich korrigieren, aber keins in die Vergangenheit verschieben; ein vorhandenes Datum bleibt Pflicht, beides prüft auch der Server. Alte Dauern ohne Start oder über Mitternacht bleiben, bis jemand Start oder Ende ändert. Ändern sich Datum, letzter Tag, Start oder Ort, steht über dem Button, wie viele Angemeldete benachrichtigt werden; Superuser können das abschalten (`AppSwitchRow`). Bei LADV-Wettkämpfen steht unter jedem abweichenden Feld der Wert aus LADV mit „Übernehmen“. Die Priorität dürfen nur Admins ändern, alles andere auch Ersteller — #157, #328, #382
- Mehrtägige Events (`events.endDate`, letzter Tag): Die Zeile „Mehrtägig“ im Formular tauscht Datum, Start und Ende gegen „Von“ und „Bis“, „Bis“ wandert mit (`event-days.ts`). Uhrzeiten und letzter Tag schließen sich aus, auch auf dem Server. Bis zum letzten Tag steht das Event unter den kommenden, eingeordnet nach dem ersten, und man kann sich an- und abmelden (`isEventPast`, in Abfragen `lastDayColumn`). Laufende lassen sich verlängern. Listen, Event-Seite, Beiträge und Vorschautexte zeigen den Zeitraum, etwa „1.–5. Mai“ (`dayRangeLabel`). Ein neuer letzter Tag benachrichtigt die Angemeldeten wie ein neues Datum, bis zum letzten Tag gehen Änderungen noch hinaus; E-Mails und Pushes nennen den Zeitraum (`eventPeriod`), Erinnerungen richten sich nach dem ersten Tag. Der LADV-Abgleich trägt keine Startzeit ein, verschiebt beide Tage zusammen und läuft bis zum letzten Tag (`mergeLadvSync`, `loadEventsForLadvSync`) — #385, #386
- Entwürfe für Events wie bei Beiträgen: je Mitglied, getrennt je Art eines neuen und je bearbeitetem Event. Beim Bearbeiten enthält der Entwurf nur die geänderten Felder und liegt auf dem aktuellen Stand, fremde Änderungen an anderen Feldern bleiben. Wer während des Sendens zurückgeht und das Formular wieder öffnet, findet es gesperrt, bis das Ergebnis da ist (`useEventDraft`, `shared/utils/event-draft.ts`) — #383
- Verwalten-Menü „⋯“ in der Kopfleiste der Detailseite (nur, wenn es Aktionen gibt): Person anmelden, Bearbeiten, LADV-Meldung und -Meldeliste, LADV-Sync mit letztem Stand, Absagen bzw. Reaktivieren, Löschen. Einträge je nach Rolle, Eigentümerschaft, Typ und Zustand (`eventMenuItems` in `shared/utils/event-menu.ts`, Komponente `EventAdminMenu`) — #320
- Event absagen (Admin oder Ersteller, Grund optional) und reaktivieren
- Event endgültig löschen (Superuser): entfernt Event und alle Anmeldungen via Cascade, Rückfrage nennt die Zahl der Anmeldungen und Kommentare — #151, #320
- Wettkampf aus LADV importieren (`/events/ladv-importieren`, alle Mitglieder): Nach dem Einfügen des Links zeigt die Seite den Wettkampf als Zeile wie in der Event-Liste, angelegt wird er erst mit dem Hauptbutton nach der Wahl „Über LADV“ oder „Direkt beim Veranstalter“. Schon importierte führen zum Event, auch wenn zwei im selben Moment importieren (`events.ladv_id` ist eindeutig), in LADV abgesagte und vergangene sind gesperrt, auch auf dem Server. Eine unbekannte Ausschreibung (404) und ein nicht erreichbares LADV (502, mit „Erneut versuchen“) sind getrennt. Zustände als reine Funktion in `shared/utils/ladv-import.ts`, Endpunkte `GET /api/events/ladv-preview` und `POST /api/events/ladv-import` — #384, #385
- LADV-Daten synchronisieren (`POST /api/events/[id]/sync`)
- Nächtlicher LADV-Bulk-Sync: alle noch kommenden LADV-Events täglich via Cron aktualisiert; manuell überschriebene Felder bleiben erhalten, auch die Startzeit (`mergeLadvSync`). Nennt LADV keine Startzeit mehr, bleibt unsere stehen. Abweichungen zeigen das Bearbeiten und der Hinweis nach dem manuellen Sync (`detectLadvDiff`) — #136, #381
- Google-Maps-Suchlink für LADV-Veranstaltungsort
- Event-Priorität A / B / C für `ladv`- und `competition`-Events — #23
- Öffentliche Event-Detailseite für nicht eingeloggte Gäste: Registrierungszähler sichtbar, „Einloggen“ in der Anmelde-Leiste (bei vergangenen und abgesagten Events unter der Zeile „Anmeldungen“) führt nach dem Login zurück zum Event — #36, #321, #323
- Kurze Event-URLs via Sqids (Integer-PKs, enkodierte Event-IDs in URLs, z. B. `/wrnk`) — #38
- Dynamische OG Images via `nuxt-og-image` (Satori, Edge-kompatibel): Default-Template für alle Seiten, Event-Template (Props-Verdrahtung ausstehend → #40) — #39

---

## Anmeldungen

- Zentrales Anmelde-Modul `server/registration/` — Aktor-Modell (`self` / `admin`), Wunschstand vs. LADV-Stand, Status-Lifecycle und Notification-Decisions als pure Bausteine; alle API-Handler und Tasks gehen ausschließlich über dieses Modul. Domain-Begriffe in [GLOSSARY.md](./GLOSSARY.md#anmeldung)
- Anmelde-Sperre: bei vergangenen (ab dem Folgetag, Berliner Zeit) und abgesagten Events können Mitglieder an ihrer Anmeldung nichts mehr ändern; Admins können bestehende Anmeldungen weiter korrigieren — #315
- Anmelde-Leiste auf der Event-Detailseite: schwebt mobil über der Navigation und rutscht beim Runterscrollen an deren Platz, am Desktop am unteren Rand der Spalte. Zeigt eigenen Status, Meldeschluss (heute und morgen in Warnfarbe) und die passende Aktion; entfällt bei abgesagten und vergangenen Events. Zustand als reine Funktion `registrationBarState` (`shared/utils/registration-bar.ts`), Komponente `RegistrationBar`, schwebender Rahmen `AppFloating` geteilt mit der Navigation — #321
- Direkte Antwort in der Leiste bei Training, Social („Ja“, „Vielleicht“, „Nein“) und Wettkämpfen zum Selbstmelden („Anmelden“, „Vielleicht“, „Nein“): gilt sofort, bei einem Fehler zurück zum alten Stand mit Meldung; bei schnellen Tipps zählt der letzte (`createAnswerSaver` in `shared/utils/answer-saver.ts`) — #321
- Nach einer eigenen Zusage leuchtet die Leiste einmal kurz gelb auf, bei der direkten Antwort mit dem Tipp, nach dem Anmelde-Sheet mit dem neuen Status. Was eine Zusage ist, entscheidet `isCommitment` (`shared/utils/registration.ts`) — #392
- Statusfarben (angemeldet, vielleicht, abgemeldet) als Design-Tokens `--status-*` für hell und dunkel, je Status über `REGISTRATION_STATUS_CLASSES` — #321
- Anmelde-Sheet für LADV-Wettkämpfe (`RegistrationSheet`), geöffnet aus der Anmelde-Leiste: anmelden, neu anmelden (vorbelegt mit früheren Disziplinen und Notiz), ändern und abmelden. Gesendet wird nur Geändertes; schlägt ein Teil fehl, bleibt das Sheet mit den Eingaben offen (`shared/utils/registration-inputs.ts`). Nach der Meldefrist sind Disziplinen nur lesbar; abgewählte, die noch bei LADV gemeldet sind, stehen als „Abgewählt“ dabei. Rückfrage beim Abmelden nach der Meldefrist oder bei bestehendem LADV-Stand (`unregisterWarning`) — #322
- Disziplinauswahl (`RegistrationDisciplinePicker`): Checkbox je Disziplin mit passend vorbelegter Altersklasse, „Bei LADV gemeldet“ an der Disziplin, Hinweis bei nicht mehr ausgeschriebenen Angaben. Logik als reine Funktionen in `shared/utils/discipline-selection.ts` — #322
- Zeile „Anmeldungen“ auf der Event-Detailseite (`EventRegistrationsRow`): bis zu drei Avatare, Anzahl und „Du, Alex und 12 weitere“, bei direkter Antwort „3 vielleicht, 2 nein“; bei vergangenen und abgesagten Events „12 waren angemeldet“. Gäste sehen nur Zahlen. Texte als reine Funktionen in `shared/utils/registration-summary.ts` — #323
- Anmeldungen-Sheet (`RegistrationListSheet`): Reiter je Status mit Anzahl, Filter nach Disziplin und Altersklasse ab zwei verschiedenen Werten, eigene Zeile oben als „Du“, Notizen bei allen Event-Typen (`registrationListView` in `shared/utils/registration-list.ts`) — #323
- Eigene Notiz bei Training, Social und Wettkämpfen zum Selbstmelden: über die eigene Zeile im Anmeldungen-Sheet hinzufügen und ändern, solange die Anmelde-Sperre nicht gilt (`RegistrationNoteSheet`) — #323
- LADV-Anmeldung und -Abmeldung über interne Proxy-Endpunkte
- „Meine Anmeldungen“ (`/anmeldungen`): nur Kommendes. Oben steht groß „Als Nächstes“, die erste Anmeldung mit Datum, die stattfindet (`splitNextRegistration`), darunter der Rest nach Monaten in Zeilen wie in der Event-Liste. Der Art-Filter gilt für beides. Dazu eigene Disziplinen, LADV-Meldestatus und bei „Vielleicht“ der Meldeschluss; Zusagen haben kein Icon. „Nicht dabei“ fehlt, „Abgemeldet“ steht nur da, solange die Abmeldung bei LADV offen ist, abgesagte Events bleiben (`selectMyRegistrations`, `ladvReportStatus`, `myRegistrationDetails` in `shared/utils/my-registrations.ts`) — #366, #367, #405
- „Vergangene Anmeldungen“ (`/anmeldungen/vergangen`) auf eigener Seite, das Neueste zuerst, ohne abgesagte Events und „Vielleicht“. Beide Seiten teilen sich eine Antwort der API und bleiben wie die Event-Liste im Speicher (`useMyRegistrations`, `RegistrationMyRegistrationListPage`) — #367, #369
- Art-Filter auf beiden Seiten, sobald es zwei Arten gibt, je Seite getrennt und im selben Adressformat wie auf der Startseite (`useCategoryFilter`) — #368
- Admin-Proxy-Anmeldung: Admins können über das Verwalten-Menü der Event-Detailseite Mitglieder anmelden, auch nach der Meldefrist und bei vergangenen, nicht aber bei abgesagten Events — als Sheet (`RegistrationMemberSheet`) in zwei Schritten: Mitgliedersuche (bereits Angemeldete und bei LADV Mitglieder ohne Startpass gesperrt), dann typ-spezifisches Formular mit der gemeinsamen Disziplinauswahl; „Zurück“ führt zur Suche. Reaktiviert abgemeldete Anmeldungen, bei LADV optional sofortiger LADV-Stand und Links zur LADV-Meldung — #118, #325

---

## Admin

- Verwaltung als vier Unterseiten, direkt aus dem Profil und am Desktop aus dem Benutzermenü: LADV-Todos (`/admin/ladv-todos`) und System (`/admin/system`) für Admins und Superuser, Mitglieder (`/admin/mitglieder`) und Versand (`/admin/versand`) nur für Superuser. Welche Rolle welche Adresse öffnen darf, steht in `shared/utils/admin-pages.ts`, die Middleware nutzt es. `/admin` und die alten Admin- und Superuser-Adressen leiten weiter (`routeRules`) — #408
- LADV-Todo-Liste: sortiert nach Meldefrist, gruppiert nach dringlich/normal — #20
- Anmeldungen-Sheet am LADV-Event: für Admins pro Person ein Icon („In LADV erledigt“ oder „LADV-Todo offen“), ohne Stand keins. Was zu tun ist, zeigt die Coach-Ansicht. Der Button „5 LADV-Todos offen“ darüber zeigt nur diese Personen. Ein Tipp auf die Person öffnet die Coach-Ansicht als Sheet darüber. Über die Zeile „LADV-Todos offen“ der Detailseite zeigt es nur Personen mit offenem Todo, aus allen Status — #117, #163, #323, #324, #405
- Coach-Ansicht zur LADV-Pflege (`RegistrationCoachSheet`, auch in `/admin/ladv-todos`): gemeinsame Disziplinauswahl mit LADV-Zustand je Zeile (gemeldet / anmelden / AK ändern / abmelden), LADV-Links, Status ändern, Stand setzen — #138, #324
- Profilbilder (unter `/admin/system`): Campai-Avatare über Browser-Proxy laden und in D1 cachen — #4
- Campai-Sync und LADV-Sync (unter `/admin/system`) manuell anstoßen, für Admins und Superuser
- Mitglieder-Listen-Endpoint `GET /api/admin/members` (admin-only, aktive Mitglieder mit Avatar-Flag) — #118

---

## Member-Sync

- Automatische Synchronisation aktiver Mitglieder von der Campai-API in die lokale `users`-Tabelle
- Läuft auf Prod jede Nacht (Cron-Worker, `POST /api/cron/sync-members`, Bearer-Token), sonst manuell unter `/admin/system` — #410
- Notbremse: Fehlen in Campai mehr als 10 % der aktiven Mitglieder, wird niemand deaktiviert, Anlegen und Aktualisieren laufen weiter. Der Cron-Endpunkt antwortet dann mit 500. Übergehen können sie nur Superuser im manuellen Sync, bis zur bestätigten Anzahl (`confirmedDeactivations`) — #410
- `avatarNeedsResync`-Flag: wird gesetzt wenn Campai-Avatar-URL sich ändert

---

## Superuser

- Seed-Endpunkte (`POST /api/superuser/seed`, `POST /api/cron/seed` mit Cron-Token) für Entwicklungs- und Preview-Daten, auf dem Live-Deployment serverseitig gesperrt (403) — #409
- Superuser-Aktionen unter `/admin/system`, für Admins unsichtbar: Seed (nicht auf Prod), Test-Push an alle, Kommentarbereiche für vorhandene Events — #408
- Mitglieder (`/admin/mitglieder`): Liste mit Filtern, Sortierung und Anmeldungen je Person

---

## Profil

- Profil (`/profil`) als Zeilen: Avatar, Name, E-Mail und Sparten, Admins und Superuser mit gelbem Ring und Rolle. Darunter Benachrichtigungen samt Zustand von Push auf diesem Gerät, Darstellung, App installieren (nicht in der installierten App), Verwaltung je Rolle, Campai-Raum für Fragen und Ausloggen; mobil dazu Website, Instagram und GitHub — #370
- Darstellung „System“, „Hell“ oder „Dunkel“ (Voreinstellung), dieselbe Auswahl in Profil und Benutzermenü (`AppColorModeSelect`) — #370

---

## Benachrichtigungen

- Zentrales Notification-System als Abstraktionsschicht zwischen Trigger und Zustellkanal — Epic #55
- DB-Tabellen: `notification_jobs`, `notification_deliveries`, `notification_preferences`, `push_subscriptions` — #56
- `notificationService.enqueue()` legt Jobs (`status='pending'`) in die D1-Queue — API-Handler blockieren nur für den INSERT (<50ms), Zustellung erfolgt asynchron
- Preference-Resolution (mandatory > user override > default) und Per-Delivery-Logging beim Versand — #57
- E-Mail-Templates für alle Notification-Typen in `app/emails/` — #58
- Event-typ-abhängige Labels ("Wettkampf"/"Training"/"Event") in E-Mail-Bodies, -Subjects und Push-Titeln via `getEventTypeLabel` / `getNewEventLabel` aus `shared/utils/registration.ts` — #161, #165
- Einstellungen unter `/profil/benachrichtigungen`: je Thema eine Zeile mit den aktiven Kanälen, die Schalter für Push und E-Mail liegen im Sheet und gelten sofort. Pflicht-Kanäle zeigen „Immer an“, Admins sehen zusätzlich „Für Admins“ samt „Späte Anmeldungen“. Zuordnung der Arten und alle Texte stehen in `shared/utils/notification-topics.ts`. Gespeichert wird je Schalter, bei einem Fehler springt nur er zurück (`useNotificationPreferences`) — #63, #140, #372
- Trigger zentral in `server/notifications/triggers.ts` (alle als `triggerXxxNotification`) — Endpoints rufen synchron awaited auf, damit der Job-INSERT in Cloudflare Workers nicht durch Response-Termination verloren geht — #133
- Verdrahtete Trigger in API-Handlern (legen jeweils einen Queue-Job an) — #64, #119, #129
  - N-01 LADV-Meldung bestätigt → Mitglied (mit lesbaren Disziplin-/AK-Labels)
  - N-02 LADV-Meldung zurückgezogen → Mitglied
  - N-03 Athlet storniert Anmeldung nach erfolgter LADV-Meldung → alle Admins (`athlete_canceled_after_ladv`) — #129
  - N-03b Athlet ändert Wunschstand nach erfolgter LADV-Meldung → alle Admins (`athlete_changed_after_ladv`)
  - N-04 Event abgesagt → alle aktiv Angemeldeten
  - N-05 Neues Event (manuell oder via LADV-Import) → alle aktiven Mitglieder
  - N-09 Anmeldebestätigung bei Anmeldung zu LADV-Wettkampf → Mitglied (`registration_confirmation`) — #129
  - Admin meldet Mitglied an (`admin_registered_member`) → Mitglied; bei sofortigem LADV-Stand stattdessen N-01; inkl. Admin-Name in E-Mail — #119, #129
  - Admin ändert Anmeldung eines Mitglieds (`admin_changed_member_registration`) → Mitglied; inkl. Admin-Name in E-Mail — #119, #129
  - `silent`-Flag in `PATCH /api/registrations/[id]`: unterdrückt die generische `admin_changed_member_registration`-Notification wenn der Aufrufer bereits eine spezifischere Notification verschickt hat — #140
  - Admin-E-Mails (`athlete_canceled_after_ladv`, `athlete_changed_after_ladv`, `reminder_deadline_admin`) verwenden "Liebe Coaches" als Anrede — #140
- Queue-Worker `processQueue()` versendet in Chunks: Beim ersten Lauf werden pro Job die Zustellungen (Empfänger × Kanal) als `pending` angelegt, jeder Lauf verschickt dann höchstens 50 davon mit max. 5 gleichzeitig (neueste Jobs zuerst). Fortschritt pro Zustellung (`pending → sent | failed | skipped`), Retry nur für fehlgeschlagene Zustellungen mit Exponential-Backoff (max. 3 Versuche), gesendete nie doppelt; 15 s Per-Send-Timeout, hängengebliebene Zustellungen (>5 min) gehen in den Retry. Admin-Retry setzt nur fehlgeschlagene Zustellungen zurück — #133, #281
- Cron-Endpoints (Bearer-Auth via `NUXT_CRON_TOKEN`, nur POST): — #65, #409
  - `POST /api/cron/process-notifications` — Queue abarbeiten (jede Minute)
  - `POST /api/cron/send-reminders` — N-06 (Meldefrist Athlet, 5 Tage, inkl. Wunsch-Disziplinen in der E-Mail), N-07 (Meldefrist Admin, 3 Tage), N-08 (Event in 2 Tagen) inkl. Deduplizierung über `notification_jobs` — #140
  - `POST /api/cron/cleanup-notifications` — löscht `done`-Jobs älter als 90 Tage (Deliveries via Cascade)
- Cron-Trigger via separaten Cloudflare-Worker (`cron-worker/`) — pingt die Nuxt-Cron-Endpoints gemäß Schedule (`* * * * *`, `0 7 * * *`, `0 1 * * *`, `0 2 * * 7`, `0 3 * * *`), weil Cloudflare Pages keine nativen Cron-Triggers hat
- Versand (`/admin/versand`, nur Superuser) — Liste aller Jobs mit Status-/Typ-Filtern, Paginierung, expandierbaren Delivery-Details und Retry-Button für `failed`-Jobs — #66

---

## PWA

- Installierbare PWA via `@vite-pwa/nuxt` (Manifest, Service Worker, Icons) — Voraussetzung für Web Push auf iOS — #59
- `injectManifest`-Strategie mit eigenem Service Worker (`app/service-worker/sw.ts`) — `push` + `notificationclick` + minimaler `precacheAndRoute` für Nuxt-Update-Manifest
- PWA-Icons (64/192/512, maskable 192/512, Apple-Touch-Icon 180) in `public/`
- Statusleiste in der Farbe der Kopfleiste: `theme-color` folgt der Darstellung (`#ffffff` hell, `#09090b` dunkel), auch beim Umschalten und bei „System“. Manifest: Theme-Color `#09090b`, Background `#18181b`, Display `standalone` — #343
- Jede Seite verlinkt das Manifest (`NuxtPwaManifest` in `app.vue`). Shortcuts: „Wettkämpfe“ (`/?art=wettkampf`) und „Meine Anmeldungen“ (`/anmeldungen`) — #345

---

## Push Notifications

- VAPID-basierter Push-Service via `@block65/webcrypto-web-push` (Cloudflare-Workers-kompatibel) — #60
- Subscription-API: `POST /api/push/subscribe` (Upsert), `DELETE /api/push/subscribe`, `GET /api/push/vapid-public-key`. Ein Gerät gehört höchstens einem Mitglied: Verbinden (auch beim Abgleich) entfernt die Einträge anderer für dasselbe Gerät, Abmelden nur den eigenen (`server/push/subscriptions.ts`) — #374
- Per-Endpoint-Zustellung mit automatischem Aufräumen abgelaufener Subscriptions (HTTP 410/404)
- Composable `usePushNotifications` mit Support-/Permission-/Subscription-/iOS-/PWA-Detection und subscribe/unsubscribe — #61
- Abgleich Browser-Push mit D1 auf `/profil/benachrichtigungen` (`reconcileWithServer`) — #109. Push je Thema ist unabhängig davon einstellbar — #372
- „Push auf diesem Gerät“ ganz oben auf `/profil/benachrichtigungen` (`PushDeviceRow.vue`): Schalter zum Ein- und Ausschalten, dazu je Zustand Text und nächster Schritt (`devicePushState` in `shared/utils/push-state.ts`). Der Zustand wird nach Fehlern und bei der Rückkehr in die App neu gelesen, antwortet der Service Worker nicht, gilt Push nach einer Frist als aus. Bewusstes Ausschalten schließt auch den Hinweis, Einschalten hebt das auf — #373
- Hinweis auf Push für nicht-abonnierte User als erste Zeile der Eventliste, mobil und am Desktop (`PushNotice`), dismiss-Persistenz via localStorage. Er erscheint auch auf iPhone und iPad ohne installierte App, andere Browser ohne Push sehen keinen (`needsPushNotice`). Die Zeile gibt es nur, wenn beim Aufbau der Liste feststeht, dass sie nötig ist; so springt nichts. — #341, #371, #405
- Push-Dialog (`PushModal.vue`) als `AppSheet`, Zurück schließt ihn. Drei Fälle: „Push aktivieren“ mit den Themen, „Erst die App installieren“ mit dem Weg zur Anleitung und „Push erlauben“ mit den Schritten für das eigene Gerät (`shared/utils/push-dialog.ts`). Lehnt man die Frage des Browsers ab, wechselt er zu „Push erlauben“, bei einem Fehler bleibt er mit Meldung offen — #346, #371
- Test-Push-Endpoint `POST /api/superuser/test-push` (unter `/admin/system`, mit Rückfrage; sendet an alle Mitglieder mit verbundenem Gerät)
