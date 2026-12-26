# Domain-Kontext

Geteilte Sprache für Architektur-Entscheidungen und Code-Reviews. Wenn ein Term hier nicht steht, gehört er entweder noch nicht zur Domäne — oder wir müssen ihn schärfen und ergänzen.

## Deployment-Environment

**Live-Deployment** *(`isLive`)* — das Cloudflare-Pages-Deployment der `main`-Branch, also die produktive Live-URL. Diskriminiert Verhalten, das gegen echte Nutzerdaten wirkt (z. B. destruktive Superuser-Aktionen wie DB-Seed). Erkannt anhand von `CF_PAGES_BRANCH === 'main'`. Alles andere (lokal, Preview-Branches) ist **nicht live** — dort sind solche Aktionen erlaubt.

Bewusst nicht „Production": `process.env.NODE_ENV === 'production'` gilt auch für Preview-Builds und meint den Build-Modus, nicht das Deployment-Target.

## Mitgliedschaft

**Mitglied** *(`User`)* — eine Person, deren Stammdaten per Campai-Sync (`runSyncMembers`) in die `users`-Tabelle gespiegelt werden. Campai ist die Wahrheitsquelle; die App legt selbst keine Mitglieder an.

**Mitgliedsstatus** *(`membershipStatus`)* — diskriminiert, ob ein Mitglied aktuell zum Verein gehört. Zwei Werte: `active`, `inactive`. Wird ausschließlich vom Campai-Sync gesetzt; neu angelegte Rows starten auf `inactive`.

**Aktives Mitglied** — ein Mitglied, das der Campai-Sync in der Aktiv-Liste von Campai gefunden und seitdem nicht deaktiviert hat. Meist stand es auch beim letzten Sync darin. Hat dabei die **Notbremse** gegriffen, bleibt es aktiv, obwohl es fehlt.

**Inaktives Mitglied** — ein Mitglied, das der Campai-Sync deaktiviert hat, weil es *nicht* mehr in der Aktiv-Liste stand (Vereinsaustritt o. ä.). Zwei harte Domain-Konsequenzen: kein App-Zugang (der Login wird abgewiesen) und keinerlei Notifications — weder E-Mail noch Push. Das „keine Notifications"-Versprechen gilt ausnahmslos für jeden Notification-Typ, auch admin-gerichtete. Wird ein Mitglied später wieder aktiv, laufen Zugang und Notifications automatisch erneut an — es gibt keinen separaten Reaktivierungs-Schritt.

**Notbremse** — Schutz im Campai-Sync vor einer unvollständigen Aktiv-Liste: Fehlen darin mehr als 10 % der aktiven Mitglieder, deaktiviert der Sync niemanden. Anlegen und Aktualisieren laufen weiter. Nur Superuser können sie übergehen, bis zu der Anzahl, die sie bestätigt haben. Liefert Campai gar keine Mitglieder, ändert der Sync nichts, das lässt sich nicht übergehen.

## Rollen und Rechte

**Rolle** *(`ClubRole`)* — Aufgabe eines Mitglieds im Verein: **Coach** oder **Vorstand**. Jemand kann keine, eine oder beide haben. Wer keine hat, ist nur Mitglied.
_Avoid_: „Admin“ als Rolle, die gibt es nicht mehr.

**Coach** *(`coach`)* — kümmert sich um das Melden: meldet Mitglieder an, pflegt den **LADV-Stand** und legt die **Priorität** fest.

**Vorstand** *(`board`)* — spricht für den Verein: schreibt **Ankündigungen**, löscht fremde Beiträge und Kommentare und sieht die Mitgliederliste.

**Recht** *(`Permission`)* — eine einzelne Erlaubnis, etwa „Orte pflegen“. Rechte hängen an Rollen, nie an einzelnen Personen.

**Superuser** — betreibt die App. Hat immer alle Rechte, aber deshalb keine Rolle: Nachrichten für Coaches bekommt er nur, wenn er auch Coach ist. Ist in der App nicht vergebbar. Für alle anderen steht an seinem Namen „Admin“.
_Avoid_: „Superuser“ user-facing.

**Zuweisung von Hand** *(`rolesOverride`)* — vom Superuser festgelegte Rollen eines Mitglieds. Sie ersetzt die Rollen, die sich aus den Campai-Sektionen ergeben, auch wenn sie leer ist („nur Mitglied“). Der Campai-Sync ändert sie nicht. Sie gilt, bis der Superuser sie zurücknimmt. Am Zugang ändert sie nichts: Ein **inaktives Mitglied** kommt auch mit Rolle nicht in die App.

## Event-Typ

**Event-Typ** *(`EventType`)* — diskriminiert Domain-Verhalten und UI-Form eines Events. Heute fünf Werte: `ladv`, `ladv_external`, `competition`, `training`, `social`.

**Event-Art** *(`EventCategory`)* — fasst Event-Typen für Anzeige und Filter zusammen. Drei Werte: **Wettkampf** (`ladv`, `ladv_external`, `competition`), **Training** (`training`), **Social** (`social`). Jeder Event-Typ gehört zu genau einer Art. In der UI kurz „Art“.
_Avoid_: „Kategorie“; „Typ“, wenn die Art gemeint ist.

