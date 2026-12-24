# Design und App-Bausteine

Wie Seiten und Overlays in dieser App gebaut werden. Vorbilder sind die Event-Detailseite (`app/pages/[id]/index.vue`), für Listen `EventListPage` und für Formulare auf eigener Seite `app/pages/beitraege/neu.vue`. Maße und Farben stehen im Code: Tokens in `app/assets/css/main.css`, Nuxt-UI-Anpassungen in `app/app.config.ts`.

## Prinzipien

- **App statt Webseite:** Mobil zuerst. Unterseiten haben eine Kopfleiste statt Logo-Header und Footer. Der Desktop zeigt dieselben Inhalte in einer zentrierten Spalte.
- **Eine Spalte, Zeilen statt Karten:** Die Seite zeigt je Thema eine Zeile, Einzelheiten öffnen sich im Sheet oder auf einer eigenen Seite.
- **Die Hauptaktion ist immer erreichbar:** schwebend am unteren Rand oder im festen Fußbereich des Sheets.
- **Zurück schließt zuerst das oberste Sheet.** Danach geht es zur vorigen Seite, an dieselbe Stelle.
- **Nichts springt:** Bekannte Daten stehen sofort da, der Rest lädt mit Platzhaltern in Endgröße.
- **Gelb heißt Hauptaktion, „hier bist du“ oder „Heute“.** Als Marke steht es außerdem am Logo, an leeren Listen und in den Bahnen von `AppHeroPage`. Dazu kommen nur der gelbe Punkt für einen neuen Kommentar am Pfeil des Chats, das kurze Aufleuchten der Anmelde-Leiste nach einer Zusage und des Originals nach einem Tipp aufs Zitat und der Pfeil am Bezug über dem Chat-Feld, außerdem der Fortschrittsbalken beim Laden der Profilbilder unter „System“. Auf der Event-Seite stehen auch das Datumsblatt und die Icons von Ort und Meldeschluss in Akzentfarbe; voll gelb ist das Blatt nur heute. „Als Nächstes“ bei Meine Anmeldungen zeigt dasselbe Blatt. In der Beiträge-Liste sind kommende Blätter grau: In Listen steht wenig Farbe. Bei den Mitgliedern hebt Akzentfarbe Admins und Superuser hervor, mit einem Ring am Profilbild und der Rolle als Text. Im Chat trägt sie auch, womit man selbst reagiert hat. **Orange heißt Warnung oder „Vielleicht“**, Gelb heißt das nie. Status hat eigene Farben und immer auch Icon oder Text.
- **Animationen antworten auf einen Tipp:** Sie laufen einmal, nie beim Laden oder dauerhaft, und verzögern weder Navigation noch Speichern. Möglichst nur `transform` und `opacity`. Bei „Bewegung reduzieren“ entfallen sie.
- **Fehler stehen dort, wo gehandelt wird:** im offenen Sheet als Alert, sonst als Toast. Toasts liegen unter der Kopfleiste, damit deren Knöpfe frei bleiben. Eingaben und alter Stand bleiben erhalten.
- **Für alle bedienbar:** Tippflächen in Fingergröße, Beschriftung an jedem Icon-Button, Fokus kehrt zum Auslöser zurück, ab 360 px Breite ohne seitliches Scrollen.

## Ecken und Farben