**Priorität** *(`priority`)* — A, B oder C bei einem Wettkampf. Legt der Coach für den Verein fest.

**Untergrund** *(`raceType`)* — worauf ein Wettkampf gelaufen wird: Bahn, Straße oder Trail.
_Avoid_: „Rennart“ („Art“ meint die Event-Art), „Strecke“ und „Streckentyp“ (klingen nach Distanz, die gehört zur **Disziplin**).

**Internes Event** — ein Event, dessen Seite nur Mitglieder sehen: Training und Social. In der öffentlichen Eventliste fehlt es. Seine **Link-Vorschau** ist trotzdem für jeden abrufbar.
_Avoid_: „privates Event“, „geschütztes Event“ (die Adresse ist erratbar).

**Link-Vorschau** — was ein Messenger wie WhatsApp zu einem geteilten Link zeigt: Bild, Titel und Beschreibung. Bei internen Events verrät sie nur Event-Art, Name, Datum, Absage und Ort, bei Socials auch den Ort nicht: Er kann eine Privatadresse sein.
_Avoid_: „OG-Image“ in Texten für Mitglieder.

**Event-Typ-Capabilities** — der SSOT für *was ein Event-Typ kann/braucht*. Lebt in `shared/utils/event/event-types/capabilities.ts` als `Record<EventType, EventTypeCapabilities>`. Felder:

- `source` — Stammdaten kommen `'manual'` (vom Mitglied angelegt) oder `'ladv'` (per LADV-Sync gepflegt).
- `category` — die **Event-Art**.
- `isPubliclyVisible` — sichtbar ohne Login. Sonst ist es ein **internes Event**.
- `isLocationPublic` — der Ort darf in die **Link-Vorschau**.
- `hasCompetitionMetadata` — `registrationDeadline`, `raceType`, `championshipType` und `priority` werden gepflegt.
- `hasWishDisciplines` — Athlet pflegt **Wunschstand**.
- `hasLadvStandManagement` — Coach pflegt **LADV-Stand** (Coach-Ansicht, Stand-Harmonisierung, Mitteilungen zur LADV-Meldung). Impliziert `hasWishDisciplines` *und* `source === 'ladv'`.
- `status` — Lifecycle: `initial`, `validNext`.
- `showsRegistrationDeadline` — Frist wird in der UI angezeigt.
- `enforcesDeadline` — Frist ist ein harter Cutoff für den Aktor **Self**. Impliziert `showsRegistrationDeadline`.
- `requiresExternalRegistration` — Teilnehmer melden sich selbst beim externen Veranstalter an.
- `label`, `newLabel`, `grammaticalGender` — Anzeige-Strings samt Genus für den Artikel.

Regeln, die *nicht* in den Caps liegen (universell, im Helper):
- Admin-Aktor umgeht jede Deadline (`isDeadlineEnforcedFor` in `server/registration/rules.ts`).
- `cancel` wird nie durch die Deadline geblockt (wohl aber durch die **Anmelde-Sperre**, siehe *Aktor (Anmeldung)*).
- `change-wish` wird nur enforced, wenn der Typ `hasWishDisciplines` hat.

Neuer Event-Typ = **ein Eintrag** in der Tabelle. UI- und Server-Branches lesen aus den Caps.

## Disziplin & Altersklasse

**Disziplin** *(`discipline`, LADV: `disziplinNew`)* — eine leichtathletische Wettkampf-Disziplin (z. B. 100m, Weitsprung), identifiziert über einen LADV-Disziplin-Code.

**LADV-Altersklasse** *(`ageClass`, LADV: `klasseNew`)* — die Wettkampf-Altersklasse eines Athleten (z. B. `M40`, `WJU20`), bestimmt aus Geburtsjahr, Geschlecht und Wettkampfjahr. Stichtag ist der 31.12. des Wettkampfjahres — *nicht* das aktuelle Alter. Berechnung: `shared/utils/ladv/ladv-age-class.ts:getLadvAgeClass`.

Ein **Wunschstand**- bzw. **LADV-Stand**-Eintrag ist genau ein Paar `(Disziplin, Altersklasse)`. Eine LADV-Ausschreibung bietet pro Disziplin nur eine Teilmenge aller Altersklassen an — die berechnete AK ist daher nicht immer wählbar. Masters-Athleten (35+) dürfen ersatzweise in der offenen Hauptklasse (`M`/`W`) starten, wenn ihre Masters-Klasse nicht angeboten wird (`shared/utils/ladv/ladv-age-class.ts:pickAgeClass`).

## Anmeldung

**Anmeldung** *(`registration`)* — die Bindung eines Mitglieds an ein Event. Genau eine Anmeldung pro `(eventId, userId)`. Eine stornierte Anmeldung wird bei Wieder-Anmeldung **reaktiviert**, nicht neu angelegt.

**Lifecycle-Status** — abhängig vom Event-Typ (`shared/utils/registration/registration.ts:getValidNextStatuses`):
- `ladv`: `registered ↔ canceled`
- `competition`: `registered ↔ maybe ↔ no`
- `training` / `social`: `yes ↔ maybe ↔ no`