- Ecken nur mit `rounded-sm` (Etiketten, Hinweisflächen), `rounded-md` (Buttons, Felder, Karten, Chatblasen) oder `rounded-full`. Alle hängen an `--ui-radius`. Einzige Ausnahme ist die obere Rundung der Sheets (`AppSheet`, `ThreadsCommentActions`).
- Kein `rounded` ohne Zusatz, kein `rounded-[--ui-radius]`, keine Ecken in Pixeln.
- Maße aus den Design-Specs: die Tailwind-Stufe, wenn es sie gibt (`pt-4`, `size-10`). Ein Pixelwert wie `text-[17px]` nur, wo es keine gibt, etwa für Schriftgrad und Zeilenhöhe der Listenzeilen (`EventListRow`, `ThreadListRow`). Deren Platzhalter nutzen dieselben Werte, damit beim Laden nichts springt.
- Farben nur über Tokens. Ausnahme ist das Logo mit `text-yellow-500`: Es bleibt in beiden Modi gelb. Gelb als Schrift oder Icon: `text-primary`, im hellen Modus braun und damit lesbar (gleich `--accent-text`). `bg-`, `border-` und `ring-primary` sind in beiden Modi gelb. Flächen einer Auswahl über `--accent-bg`. Im Chat liegt der eigene Kommentar auf `--accent-bg-strong`, ein angehefteter, auch ein eigener, auf `--accent-bg`. Eigene Reaktionen liegen auf `--accent-bg-strong`: das Etikett mit Rand `border-primary/50` und Schrift `--accent-text`, das schnelle Emoji mit Ring in `ring-primary`. Fremde Etiketten bleiben grau (`bg-elevated`, `border-accented`).
- Kleine graue Schrift auf farbiger oder grauer Fläche: `text-(--surface-text-muted)`. `text-muted` hat dort im hellen Modus zu wenig Kontrast.
- Orange über `--status-tentative`, in Nuxt UI `warning`. Beide sind dieselbe Farbe. In der Event-Liste ist nur der nahe Meldeschluss orange, „Vielleicht“ bleibt dort ein graues Icon.
- Tastaturfokus immer in voller Akzentfarbe: `focus-visible:outline-2 focus-visible:outline-primary`, dazu ein `outline-offset`, der nichts abschneidet. Nie `ring-primary` oder Deckkraft, das ist auf Weiß nicht zu sehen. Für Nuxt UI steht es in `app.config.ts`. Eine Komponente, die dort fehlt, zeigt den schwachen Rahmen von Nuxt UI und muss ergänzt werden.
- **Linien im Inhalt** sind `border-accented` bzw. `divide-accented`: zwischen Zeilen, um Blöcke von Zeilen, in Sheets und Formularen. **Linien des Rahmens** bleiben `border-default`: Kopfleiste, klebende Leisten und Fußbereiche, Chat-Eingabe, Desktop-Header. Die Tage im Chat stehen ohne Linie. `--ui-border` selbst nicht ändern, daran hängen auch Avatare und Platzhalter.
- Abschnittstitel über Zeilen sehen aus wie die Monate: `h2` mit `text-sm leading-5 tracking-normal text-muted`. Groß bleiben Titel, die einen ganzen Teil der Seite einleiten, etwa „Kommentare“ und „Details“ auf der Event-Seite.
- Gewählte Filter tragen `aria-pressed`, nicht nur eine Farbe.

## Welcher Baustein wofür

| Aufgabe | Baustein |
|---|---|
| Rahmen einer Unterseite | Layout `subpage` |
| Zurück, Titel, Aktionen oben | `AppTopBar`, darin `AppTopBarButton`; Zurück-Ziel aus `useBackLink`. Ohne `title` zeigt die Leiste nur Zurück, die h1 bringt dann `AppHeroPage` |
| Kopf einer Hauptseite | `AppTopBar` ohne `back-label`: großer Titel, mobil mit Logo davor, kein Zurück. „Erstellen“ als `AppTopBarButton` mit `primary`: gelb, mobil als Kreis. `line-on-scroll`, wenn darunter nichts Eigenes klebt (Beiträge) |
| Unterseite, am Desktop mit großem Titel | `AppTopBar` mit `large-title`; Aktionen zeigt sie dann nur mobil |
| Suchfeld in der Kopfleiste (mobil) | `AppTopBar` mit `v-model:search`; `openSearch` aus dem Slot `actions` |
| Antippbare oder reine Info-Zeile | `AppListRow`; Trennlinien setzt die Umgebung. Ein Wert am Ende kommt in den Slot `trailing`, ein Bedienelement nur in Zeilen ohne `to` und `@click`. `external` öffnet einen neuen Tab, `icon-tone="accent"` färbt das Icon, `light` ist die leichtere Form für Aufzählungen von Links (Vorbild `EventDetails`). Klappt die Zeile etwas unter sich auf, `expanded` setzen (Vorbild `NotificationJobSheet`). Wächst sie nach unten, etwa um ein Ergebnis, `align-top` setzen. Ist nur ein Teil des Titels hervorgehoben, den Slot `title` nehmen |
| Leere Liste, keine Treffer, Ladefehler | `AppEmptyState`, Buttons in den Slot. Leere Liste und keine Treffer mit `accent` (Icon auf zartgelber Fläche), bei Fehlern `role="alert"` und grau |
| Seite mit einer einzigen Aussage (Fehlerseite, Login) | `AppHeroPage`: Laufbahnen, darin `sign` („404“), `icon` oder ohne beides das Logo, darunter Titel (die h1), Text und im Slot Felder und Buttons mit `h-12`. Die Bahnen sind reiner Schmuck, für Screenreader unsichtbar, und stehen still. Bei wenig Höhe und offener Tastatur werden sie kleiner. Den Platz darüber (`--app-top-bar-height` oder `AppTopBar`) bringt die Seite mit. Vorbilder `app/error.vue`, mit Zurück und Formular `app/pages/login/index.vue` |
| Alles, was sich über die Seite legt | `AppSheet`: mobil von unten, am Desktop Dialog |
| Rückfrage vor einem endgültigen Schritt | `AppConfirm`, was schiefging als `problem`. `useConfirmedAction` führt die Aktion dahinter aus und hält die Rückfrage so lange offen (Vorbild `AdminTestPushRow`) |
| Aktion mit Button in der Zeile, Ergebnis oder Fehler darunter | `AdminActionRow` mit `useRowAction`, auch für „Nochmal“ nach einem Fehler (Vorbild `AdminLadvSyncRow`) |
| Formular auf eigener Seite mit festem Hauptbutton | `AppFormPage`: Felder in den Standard-Slot, Buttons in den Slot `footer`, dazu `mobileNav: false`. Was über den Buttons steht (am Desktop links daneben), in den Slot `notice`; bei offener Tastatur fehlt es. Vorbilder `ThreadsThreadForm` und `EventForm` |
| Datum oder Uhrzeit eingeben | `AppDateField` als Feld, `AppDateRow` als Zeile mit Wert |
| Einen von wenigen Werten wählen, ohne dass die Möglichkeiten Platz brauchen | `AppChoiceRow`: Zeile mit Wert, die Auswahl im Sheet; Einträge als `options`, der mit `null` heißt „nichts gewählt“ |
| Zwischen zwei bis drei kurzen Möglichkeiten umschalten, die immer zu sehen sind | `AppSegmentedControl` mit `options` (auch mit `icon`) und `label` für Screenreader, `null` heißt „noch nichts gewählt“. Vorbilder `app/pages/installieren.vue` und `AppColorModeSelect` |
| Etwas ein- und ausschalten | `AppSwitchRow`: Die ganze Zeile schaltet um; `icon` und `description` wie bei `AppListRow`, anderer Text kommt in den Slot |
| Eingabe als Entwurf auf dem Gerät | `useFormDraft` mit eigenem Schlüssel und eigenen `DraftRules`, dazu `AppDraftNotice` über den Feldern. Vorbilder `useEventDraft` mit `event-draft.ts` (nur geänderte Felder, auf den aktuellen Stand gelegt) und `useThreadDraft` mit `thread-draft.ts` (ganzer Text, mit Hinweis auf fremde Änderungen). Eine neue Art in `DRAFT_KINDS` eintragen. Senden nur über `send`: Wer währenddessen zurückgeht und das Formular wieder öffnet, findet es gesperrt, bis das Ergebnis da ist. `useLogout` löscht alle Entwürfe |
| Mehrzeiliges Feld, das mitwächst, während die Seite scrollt | `AppGrowingTextarea`, nicht `autoresize`: Damit schrumpft die Seite beim Tippen kurz und springt am Ende |
| Schwebendes am unteren Rand | `AppFloating`, Fläche mit `floating-surface`. Den Verlauf, der mobil den Text darunter verdeckt, bringt es mit |
| Datum eines Events als Kalenderblatt | `EventDateTile`, groß neben einem Titel oder `small` in Listen. Inhalt aus `eventDateBlock` (mit den Zeilen daneben) oder `eventDateTile`; das volle Datum als `sr-only` dazu |
| Daten über das Verlassen der Seite hinaus behalten | Listen: `useCachedList`, Vorbilder `useEventList`, `useMyRegistrations`, `useThreadList`, `useLadvTodos`, `useMemberList` und, vom Server gefiltert, `useNotificationJobList`; genauso ein einzelner Stand (`useSystemStatus`). Ein Event: `useEventCache` (Detail, Kommentare, Bearbeiten). Ein Beitrag: `useThreadPost`. Für beide räumt `useRouteCache` auf, sobald man die genannten Seiten verlässt. Darunter liegt `useDataCache` |
| Filterleiste einer Liste, am Desktop mit Suchfeld | `AppFilterBar`, Einträge als `options`, das Suchfeld über `v-model:search`; weitere Buttons in den Slot. `selected` ist ein Wert oder, wenn mehrere zusammen gelten, ein Array. Vorbilder `EventFilterBar`, `ThreadsThreadFilterBar` und, mit mehreren, `MemberFilterBar` |
| Weitere Filter in einem Sheet | `AppFilterButton` im Slot von `AppFilterBar` öffnet es und zählt die gesetzten, `AppFilterGroup` ist je Filter eine Überschrift mit seinen Werten (bis vier in einer Zeile, mehr brechen um), `AppActiveFilters` zeigt die gesetzten über der Liste zum Entfernen. Der Hauptbutton im Sheet nennt die Trefferzahl. Vorbilder `EventFilterSheet`, `MemberFilterSheet` und `NotificationJobFilterSheet` |
| Filter in der Adresse | `useListFilter` mit eigenem `parse` und `toQuery` (Helfer in `filter-query.ts`), Vorbilder `useEventFilter` mit `event-filter.ts`, `useThreadFilter` mit `thread-filter.ts` und, mit Sortierung, `useMemberFilter` mit `member-filter.ts`. Nur nach Art: `useCategoryFilter` |
| „Heute“, „Gestern“ und Fristen in Listen, die über Mitternacht offen bleiben | `today` aus `useEventList`, `useMyRegistrations`, `useThreadList`, `useLadvTodos` oder `useMemberList` (alle `useToday`), an die reinen Funktionen als `now` übergeben. Formulare mit Datum (`EventForm`, LADV-Import) und die Event-Seite nehmen `useToday` direkt. Die übrigen Seiten rechnen mit der Uhrzeit beim Rendern |
| Chat eines Threads mit fester Eingabe | `ThreadsThreadChat`: `start` legt fest, ob die Seite am Anfang oder am Ende beginnt, Inhalt darüber in den Slot `intro`. Vorbilder Kommentar-Seite (Ende) und Beitrag (Anfang) |
| Wochentag und Tag eines Events als Spalte links | `EventDayColumn`, „Heute“ in Gelb, mit `show-month` samt Monat; Breite per `class`. Steckt in `EventRowBase` |
| Event als Zeile zeigen | `EventRowBase` (Vorbilder `EventListRow` und `MyRegistrationRow`), nach Monaten in `EventMonthSections`, Platzhalter `EventMonthSkeleton`; ohne `id` nicht antippbar, `show-month`, wo kein Monat darüber steht (`EventLadvPreview`) |
| Statusfarben | `REGISTRATION_STATUS_CLASSES`, darunter die Tokens `--status-*` |
| Disziplinen wählen | `RegistrationDisciplinePicker` mit `disciplineOptions` |
| Darstellung wählen | `AppColorModeSelect` |
| Push auf diesem Gerät | `usePushNotifications`: `state` nennt den Zustand, vor `isStateKnown` ist nichts bekannt. `subscribe` und `unsubscribe` zeigen keine Meldungen, das macht der Aufrufer. Alles, was auf den Service Worker wartet, mit `withTimeout` begrenzen |
| Push erklären oder erlauben | `PushModal`, wählt den Fall für das Gerät selbst. Nicht in etwas einhängen, das nach dem Aktivieren verschwindet |
| Auf die Hauptnavigation reagieren | `useNavBarVisibility` |
| Etwas über die Bildschirmtastatur setzen | `useAreaAboveKeyboard`; `AppSheet` kann es schon |
| Gast zum Login und zurück | `useLoginLink`, ausloggen nur über die Rückfrage `LogoutConfirm` (darunter `useLogout`). Eine neue Seite auf dem Weg zum Login gehört in `LOGIN_PAGES` (`login-redirect.ts`): Damit ist sie öffentlich und nie Rücksprungziel. Die E-Mail-Adresse geht nur über `useSentLinkEmail` weiter, nie über die URL |