**Gültige Anmeldung** — Status `registered`, `yes` oder `maybe` (`VALID_REGISTRATION_STATUSES`), auch bei vergangenen Events. Nur diese zählen in der Mitglieder-Liste.

Initialer Status pro Typ (`getInitialStatus`): `ladv`/`competition` → `registered`, sonst → `yes`.

**Zusage** — eine Anmeldung mit dem Status `yes` („Ja“) oder `registered` („Angemeldet“). `maybe` ist keine. Sie gilt ab dem letzten Wechsel in diesen Status: Wer ab- und wieder zusagt, sagt neu zu. Wer sie eingetragen hat, Mitglied oder Admin, macht keinen Unterschied.

**Wunschstand** *(`wishDisciplines`)* — Liste der Disziplinen + Altersklassen, die der Athlet zu starten wünscht. Nur bei `ladv` befüllt. **Wird nur vom Athleten direkt gepflegt** (oder indirekt vom Coach über LADV-Stand-Harmonisierung, siehe unten).

**LADV-Stand** *(`ladvDisciplines`)* — Liste der Disziplinen, die tatsächlich an LADV gemeldet sind. `null` = nichts gemeldet (oder LADV-Abmeldung erfolgt). **Wird ausschließlich vom Coach gepflegt** — entweder direkt (Coach-Ansicht) oder beim Admin-Anmelden via `setLadvStandImmediately`.

**Stand-Harmonisierung** — wenn der Coach einen `ladvDisciplines`-Stand mit Disziplinen setzt, wird gleichzeitig `wishDisciplines := ladvDisciplines`. Damit endet jede Coach-Aktion in einem konsistenten Zustand (Wunsch = Stand), auch wenn sich der LADV-Stand selbst nicht ändert. Wird der Stand auf `null` gesetzt (LADV-Abmeldung), bleibt `wishDisciplines` unverändert.

**Wunsch-Stand-Diff** — die Differenz zwischen `wishDisciplines` und `ladvDisciplines` (`shared/utils/ladv/ladv-diff.ts:diffLadvRegistration`). Ein Diff-Eintrag plus der Cancel-Fall (storniert, aber `ladvDisciplines` nicht leer) ist ein **LADV-Todo** (`LadvTodo`, ermittelt von `ladvTodo` in derselben Datei) — die Arbeits-Einheit für den Coach. Umgangssprachlich auch „Admin-Todo". Surfaces an mehreren Stellen (LADV-Todos in der Verwaltung, Profil, Coach-Ansicht, Event-Detailseite, Eventliste).

**LADV-Meldestatus** — was ein Mitglied über seine eigene Anmeldung bei LADV wissen muss: gemeldet, noch nicht gemeldet, Änderung offen oder Abmeldung offen. Ergibt sich aus dem Vergleich von **Wunschstand** und **LADV-Stand**.
_Avoid_: „LADV-Stand“, wenn der Vergleich gemeint ist.

**Meldeliste** — die LADV-seitige Übersicht aller Meldungen für einen Wettkampf (`ladv.de/meldung/anmeldungen/{ladvId}`). Externe Seite, öffnet im neuen Tab. Nur relevant für Events mit `ladvId`.
_Avoid_: „Anmeldeliste" — das ist die BTC-app-interne Teilnehmerliste (`RegistrationListSheet`), ein anderes Konzept.

## Event-Lifecycle

**Event-Cancel** *(`cancelledAt`)* — Soft-Cancel: das Event bleibt in der Datenbank, aber ist als "abgesagt" markiert. Bestehende Anmeldungen bleiben erhalten (für Audit/Historie). Idempotent: ein bereits gecanceltes Event nochmal canceln ist ein No-Op (kein DB-Write, keine erneute Notification). Löst `event_canceled` an alle `registered`/`yes`/`maybe`-Angemeldeten aus, bei einem **vergangenen Event** an niemanden, wie bei der Terminänderung. Beim Cancel kann ein Admin/Self-Aktor optional einen frei formulierten **Absage-Grund** (`cancelReason`) mitgeben. Eine Absage durch den LADV-Sync kommt immer ohne Grund.

**Absage-Grund** *(`cancelReason`)* — warum ein Event abgesagt ist, als freier Text und für alle sichtbar, die das Event sehen. Solange es abgesagt ist, lässt er sich ergänzen, ändern und entfernen, auch bei Absagen durch den LADV-Sync. Das benachrichtigt niemanden. Mit der Reaktivierung entfällt er.

**Event-Reaktivierung** *(`uncancel`)* — Aufhebung des Cancel-Status (`cancelledAt := null`). Idempotent: ein nicht-gecanceltes Event reaktivieren ist ein No-Op. Löst `event_uncanceled`-Notification an alle aktuell `registered`/`yes`/`maybe`-Angemeldeten aus, bei einem **vergangenen Event** an niemanden. Immer menschlich ausgelöst (Self oder Admin) — kein System-Pfad.

**Event-Löschung** *(`delete`)* — Hard-Delete aus der Datenbank, inklusive aller Anmeldungen via FK-Cascade. Im HTTP-Layer auf Superuser beschränkt (Recht `events.delete`). Nicht idempotent: bereits gelöschtes Event → `event_not_found`.