Einzige Ausnahme von `AppSheet`: `ThreadsCommentActions` nutzt `UDrawer` direkt. Das Sheet kommt auf Touch-Geräten immer von unten und scrollt die Seite nach seiner Höhe, damit der angetippte Kommentar darüber sichtbar bleibt. Der bleibt hell, während der Rest dunkel wird (`useSpotlight`). Leisten, die über dem Chat kleben, brauchen dafür `data-sticky-bar="top"` oder `"bottom"`, sonst scheint der helle Ausschnitt durch sie hindurch. Fläche, Ecken und Griff sind dieselben wie bei `AppSheet`, dort Geändertes hier nachziehen. Alle Emojis (`ThreadsEmojiPicker`) sind ein zweiter Schritt darin, am Desktop ein Popover an derselben Blase.

Fehlt einem Baustein etwas, erweitere ihn. `app/components/app/` bleibt frei von Domänen-Importen und Domain-Typen.

## Rezept für eine neue Unterseite

1. `definePageMeta({ layout: 'subpage' })`. Hat die Seite eine eigene Eingabe am unteren Rand, dazu `mobileNav: false`.
2. `AppTopBar` als erstes Element. Mit großem Titel auf der Seite dessen Element als `titleElement` übergeben (`null`, solange er lädt). Ohne `titleElement` ist der Titel der Leiste die h1.
3. Inhalt in eine zentrierte Spalte mit `max-w-(--app-column-width)`, Themen als `section` mit Namen: `aria-labelledby` auf die Überschrift (`useId`), ohne Überschrift `aria-label`.
4. Einzelheiten und Formulare in ein `AppSheet`: Hauptbutton in den Slot `footer`. Der Slot meldet `keyboardOpen`; blende damit bei offener Tastatur Nebensächliches aus.
5. Eine Seite der Verwaltung kommt mit ihrer Rolle in `ADMIN_PAGES` (`shared/utils/admin-pages.ts`). Daraus lesen die Middleware, das Benutzermenü und die Zurück-Logik; die Zeile im Profil kommt von Hand dazu. Jeder Endpunkt prüft die Rolle selbst.
6. Texte und Zustände als reine Funktionen nach `shared/utils/`, test-first (`docs/agents/testing.md`).
7. Prüfen: 360 px, hell und dunkel, Desktop, Quer- und Hochformat am iPhone, Tastatur offen, Zurück-Geste bei jedem Sheet, Gast und alle Rollen.

## Filter in der Adresse

- Der Filter gilt sofort, die Adresse zieht nach und ersetzt den Verlaufseintrag. Bei offenem Sheet wartet sie bis nach dem Schließen, sonst verschwindet sie mit dessen Eintrag. Beim Tippen wartet sie 300 ms.
- Hat die Seite weitere Sheets, etwa für die Sortierung oder zu einer Zeile, `sheetOpen` auch bei ihnen setzen (Vorbild `app/pages/admin/mitglieder.vue`). Sonst landet eine eben getippte Suche in deren Verlaufseintrag und geht beim Schließen verloren.
- Änderungen nur über `change` aus `useListFilter`: Es richtet auch den Listenanfang aus und schaltet dafür das Scroll Anchoring von Chrome ab.
- Verlässt man die Seite vorher, die Adresse mit `router.options.history.replace()` in `beforeResolve` nachholen. `router.replace` bräche den Seitenwechsel ab. Den Guard in `onMounted` anmelden, damit er nach dem von `sheet-history` läuft.
- Unbekannte und widersprüchliche Werte aus der Adresse still verwerfen, das macht `parse` (Vorbild `parseEventFilter`).

## Liste im Speicher

- `useCachedList` zeigt den letzten Stand im ersten Render und lädt danach neu. Schlägt das fehl, bleibt er stehen, dazu ein Toast. Ist sie auf einer Seite nur Zusatz, etwa als Zahl im Profil: ohne `staleTitle`, dann gibt es keinen Toast, und `outdated` sagt, wann ein fester Text ohne Zahl hingehört.
- Filtert der Server, liegt je Filter eine eigene Liste im Speicher. Die Komponente mit der Liste lädt dann selbst und bekommt den Filter als `:key` (Vorbild `NotificationJobList`). „Ältere laden“ fragt mit höherem `limit` alles noch einmal ab, so stimmt auch der Stand der oberen Zeilen. `query` als Funktion darf nur lesen, was den Seitenbesuch überdauert (`useState`).
- Lädt eine Liste neben etwas, das über ihr erscheinen kann, hält sie ihre Platzhalter, bis beides feststeht (`hold` in `NotificationJobList`).
- **Was gerade zu sehen ist, lädt still neu, wenn die App nach vorn kommt** (`useForegroundReload`): ab fünf Minuten seit dem letzten Laden, nach einem Fehler sofort und auch, sobald das Netz wieder da ist, nach einem Tipp auf eine Benachrichtigung zu dieser Seite immer. `useCachedList` bringt das mit, Event-Seite und Beitrag binden es mit `catchUp` ein, eine neue Seite mit eigenen Daten auch. Ausgenommen sind Formulare, damit sich ihre Felder nicht ändern, während man kurz in einer anderen App ist, und Kommentare, die das Polling holt.
- Einen Toast bekommt nur, wer etwas ausgelöst hat (Seitenbesuch, eigene Änderung): `update`. Alles andere, auch der neue Tag, lädt mit `catchUp` still.
- Auf der Seite selbst mit `update` neu laden. `refresh` leert bei einem Fehler die Liste und ist nur für „Erneut versuchen“ ohne Liste.
- Ohne Stand: vorwärts Platzhalter, mit Zurück auf die Daten warten (`history.state.forward`), damit die Scroll-Position stimmt.
- Wer Status, Zusagen oder LADV-Todos eines Events ändert, ruft danach `refreshEventLists()` auf. `reload` der Event-Seite tut das schon.
- Den aktuellen Stand mit `readCachedData` lesen. `payload.data` kennt nur, was `useAsyncData` selbst geladen hat.
- Wechselt die Session ohne Neuladen der App, leert `list-session.client.ts` alle Listen aus `useCachedList`.
- Der Browser kann eine Seite samt Speicher für Zurück einfrieren. `useLogout` verbirgt sie deshalb und lädt sie neu, wenn sie wiederkommt.
- Klebendes über der Liste erhöht `--event-filters-top`. Daraus und aus der Höhe der aktiven Filter wird `--event-list-top`, die Oberkante der Monate. Bei den Beiträgen heißt sie `--thread-list-top`, bei den Mitgliedern `--member-filters-top` und `--member-list-top`, beim Versand `--job-filters-top` und `--job-list-top`.