**Mehrtägiges Event** *(`endDate` ist gesetzt)* — ein Event mit einem letzten Tag nach dem ersten. Es hat keine Uhrzeiten: Ein Event hat entweder Uhrzeiten oder einen letzten Tag, nie beides. Ein eintägiges Event endet immer am selben Kalendertag.

**Vergangenes Event** — ein Event, dessen Datum vor dem heutigen Kalendertag liegt (Berliner Zeit); bei einem mehrtägigen Event zählt der letzte Tag. Am Event-Tag selbst ist es noch nicht vergangen, ein Event ohne Datum nie. Wird aus dem Datum abgeleitet, nicht gespeichert. Niemand kann ein Event in die Vergangenheit legen, weder beim Erstellen noch beim Import oder Verschieben; nur der LADV-Sync übernimmt auch ein vergangenes Datum.

## Ort

**Ort** *(`location`)* — wo ein Event stattfindet, als freier Text. Er kann einmalig sein oder den Namen eines festen Orts tragen.

**Fester Ort** — ein Ort, den der Verein immer wieder nutzt und den Coaches und Vorstand pflegen: Name, dazu optional eine Adresse und ein Google-Maps-Link. Er gehört zu jedem von Hand angelegten Event, dessen Ort so heißt wie er. Orte aus LADV sind nie feste Orte.
_Avoid_: „fester Ort“ user-facing, dort heißt es nur „Ort“.

## Aktor (Event)


**Event-Aktor** — wer eine Event-Operation auslöst. Drei Arten; der Typ `EventActor` kennt nur die beiden menschlichen, **System** hat einen eigenen Weg (`applyLadvSync`):

- **Self** — ein authentifiziertes Mitglied, das nur eigene Events (`createdBy === userId`) modifizieren darf.
- **Admin** — Coach, Vorstand oder Superuser, der jedes Event modifizieren darf.
- **System** — kein Mensch hat ausgelöst; der Auslöser ist ein automatischer Prozess (heute: LADV-Sync, sowohl Cron-Loop als auch manueller Admin-Re-Sync `/api/events/:id/sync`). LADV ist in diesem Fall die Wahrheitsquelle; der konkrete Trigger ist irrelevant für Merge-Regeln und Notification-Adressaten.

„Admin“ ist hier nur die Art des Aktors, keine **Rolle**. Wer als Admin handelt, entscheiden die Rechte.

**Aktor-spezifische Regeln im Event-Modul:**
- **Erstellen** — jeder authentifizierte Aktor (nur Self/Admin; System legt keine Events an).
- **Patch / Cancel / Uncancel** — Self nur eigene (`createdBy === userId`), Admin alle. Zentrale Regel: `canModifyEvent(actor, dbEvent)`. System wirkt nur via `applyLadvSync` — separater Pfad ohne Permission-Check.
- **Delete** — Domain-seitig nur Admin (`canDeleteEvent`); dass nur Superuser löschen, enforced der HTTP-Layer (Recht `events.delete`).
- **Priority setzen** — nur Coaches und Superuser, nicht der Vorstand, und nur bei Event-Typen mit `hasCompetitionMetadata`. Regel: `canSetPriority(actor, eventType)`.