## Stolperfallen

**Sheets und Verlauf**
- `AppSheet` hängt selbst am Verlauf. `useSheetHistory` zusätzlich nur für einen zweiten Schritt im selben Sheet (Vorbild `RegistrationMemberSheet`). Dessen Zustand beim Öffnen synchron zurücksetzen (`flush: 'sync'`), sonst stimmt die Reihenfolge der Einträge nicht.
- `plugins/sheet-history.client.ts` muss vor dem Router-Plugin laufen (`order`), sonst verlässt Zurück die Seite.
- Bei offenem Sheet schließt `router.back()` nur das Sheet. Soll es samt Seite zurückgehen (Beitrag gelöscht), `$sheetHistory.leavePage()` nehmen. `navigateTo` räumt die Einträge selbst weg.
- Öffnet ein Sheet aus einem anderen, das dabei schließt, braucht es `returnFocus`. Als Ziel nie einen inaktiven Reiter nehmen: `UTabs` wechselt sonst dorthin.
- Verschwindet mit dem Speichern die angetippte Zeile, führt `returnFocus` zur nächsten, sonst zur Überschrift (`focusTarget` aus `AppTopBar`). Schließt man das Sheet, bevor die Zeile weg ist, muss die Seite den Fokus nachziehen. Vorbild für beides `app/pages/admin/ladv-todos.vue`.
- Sheets je Person mit `:key` einhängen und erst nach `nextTick` öffnen (Vorbild `openCoach`), sonst schließt ein noch laufendes Speichern die nächste Ansicht.
- Beim Schließen eines Sheets stellt der Browser sonst den Scroll-Stand von vor dem Öffnen her. `sheet-history.client.ts` setzt deshalb `history.scrollRestoration` auf `manual` und erst zwei Frames nach `popstate` zurück. Der Wert gilt je Verlaufseintrag.

**Tastatur**
- Felder vor dem Ausblenden `blur()`en. Safari meldet sonst kein `focusout`, und die Navigation bleibt weg.
- iOS öffnet die Tastatur nur, wenn das Feld noch im Tipp selbst den Fokus bekommt. Es muss also schon im Dokument stehen (Vorbild `openSearch` in `AppTopBar`).
- Android lässt den Fokus im Feld, wenn man nur die Tastatur schließt. Das Feld gibt ihn dann selbst ab, sonst bleibt die Navigation weg.
- Safari hält die Schreibmarke nur über der Tastatur, nicht über einem festen Fußbereich davor. `AppFormPage` setzt dessen Höhe als `scroll-padding-bottom`, `AppGrowingTextarea` scrollt danach selbst.
- Felder für Datum und Uhrzeit melden beim Tippen und Drehen Zwischenwerte, auch leere. Was davon abhängt, vom Stand beim Betreten des Felds aus rechnen (Vorbild Start und Ende, Von und Bis in `EventForm`).
- `useNavBarTracking` misst in `MobileNavBar`, für Gäste in `EventLoginBar`. Schwebt auf einer anderen Gast-Seite etwas über einem Eingabefeld, muss sie es selbst starten.

**Ränder und Darstellung**
- Die App nutzt den ganzen Bildschirm. Alles Fixierte oder Klebende hält `env(safe-area-inset-*)` selbst ein; `UContainer`, Kopfleisten, Sheets und Toasts tun das schon. Nicht doppelt setzen.
- `--ui-header-height` enthält den oberen sicheren Rand. Was unter der Kopfleiste klebt, nutzt `--app-top-bar-bottom`.
- Leere Felder vom Typ `date` und `time` haben in Safari weder Höhe noch Platzhalter, und iOS öffnet die Auswahl nur beim Tipp auf das echte Feld. `AppDateField` und `AppDateRow` legen es deshalb durchsichtig über den eigenen Text.
- Raleway setzt Ziffern mit Unterlängen. Layout `subpage` und `AppSheet` haben `lining-nums`, anderes braucht es selbst.
- „Bewegung reduzieren“ regelt `main.css` für alle Animationen in CSS. Für `element.animate()` gilt das nicht, auch nicht für sanftes Scrollen aus dem Code. Dort vorher `prefersReducedMotion()` fragen (Vorbilder `MobileNavBar` und `glow` in `RegistrationBar`).
- Klebt am Desktop etwas (`sticky`), muss es direkt in der Spalte liegen.
- `sr-only`-Text in einer Liste braucht einen Vorfahren mit `relative`. Sonst wirkt `overflow-anchor: none` am Dokument in Chrome nicht.
- `theme-color` folgt in `useAppHead` der Darstellung. Ändert sich `--ui-bg`, dort und im Manifest nachziehen.
- Schrift auf Gelb kommt für `UButton` und `UCheckbox` aus `app.config.ts`, sonst `text-on-primary`.

**Fehlerseite**
- `app/error.vue` ersetzt `app.vue` samt Layout. Sie lädt keine Daten, fragt keine Session ab und zeigt nie die Meldung aus `error`. Angaben im `head`, die überall gelten, gehören deshalb in `useAppHead`.
- Eine unbekannte Adresse lädt der Browser auch aus der App heraus ganz neu, `history.state.back` ist dann leer. `hasPreviousPage` nimmt dafür den `referrer`.