**System-Aktor in Notifications:** Wird die Notification durch einen System-Pfad ausgelöst, ist `actorUserId === null` im Notification-Job. Die Konvention gilt für Notification-Typen mit `actor: 'optional'` und einem System-Pfad: `event_changed` und `event_canceled`. Email-Templates müssen den null-Fall explizit behandeln (z. B. *„Laut LADV wurde X abgesagt."*) — kein generischer Admin-Fallback. `event_uncanceled` ist hingegen `actor: 'required'` — kein System-Pfad kann uncancel auslösen. `urgent_ladv_todo` ist `optional`, weil die Person schon im Payload steht, auch wenn ihr Konto gelöscht ist. Reminder-Notifications (`actor: 'none'`) sind eine andere Kategorie: für sie existiert das Aktor-Konzept überhaupt nicht.

## Aktor (Anmeldung)

**Aktor** *(`actor`)* — wer eine Anmelde-Operation auslöst. Zwei Arten:

- **Self** — das Mitglied selbst handelt an seiner eigenen Anmeldung.
- **Admin** — Coach oder Superuser handelt im Auftrag eines anderen Mitglieds (Admin-Anmeldung, Coach-Ansicht, Status-Korrektur).

Das Anmelde-Modul kennt nur diese zwei Arten — kein **System**-Aktor: Anmeldungen werden immer von Menschen ausgelöst, LADV-Sync rührt das Anmeldungs-Aggregat nicht an. Der Vorstand ist hier **Self**: Er verwaltet keine fremden Anmeldungen.

**Aktor-spezifische Regeln im Anmelde-Modul:**
- **Deadline-Bypass** — Admin darf nach abgelaufener Meldefrist anmelden/ändern. Self nicht.
- **Anmelde-Sperre** — bei einem **vergangenen** oder abgesagten Event kann Self an der eigenen Anmeldung nichts mehr ändern: anmelden, Status (auch abmelden), Wunschstand, Notiz. Admin darf bei einem vergangenen Event weiter anmelden und korrigieren; bei einem abgesagten Event bestehende Anmeldungen korrigieren, aber niemanden neu anmelden und niemanden reaktivieren. Kommentare sind nicht betroffen.
- **Startpass-Pflicht** — bei `ladv` ist ein gültiger LADV-Startpass für *jede* Anmeldung erforderlich, auch für jede **Reaktivierung**, egal ob Self oder Admin.
- **Wunschstand pflegen** — nur Self.
- **LADV-Stand pflegen** — nur Admin.
- **Status / Notes ändern** — Self nur eigene; Admin auch fremde.
- **Reaktivierung** — beide Aktoren; eine stornierte Anmeldung wird bei Wieder-Anmeldung wiederbelebt, nicht doppelt angelegt. Sie gilt auf jedem Weg als neue Anmeldung: nur mit Startpass (bei `ladv`), durch Admin nur für ein **aktives Mitglied**, nie bei einem abgesagten Event.

## Notification-Effekte

Operationen am Anmeldungs-Aggregat lösen Notifications aus. Meldet sich ein Mitglied selbst an, bekommt es keine: Das wäre die **eigene Aktion**.

- **`admin_registered_member`** — Admin trägt ein Mitglied ein → Mitteilung an Mitglied: angemeldet, „Vielleicht“ oder „Nein“.
- **`ladv_registered`** — Coach ändert den LADV-Stand, danach ist etwas gemeldet → Mitteilung an Mitglied (beim Admin-Anmelden mit `setLadvStandImmediately` immer).
- **`ladv_canceled`** — Coach nimmt einen vorhandenen LADV-Stand zurück → Mitteilung an Mitglied.
- **`urgent_ladv_todo`** — ein Mitglied ändert die eigene Anmeldung und dadurch entsteht ein **eiliges LADV-Todo** → Coaches.
- **`admin_changed_member_registration`** — Admin ändert Status oder Notiz eines fremden Mitglieds, der LADV-Stand bleibt dabei gleich.

Speichert der Coach die Coach-Ansicht, geht höchstens eine Mitteilung an das Mitglied: die zum LADV-Stand, sonst die zum Status, ohne Änderung keine. Ändert sich beides, nennt die eine Mitteilung beides, etwa „abgemeldet und LADV-Meldung zurückgezogen“. Die Reihenfolge der Disziplinen zählt nicht als Änderung, und „nichts gemeldet“ bleibt „nichts gemeldet“.

Jede Mitteilung an das Mitglied sagt, welcher Coach was getan hat (`coachAction`).

Liegt im Anmelde-Modul, nicht in den Handlern.

## Versand

**Versand** *(`notificationJob`)* — eine ausgelöste Benachrichtigung samt allen Empfängern, etwa „Neuer Wettkampf“ an 24 Mitglieder. Besteht aus 0..n **Zustellungen**.

**Eigene Aktion** — niemand wird über etwas benachrichtigt, das er selbst ausgelöst hat. Wer auslöst, fällt für jede Art aus den Empfängern, auch als einer von vielen: Sagt ein Mitglied sein Event ab, erfahren es die anderen Angemeldeten. Bleibt niemand übrig, entsteht kein Versand. Löst ein **System-Aktor** aus, hat es niemand selbst getan, und alle bekommen die Nachricht.

**Meldeschluss-Erinnerung** *(`reminder_deadline_athlete`)* — fragt 7 Tage vor Meldeschluss alle Angemeldeten, ob sie wirklich starten. Nur bei Events mit `hasLadvStandManagement`: Dort meldet der Coach, und der Verein zahlt das Startgeld nach dem Meldeschluss auch ohne Start.

**Start-Erinnerung** *(`reminder_event`)* — geht 2 Tage vor dem ersten Tag eines Wettkampfs an alle mit Status `registered`, nicht an `maybe`. Gilt für alle Event-Typen der Event-Art Wettkampf, nicht für Trainings und Socials. Verschiebt sich das Event nach der Erinnerung, kommt zum neuen Termin noch eine. Dasselbe gilt für die **Meldeschluss-Erinnerung** und den Meldeschluss.

**Neues Event** *(`new_competition`, `new_training`, `new_social`)* — geht sofort an alle Mitglieder, wenn jemand ein Event anlegt oder aus LADV importiert, nur als Push. Je **Event-Art** eine eigene Art mit eigenem **Thema**. Bis Dezember 2026 war es eine einzige (`new_event`): Was ein Mitglied dort eingestellt hat, gilt für alle drei weiter, je Kanal, bis es dort selbst wählt.

**Wochenübersicht** *(`weekly_overview`)* — sonntags eine E-Mail mit den Events, die seit der letzten Übersicht angelegt wurden, beim ersten Mal in den letzten 7 Tagen. Abgesagte, vergangene und selbst angelegte fehlen. Der E-Mail-Schalter bei „Neue Wettkämpfe“, „Neue Trainings“ und „Neue Socials“ bestimmt, welche **Event-Arten** darin stehen. Ohne **eigene Wahl** ist er an für Mitglieder ohne Push-Gerät, die schon einmal eingeloggt waren. Bleibt für jemanden kein Event übrig, bekommt er keine E-Mail. Höchstens ein **Versand** je Kalendertag.
_Avoid_: „Newsletter“, „Digest“.

**Tägliche LADV-Todos** *(`daily_ladv_todos`)* — jeden Morgen eine Nachricht an alle Coaches mit den **LADV-Todos**, deren Meldeschluss höchstens 5 Tage entfernt ist, nach Wettkampf gruppiert. Todos mit abgelaufenem Meldeschluss stehen in einem eigenen Abschnitt, lösen allein aber keine Nachricht aus. Vom Rest steht nur die Anzahl darin. Abgesagte und **vergangene Events** zählen nicht, **inaktive Mitglieder** nur, wenn eine alte Meldung zurückzuziehen ist. Höchstens ein **Versand** je Kalendertag. Ohne **eigene Wahl** nur per E-Mail.

**Eiliges LADV-Todo** *(`urgent_ladv_todo`)* — geht sofort an alle Coaches, wenn ein Mitglied die eigene Anmeldung ändert (anmelden, reaktivieren, abmelden, Disziplinen), danach ein **LADV-Todo** offen ist und vorher nicht dasselbe zu tun war. Nur in den letzten 3 Tagen vor Meldeschluss, am Tag selbst und danach bis zum Event, nicht bei abgesagten und **vergangenen Events**. Sagt, wer es ist und ob nachzumelden, abzumelden oder die Meldung zu ändern ist. Was jemand als Coach einträgt, löst nichts aus. Ändert ein Coach als Mitglied die eigene Anmeldung, erfahren es die anderen Coaches.
_Avoid_: „späte Anmeldung“, „Wunschstand geändert“, „Stornierung nach LADV-Meldung“ (**entfallene Arten**).

**Entfallene Art** *(`RetiredNotificationType`)* — eine Art von Benachrichtigung, die es nicht mehr gibt, etwa die Anmeldebestätigung. Alte Versände bleiben in der Verwaltung lesbar, verschickt wird nichts mehr: Was noch wartet oder erneut gestartet wird, endet ohne **Zustellung** und ohne Fehler.

**Zustellung** *(`notificationDelivery`)* — ein Versand an genau einen Empfänger auf genau einem Kanal (Push oder E-Mail). Wer beides bekommt, hat zwei Zustellungen; Empfänger zählt man deshalb nach Personen, nicht nach Zustellungen. **Übersprungen** *(`skipped`)* ist sie, wenn das Mitglied inzwischen inaktiv ist, kein Push-Gerät mehr erreichbar war oder die Art **entfallen** ist. Das ist kein Fehler.

## Benachrichtigungs-Einstellungen

**Thema** — eine oder mehrere Arten von Benachrichtigungen, die ein Mitglied gemeinsam je Kanal (Push, E-Mail) ein- oder ausschaltet, etwa „Absagen und Terminänderungen“. Jede Art gehört zu genau einem Thema, nur die **Wochenübersicht** richtet sich nach den dreien für neue Events. Die Einstellung gilt für das Mitglied, auf allen Geräten.
_Avoid_: „Kategorie“; „Thema“ user-facing, dort steht nur der Name des Themas.

**Stufe** *(`level`)* — wie wichtig eine Art von Benachrichtigung ist. Aus ihr folgen die Kanäle (ADR-0010). Alle Arten eines Themas haben dieselbe Stufe. Eine Art kann einen Kanal auch ganz weglassen, dann fehlt er in den Einstellungen. Neue Events gibt es einzeln nur als Push, E-Mail meint dort die **Wochenübersicht**.
- **Wichtig** *(`important`)* — E-Mail immer, Push dazu. Etwa Ankündigungen, Absagen, Terminänderungen, Meldeschluss, **eilige LADV-Todos**.
- **Persönlich** *(`personal`)* — Push, ohne Push-Gerät stattdessen E-Mail. Etwa die LADV-Meldung oder die Start-Erinnerung.
- **Nebenbei** *(`casual`)* — nur Push, E-Mail lässt sich zuschalten. Etwa Kommentare. Ausnahmen: die **Wochenübersicht** und die **täglichen LADV-Todos**, die ohne eigene Wahl per E-Mail statt per Push kommen.
_Avoid_: „Stufe“ und ihre Namen user-facing. Einzige Ausnahme: „Persönliche Nachrichten“ beim Verbinden eines Geräts, mit Beispiel.

**Eigene Wahl** — ein Kanal eines Themas, den das Mitglied selbst umgelegt hat. Nur sie wird gespeichert, und sie gilt unabhängig davon, welche Geräte verbunden sind. Alles andere folgt der Stufe.

**Ersatz für Push** *(`replacesPush`)* — E-Mail bei Stufe Persönlich oder als **Wochenübersicht**, die nur an ist, weil das Mitglied kein Gerät mit Push verbunden hat. Es zählt, ob es ein Gerät gibt, nicht ob Push für das Thema an ist. Stellt sich erst beim Senden heraus, dass keines mehr erreichbar ist, kommt bei Stufe Persönlich die E-Mail im selben **Versand** nach.

**Pflicht-Kanal** — ein Kanal, der sich für ein Thema nicht abschalten lässt: E-Mail bei Stufe Wichtig. Push ist nie Pflicht.

**Push auf diesem Gerät** — ob ein Gerät überhaupt Push-Nachrichten empfängt, unabhängig von den Themen. Ein Gerät gehört dabei höchstens einem Mitglied: dem, das es zuletzt verbunden hat.

## Kalender-Abo

**Kalender-Abo** — der persönliche Kalender eines Mitglieds, den es über einen geheimen Link in seiner Kalender-App abonniert. Er zeigt Events, ändert aber nichts in der App. Jedes Mitglied hat höchstens eines. Mit dem Ende der Mitgliedschaft wird es leer, nach einer Rückkehr füllt es sich wieder.
_Avoid_: „Abo“ allein, siehe Flagged ambiguities.

**Kalender-Auswahl** — welche Events einer **Event-Art** ins Kalender-Abo kommen: alle, **Zusagen** und „Vielleicht“, nur Zusagen oder keine. Unabhängig davon belegen Zusagen die Zeit als „beschäftigt“, außer das Mitglied schaltet das ab.

## Installierte App

**Installierte App** — die zum Home-Bildschirm hinzugefügte, im Standalone-Modus laufende Variante von Berlin Track Club (technisch eine PWA). Nutzerseitig heißt sie immer „App" bzw. „installierte App" — der Begriff „PWA" erscheint nie in der UI.
_Avoid_: „PWA" user-facing.

Auf iOS sind Web-Push-Benachrichtigungen nur in der installierten App möglich, nicht im Safari-Tab. Daher gilt für iOS-Geräte ohne installierte App: erst installieren, dann Push (`needsInstallFirst`). Auf Android und Desktop funktioniert Push auch im Browser-Tab.

## Beiträge & Kommentare

> Vereinsinterner Diskussionsbereich, im UI **„Beiträge"**, löst die Campai-„Räume" ab. Komplett login-pflichtig — nicht an `Event.isPubliclyVisible` gekoppelt.

**Thread** — technischer Oberbegriff für die Einheit, an der ein **Kommentar**-Stream hängt; liegt in genau einem **Raum**. Zwei Arten, diskriminiert über `eventId`: **Event-Thread** und **Beitrag**.
_Avoid_: „Thread" user-facing — dort heißt es **Beitrag** bzw. **Kommentare**.

**Beitrag** — ein Thread ohne Event-Bezug (`eventId` null). Von einem Mitglied manuell angelegt, mit frei gewähltem Titel und Markdown-Body. Der Body ist Teil des Beitrags, *kein* **Kommentar** — ihn zu löschen heißt, den ganzen Beitrag (soft) zu löschen. Hat eine eigene Detailseite. Bearbeiten darf ihn nur der Autor, löschen der Autor oder der Vorstand; für eine **Ankündigung** gilt eine Ausnahme.
_Avoid_: „Diskussion", „Diskussions-Thread", „Posting".

**Ankündigung** — ein Beitrag im Raum **Ankündigungen**. Sie spricht für den Verein, nicht nur für ihren Autor: Deshalb darf der ganze Vorstand sie bearbeiten, auch wenn jemand anders sie geschrieben hat.

**Entwurf** — ein angefangener, noch nicht veröffentlichter Beitrag, ein noch nicht erstelltes Event oder eine noch nicht gespeicherte Änderung an einem von beiden. Er liegt nur auf dem Gerät, auf dem er geschrieben wurde, und gehört dem Mitglied, das ihn schrieb.

**Event-Thread** — ein Thread mit Event-Bezug (`eventId` gesetzt). Entsteht automatisch bei Event-Anlage, hat keinen eigenen Body, der Titel ist der Event-Name. Die Event-Detailseite zeigt nur eine Vorschau; der ganze Thread hat eine eigene Ansicht unterhalb des Events (ADR 0008). Die Kommentare gehören zum Event: In der Beitrags-Liste erscheint ein Event-Thread nur als erkennbarer *Verweis* auf das Event, nicht als eigener Beitrag, und nur, solange er nicht gelöschte Kommentare hat.

**Kommentar** — eine Wortmeldung innerhalb eines Threads (Markdown). Soft-Delete mit Tombstone (Body bleibt, UI zeigt „Kommentar gelöscht").

**Antwort** — ein Kommentar, der sich auf genau einen anderen Kommentar desselben Threads bezieht und ihn als **Zitat** zeigt. Sie steht wie jeder Kommentar an ihrer zeitlichen Stelle.
_Avoid_: „Antwort“ für jeden beliebigen Kommentar.

**Zitat** — der Verweis einer Antwort auf ihren Bezugskommentar. Es zeigt immer dessen aktuellen Stand, auch nach Bearbeiten oder Löschen.

**Reaktion** — ein Emoji, das ein Mitglied an einen Kommentar setzt. Ein Mitglied kann mehrere verschiedene vergeben, jedes höchstens einmal. Sie ist kein Kommentar: Sie zählt nicht mit, benachrichtigt niemanden und ändert die **Letzte Aktivität** nicht.

**Letzte Aktivität** — Zeitpunkt des neuesten nicht gelöschten Kommentars eines Threads, ohne Kommentare der seiner Anlage. Bestimmt Reihenfolge und Zeitangabe in der Beitrags-Liste. Bearbeiten und Anheften ändern sie nicht; wird der neueste Kommentar gelöscht, fällt sie auf den davor zurück.

**Bearbeitet** *(`editedAt`)* — ein Kommentar gilt als bearbeitet, wenn sein **Body** nach dem Anlegen geändert wurde. Rein der Body-Edit zählt, nicht Anheften, Löschen oder sonstige Berührungen der Row. Davon getrennt ist `updatedAt` („Row zuletzt berührt"): das hebt *jede* Mutation an und dient allein dem Live-Abgleich offener Tabs (Polling-Delta), nie der UI-Anzeige. Ein Beitrag gilt ebenso als bearbeitet, wenn sein Titel oder Body nach dem Anlegen geändert wurde.
_Avoid_: `updatedAt` als „bearbeitet"-Signal lesen — dafür ist `editedAt` da.

**Angehefteter Kommentar** — der eine im Thread hervorgehobene Kommentar (höchstens einer pro Thread), gesetzt durch einen Coach, den Vorstand oder den Autor des Threads. Wird ein anderer angeheftet, ersetzt er den bisherigen. Erscheint zusätzlich oben im Thread und in der Vorschau auf der Event-Detailseite. Pin- und Unpin-Wechsel propagieren live in andere offene Tabs (siehe `editedAt`/`updatedAt`).

**Raum** — eine statisch im Code definierte Gruppierung von Threads (kein Admin-UI). Fünf: **Ankündigungen**, Wettkampf, Training, Social, Sonstiges. Je Event-Art gibt es einen Raum, er heißt wie im Art-Filter der Events. **Sonstiges** nimmt alles auf, was zu keiner Event-Art passt. Event-Threads landen anhand des unveränderlichen **Event-Typs** im passenden Raum (`training`→Training, `competition`/`ladv`/`ladv_external`→Wettkampf, `social`→Social).

**Mandatory-Raum** — der Raum **Ankündigungen**: Beiträge darf dort nur der Vorstand anlegen, und die Anlage benachrichtigt *alle* aktiven Mitglieder (`thread_announcement`). Die E-Mail ist Pflicht, Push lässt sich abschalten.

**Automatische Empfänger** — wer eine `thread_new_comment`-Notification bekommt, ohne etwas tun zu müssen: Thread-Autor, bisherige Kommentatoren, und bei Event-Threads die Event-Teilnehmer (Anmeldung mit Status ≠ `no`/`canceled`). Wird zum Sendezeitpunkt aus dem aktuellen Zustand berechnet — es gibt keine materialisierten Abo-Zeilen. Bei einer **Antwort** bekommt die zitierte Person statt der allgemeinen eine eigene Nachricht („… hat dir geantwortet“) in einem eigenen **Versand**, für den dieselben Regeln gelten.
_Avoid_: „Abonnent", „Subscriber" — siehe Flagged ambiguities.

**Folgen** / **Stummschalten** — die zwei expliziten Overrides eines Mitglieds gegenüber den automatischen Empfängern eines Threads: **Folgen** trägt jemanden zusätzlich ein, **Stummschalten** nimmt jemanden heraus. Automatische Empfänger-Hooks heben ein Stummschalten nie auf. Beide Overrides wirken **ausschließlich** auf die Kommentar-Benachrichtigung (`thread_new_comment`) — auch im Ankündigungs-Raum: dort darf man die Kommentar-Diskussion unter einer Ankündigung stummschalten. Die Ankündigung selbst (`thread_announcement`) liest gar keine Overrides und erreicht ausnahmslos alle aktiven Mitglieder, mindestens per E-Mail; sie lässt sich nicht stummschalten.

## Relationships

- Ein **Event** hat genau einen **Event-Thread** (1:1, automatisch bei Event-Anlage).
- Ein **Thread** liegt in genau einem **Raum** und hat 0..n **Kommentare**.
- Ein **Beitrag** ist ein **Thread** ohne **Event** — der einzige Unterschied im Modell ist `eventId`.

## Flagged ambiguities

- „Subscription" meinte bisher ausschließlich das Browser-Web-Push-Abo (`pushSubscriptions`). Das Thread-seitige Abo-Konzept heißt bewusst **Folgen** / **Stummschalten** (Override gegenüber **automatischen Empfängern**), um die Begriffe nicht zu vermischen.
- „Abo“ ohne Zusatz ist mehrdeutig: Gemeint sein kann das Browser-Web-Push-Abo oder das **Kalender-Abo**. Immer den vollen Begriff verwenden.
- „Pin": Es gibt nur den **angehefteten Kommentar** (innerhalb eines Threads). Threads selbst lassen sich nicht anheften.
- „Anmelden": umgangssprachlich sowohl „sich einloggen" als auch „sich für ein Event anmelden". **Anmeldung** ist reserviert für die Event-Registrierung (siehe Abschnitt *Anmeldung*). Für die Authentifizierung **Login** / **Einloggen** verwenden.