**Daten und Zurück**
- Die Scroll-Position stimmt nur, wenn die Seite im ersten Render ihre volle Höhe hat. Dafür halten `useEventCache` und `useCachedList` die Daten vor.
- Weiß erst der Browser, ob oben in einer Liste etwas erscheint, beim Aufbau entscheiden und dabei bleiben, beim Zurückgehen wie beim letzten Besuch (Vorbild `usePushNotice`).
- `useAsyncData` lädt bei vorhandenem Cache nicht neu. Die Seite stößt das nach dem Einhängen selbst an.
- Beim Bearbeiten nur das Geänderte senden (`eventPatch`). Kommt währenddessen ein neuerer Stand an, bleiben die eigenen Änderungen, alles andere folgt ihm (`followEvent`). Vorbild `app/pages/events/[id]/bearbeiten.vue`.
- Ein neues Feld im Event-Formular braucht einen Eintrag in `eventFormValues` und `eventFields` (`event-form.ts`), in `FIELD_CHECKS` (`event-draft.ts`) und in den Schemas von `POST` und `PATCH /api/events`. Fehlt es im Schema, verwirft der Server es still.
- Uhrzeiten und letzter Tag eines Events schließen sich aus. Werte im Formular deshalb nur über `withChanges`, `moveStart`, `moveFirstDay` und `switchMultiDay` zusammensetzen.
- Ob ein Event vergangen ist, sagt `isEventPast(event)` mit dem letzten Tag, in Abfragen `lastDayColumn`. `isDayPast` prüft nur einen einzelnen Tag, etwa eine Eingabe.
- Die Zeile über dem Button (`notifiedCount`) und der Server (`notifyEventChanged`) entscheiden getrennt, wer benachrichtigt wird. Immer beide ändern.
- Zum Neuladen `reload()` aus `useEventDetail` und `useEventThread` nehmen: `refresh()` leert bei einem Fehler die Daten.
- Steuert die Seite ihren Scroll-Stand selbst, braucht sie `scrollToTop: false`. Gilt das nur für manche Adressen, eine Funktion. Der Beitrag entscheidet mit `postStart`: `#neueste` nur beim ersten Öffnen, mit Zurück die alte Stelle, nach dem Speichern der Anfang.
- Kopfleiste mit `titleElement` und darunter Klebendes: Am Desktop scrollt die Leiste weg, die Seite setzt dort `--app-top-bar-bottom` auf die Kopfnavigation (Vorbild Beitrag).
- `mobileNav: false` nur, solange die Eingabe da ist: `route.meta.mobileNav` nach dem Einhängen umstellen (Vorbild Beitrag, etwa bei „gelöscht“).
- Ändert sich ein Teil der Event-Seite, `EventDetailSkeleton` nachziehen, beim Beitrag `ThreadPostSkeleton`.
- `navigateTo` nach einem `await` in Fetch-Hooks hat auf dem Server keinen Nuxt-Kontext. Vorbild für 404: `useEventDetail`.
- h3 entfernt Umlaute aus `statusMessage`. Meldungen kommen aus `data.message`, für Anmeldungen über `registrationErrorMessage`.
- Angeheftete Kommentare über `listComments` oder `listCommentsWithAuthors` lesen, nur dort gilt die Regel für den Altbestand.
- Links zu Event-Kommentaren über `eventCommentsPath`, zu Beiträgen über `postPath`, zu beidem über `threadPath`, zum neuesten Kommentar eines Beitrags dazu `NEWEST_COMMENT_HASH`.
- Wer nach dem Speichern weiterleitet, hält den Button gesperrt, bis die nächste Seite da ist. Sonst speichert ein zweiter Tipp noch einmal (Vorbild `ThreadsThreadForm`).

**Push und Benachrichtigungen**
- Eine neue Art von Benachrichtigung braucht einen Platz in genau einem Thema (`notification-topics.ts`), dort stehen auch alle Texte. Ein Test prüft das.
- Safari ohne installierte App meldet Push als nicht unterstützt: `needsInstallFirst` immer vor der Unterstützung prüfen. Ein iPad meldet sich als Mac, deshalb `device` nehmen, nicht den User-Agent.
- Der Server kennt weder die installierte App noch Push. Beides erst nach dem Einhängen auswerten, sonst passt das HTML beim Hydrieren nicht. Was in der installierten App anders ist, tauscht bis dahin das CSS über `display-mode: standalone`, damit nichts springt (Vorbild `app/pages/installieren.vue`).
- `Notification.requestPermission()` zuerst und noch im Tipp aufrufen. Nur so ist „abgelehnt“ von „geschlossen“ zu unterscheiden.

**Icons**
- Namen in `.vue`-Dateien schreiben, nicht in `.ts`: Nur dort findet sie der Scan für das Client-Bundle, sonst lädt das Icon erst nach.
- Das Nachladen klappt nur eingeloggt, Gäste bekommen 401. Eine neue Sammlung braucht deshalb ihr Paket `@iconify-json/…`, sonst lässt der Scan ihre Icons ohne Meldung weg.

**Texte**
- „Thread“ ist ein interner Begriff. In der Oberfläche, in E-Mails und Pushes heißt es Beitrag, Event oder Kommentare (GLOSSARY.md).

**Prüfen**
- Build und `pnpm typecheck` nacheinander: Beide schreiben den Datenbankpfad nach `node_modules/@nuxthub/db`.
- Direkt nach einem Deploy kann das Preview noch den alten Stand zeigen.
