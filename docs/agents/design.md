# Design und App-Bausteine

Wie Seiten und Overlays in dieser App gebaut werden. Vorbilder sind die Event-Detailseite (`app/pages/[id]/index.vue`), für Listen `EventListPage` und für Formulare auf eigener Seite `app/pages/beitraege/neu.vue`. Maße und Farben stehen im Code: Tokens in `app/assets/css/main.css`, Nuxt-UI-Anpassungen in `app/app.config.ts`.

Dazu nur bei Bedarf lesen:

- **`design-listen.md`** vor Arbeit an einer Liste, an Filtern, an Daten im Speicher oder daran, wo eine Seite nach Zurück steht
- **`design-formulare.md`** vor Arbeit an Eingabefeldern, Formularen oder Entwürfen

Hierher gehört nur, was für mehrere Seiten gilt. Was eine einzelne Stelle betrifft, steht dort als Kommentar im Code.

## Prinzipien

- **App statt Webseite:** Mobil zuerst. Unterseiten haben eine Kopfleiste statt Logo-Header und Footer. Der Desktop zeigt dieselben Inhalte in einer zentrierten Spalte.
- **Eine Spalte, Zeilen statt Karten:** Die Seite zeigt je Thema eine Zeile, Einzelheiten öffnen sich im Sheet oder auf einer eigenen Seite.
- **Die Hauptaktion ist immer erreichbar:** schwebend am unteren Rand oder im festen Fußbereich des Sheets.
- **Zurück schließt zuerst das oberste Sheet.** Danach geht es zur vorigen Seite, an dieselbe Stelle.
- **Nichts springt:** Bekannte Daten stehen sofort da, der Rest lädt mit Platzhaltern in Endgröße.
- **Gelb heißt Hauptaktion, „hier bist du“ oder „Heute“.** Als Marke steht es außerdem am Logo, an leeren Listen und in den Bahnen von `AppHeroPage`. In Listen steht wenig Farbe. Die übrigen gelben Stellen im Code sind einzeln beschlossen und kein Vorbild: Eine neue braucht die Zustimmung des Users. **Orange heißt Warnung oder „Vielleicht“**, Gelb heißt das nie. Status hat eigene Farben und immer auch Icon oder Text.
- **Animationen antworten auf einen Tipp:** Sie laufen einmal, nie beim Laden oder dauerhaft, und verzögern weder Navigation noch Speichern. Möglichst nur `transform` und `opacity`. Bei „Bewegung reduzieren“ entfallen sie.
- **Fehler stehen dort, wo gehandelt wird:** im offenen Sheet als Alert, sonst als Toast. Toasts sind ein Streifen direkt unter der Kopfleiste, damit deren Knöpfe frei bleiben. Das Icon kommt aus `color` (`app.vue`). Eingaben und alter Stand bleiben erhalten.
- **Für alle bedienbar:** Tippflächen in Fingergröße, Beschriftung an jedem Icon-Button, Fokus kehrt zum Auslöser zurück, ab 360 px Breite ohne seitliches Scrollen.

## Seitenübergänge

Mobil gleiten Unterseiten von rechts herein und mit Zurück hinaus, samt Kopfleiste und schwebenden Leisten. Die Hauptnavigation bleibt stehen, wenn beide Seiten sie haben. Zwischen den vier Tab-Startseiten, beim Tipp auf einen Tab und rund um den Login wechselt die Seite ohne Bewegung, am Desktop immer.

- Eine neue Seite muss dafür nichts tun. Die Regel ist `pageMotion` (`shared/utils/`), das Aussehen steht in `main.css`.
- Führt eine Navigation nach oben, ohne `router.back()` zu nutzen, davor `markLeavingPage()` aufrufen. `useBackLink` tut das schon.
- Solange die neue Seite lädt, steht das Bild still, höchstens 300 ms. Dann wechselt sie ohne Bewegung. Daten beim Vorwärtsgehen deshalb `lazy` laden, mit Platzhaltern.

## Ecken und Farben

- Ecken nur mit `rounded-sm` (Etiketten, Hinweisflächen), `rounded-md` (Buttons, Felder, Karten, Chatblasen) oder `rounded-full`. Alle hängen an `--ui-radius`. Einzige Ausnahme ist die obere Rundung der Sheets (`AppSheet`, `ThreadsCommentActions`).
- Kein `rounded` ohne Zusatz, kein `rounded-[--ui-radius]`, keine Ecken in Pixeln.
- Maße aus den Design-Specs: die Tailwind-Stufe, wenn es sie gibt (`pt-4`, `size-10`). Ein Pixelwert wie `text-[17px]` nur, wo es keine gibt, etwa für Schriftgrad und Zeilenhöhe der Listenzeilen (`EventListRow`, `ThreadListRow`). Deren Platzhalter nutzen dieselben Werte, damit beim Laden nichts springt.
- Farben nur über Tokens. Ausnahme ist das Logo mit `text-yellow-500`: Es bleibt in beiden Modi gelb. Gelb als Schrift oder Icon: `text-primary`, im hellen Modus braun und damit lesbar (gleich `--accent-text`). `bg-`, `border-` und `ring-primary` sind in beiden Modi gelb. Flächen einer Auswahl über `--accent-bg`.
- Kleine graue Schrift auf farbiger oder grauer Fläche: `text-(--surface-text-muted)`. `text-muted` hat dort im hellen Modus zu wenig Kontrast.
- Orange über `--status-tentative`, in Nuxt UI `warning`. Beide sind dieselbe Farbe. In der Event-Liste ist nur der nahe Meldeschluss orange, „Vielleicht“ bleibt dort ein graues Icon.
- Tastaturfokus immer in voller Akzentfarbe: `focus-visible:outline-2 focus-visible:outline-primary`, dazu ein `outline-offset`, der nichts abschneidet. Nie `ring-primary` oder Deckkraft, das ist auf Weiß nicht zu sehen. Für Nuxt UI steht es in `app.config.ts`. Eine Komponente, die dort fehlt, zeigt den schwachen Rahmen von Nuxt UI und muss ergänzt werden.
- **Linien im Inhalt** sind `border-accented` bzw. `divide-accented`: zwischen Zeilen, um Blöcke von Zeilen, in Sheets und Formularen. Ausnahme sind die Event-Zeilen (`EventRowBase`): Dort gliedert die senkrechte Linie mit, die Trenner sind `border-default`. **Linien des Rahmens** bleiben `border-default`: Kopfleiste, klebende Leisten und Fußbereiche, Chat-Eingabe, Desktop-Header. Die Tage im Chat stehen ohne Linie. `--ui-border` selbst nicht ändern, daran hängen auch Avatare und Platzhalter.
- Abschnittstitel über Zeilen sehen aus wie die Monate: `h2` mit `text-sm leading-5 tracking-normal text-muted`. Groß bleiben Titel, die einen ganzen Teil der Seite einleiten, etwa „Kommentare“ und „Details“ auf der Event-Seite.
- Gewählte Filter tragen `aria-pressed`, nicht nur eine Farbe.

## Welcher Baustein wofür

Props, Slots und Verhalten stehen im Kommentar des Bausteins. Lies ihn, bevor du ihn benutzt. Fehlt einem Baustein etwas, erweitere ihn. `app/components/app/` bleibt frei von Domänen-Importen und Domain-Typen.

| Aufgabe | Baustein |
|---|---|
| Rahmen einer Unterseite | Layout `subpage` |
| Kopf jeder Seite: Zurück, Titel, Aktionen, Suche | `AppTopBar` mit `AppTopBarButton`, Zurück-Ziel aus `useBackLink` |
| Antippbare oder reine Info-Zeile | `AppListRow` |
| Zeile zum Ein- und Ausschalten | `AppSwitchRow` |
| Zeile mit Button, Ergebnis oder Fehler darunter | `AdminActionRow` mit `useRowAction` (Vorbild `AdminLadvSyncRow`) |
| Leere Liste, keine Treffer, Ladefehler | `AppEmptyState`; leer und keine Treffer mit `accent`, Fehler grau mit `role="alert"` |
| Seite mit einer einzigen Aussage (Fehler, „Link gesendet“) | `AppHeroPage` (Vorbild `app/pages/link-gesendet.vue`), als Begrüßung über einer Liste mit `above` (Vorbild `EventGuestStart`) |
| Login-Feld | `LoginForm`, steht nur in der Begrüßung der Startseite (`EventGuestStart`) |
| Alles, was sich über die Seite legt | `AppSheet`; einzige Ausnahme ist `ThreadsCommentActions`, dort steht warum |
| Rückfrage vor einem endgültigen Schritt | `AppConfirm` mit `useConfirmedAction` (Vorbild `AdminTestPushRow`) |
| Formular auf eigener Seite mit festem Hauptbutton | `AppFormPage` (Vorbild `EventForm`) |
| Datum oder Uhrzeit eingeben | `AppDateField` als Feld, `AppDateRow` als Zeile |
| Einen von wenigen Werten wählen | `AppChoiceRow` (Auswahl im Sheet) oder, bei zwei bis drei kurzen, immer sichtbar `AppSegmentedControl` |
| Mehrzeiliges Feld, das mitwächst | `AppGrowingTextarea`, nicht `autoresize`: Damit springt die Seite |
| Eingabe als Entwurf auf dem Gerät | `useFormDraft` mit `AppDraftNotice` (Vorbild `useThreadDraft`) |
| Schwebendes am unteren Rand | `AppFloating`, Fläche mit `floating-surface` |
| Etwas über die Bildschirmtastatur setzen | `useAreaAboveKeyboard`; `AppSheet` und `AppFormPage` können es schon |
| Auf die Hauptnavigation reagieren | `useNavBarVisibility` |
| Daten über das Verlassen der Seite hinaus behalten | Listen `useCachedList`, Event `useEventCache`, Beitrag `useThreadPost` |
| Neu laden, wenn die App nach vorn kommt | `useForegroundReload`; `useCachedList` kann es schon |
| Filterleiste, weitere Filter im Sheet | `AppFilterBar`, dazu `AppFilterButton`, `AppFilterGroup` und `AppActiveFilters` (Vorbild `EventFilterBar` mit `EventFilterSheet`) |
| Filter in der Adresse | `useListFilter` (Vorbild `useEventFilter`), nur nach Art `useCategoryFilter` |
| „Heute“, „Gestern“ und Fristen | `useToday`, als `now` an die reinen Funktionen übergeben |
| Event als Zeile | `EventRowBase` (Vorbild `EventListRow`), nach Monaten in `EventMonthSections` |
| Datum eines Events als Kalenderblatt | `EventDateTile`, das volle Datum als `sr-only` dazu |
| Chat eines Threads | `ThreadsThreadChat` |
| Statusfarben | `REGISTRATION_STATUS_CLASSES`, darunter die Tokens `--status-*` |
| Disziplinen wählen | `RegistrationDisciplinePicker` mit `disciplineOptions` |
| Darstellung wählen | `AppColorModeSelect` |
| Push: Zustand, erklären, erlauben | `usePushNotifications`, `PushModal` |
| Gast zum Login und zurück, ausloggen | `useLoginLink` (steht der Link auch auf der Startseite, dazu `showLoginField`), `LogoutConfirm`; neue Seiten auf dem Weg zum Login in `LOGIN_PAGES` |
| Links zu Beiträgen und Kommentaren | `threadPath`, `postPath`, `eventCommentsPath` |

## Rezept für eine neue Unterseite

1. `definePageMeta({ layout: 'subpage' })`. Hat die Seite eine eigene Eingabe am unteren Rand, dazu `mobileNav: false`.
2. `AppTopBar` als erstes Element. Mit großem Titel auf der Seite dessen Element als `titleElement` übergeben (`null`, solange er lädt). Ohne `titleElement` ist der Titel der Leiste die h1.
3. Inhalt in eine zentrierte Spalte mit `max-w-(--app-column-width)`, Themen als `section` mit Namen: `aria-labelledby` auf die Überschrift (`useId`), ohne Überschrift `aria-label`.
4. Einzelheiten und Formulare in ein `AppSheet`: Hauptbutton in den Slot `footer`. Der Slot meldet `keyboardOpen`; blende damit bei offener Tastatur Nebensächliches aus.
5. Eine Seite der Verwaltung kommt mit ihrem Recht in `ADMIN_PAGES` (`shared/utils/admin/admin-pages.ts`). Daraus lesen die Middleware, das Benutzermenü und die Zurück-Logik; die Zeile im Profil kommt von Hand dazu. Jeder Endpunkt prüft das Recht selbst (`requirePermission`). Rechte und Rollen stehen in `shared/utils/member/permissions.ts`.
6. Texte und Zustände als reine Funktionen nach `shared/utils/`, test-first (`docs/agents/testing.md`).
7. Prüfen: 360 px, hell und dunkel, Desktop, Quer- und Hochformat am iPhone, Tastatur offen, Zurück-Geste bei jedem Sheet, Gast und alle Rollen.

## Stolperfallen

**Sheets und Verlauf**
- `AppSheet` hängt selbst am Verlauf. `useSheetHistory` zusätzlich nur für einen zweiten Schritt im selben Sheet (Vorbild `RegistrationMemberSheet`). Dessen Zustand beim Öffnen synchron zurücksetzen (`flush: 'sync'`), sonst stimmt die Reihenfolge der Einträge nicht.
- Bei offenem Sheet schließt `router.back()` nur das Sheet. Soll es samt Seite zurückgehen (Beitrag gelöscht), `$sheetHistory.leavePage()` nehmen. `navigateTo` räumt die Einträge selbst weg.
- Öffnet ein Sheet aus einem anderen, das dabei schließt, braucht es `returnFocus`. Als Ziel nie einen inaktiven Reiter nehmen: `UTabs` wechselt sonst dorthin.
- Verschwindet mit dem Speichern die angetippte Zeile, führt `returnFocus` zur nächsten, sonst zur Überschrift (`focusTarget` aus `AppTopBar`). Schließt man das Sheet, bevor die Zeile weg ist, muss die Seite den Fokus nachziehen. Vorbild für beides `app/pages/admin/ladv-todos.vue`.
- Sheets je Person mit `:key` einhängen und erst nach `nextTick` öffnen (Vorbild `openCoach`), sonst schließt ein noch laufendes Speichern die nächste Ansicht.

**Ränder und Darstellung**
- Die App nutzt den ganzen Bildschirm. Alles Fixierte oder Klebende hält `env(safe-area-inset-*)` selbst ein; `UContainer`, Kopfleisten, Sheets und Toasts tun das schon. Nicht doppelt setzen.
- `--ui-header-height` enthält den oberen sicheren Rand. Was unter der Kopfleiste klebt, nutzt `--app-top-bar-bottom`. Mit `titleElement` scrollt die Leiste am Desktop weg, die Seite setzt den Wert dort auf die Kopfnavigation (Vorbild Beitrag).
- Klebt am Desktop etwas (`sticky`), muss es direkt in der Spalte liegen.
- Klebt etwas über dem Chat, braucht es `data-sticky-bar` (`useSpotlight`).
- Raleway setzt Ziffern mit Unterlängen. Layout `subpage` und `AppSheet` haben `lining-nums`, anderes braucht es selbst.
- „Bewegung reduzieren“ regelt `main.css` für alle Animationen in CSS. Für `element.animate()` und sanftes Scrollen aus dem Code vorher `prefersReducedMotion()` fragen.
- Schrift auf Gelb kommt für `UButton` und `UCheckbox` aus `app.config.ts`, sonst `text-on-primary`.
- Ändert sich ein Teil einer Seite, ihre Platzhalter nachziehen (`EventDetailSkeleton`, `ThreadPostSkeleton`, `EventMonthSkeleton`).

**Server und Browser**
- Der Server kennt weder die installierte App noch Push oder den Verlauf. Das alles erst nach dem Einhängen auswerten, sonst passt das HTML beim Hydrieren nicht.
- `navigateTo` nach einem `await` in Fetch-Hooks hat auf dem Server keinen Nuxt-Kontext. Vorbild für 404: `useEventDetail`.
- h3 entfernt Umlaute aus `statusMessage`. Meldungen kommen aus `data.message`, für Anmeldungen über `registrationErrorMessage`.

**Icons**
- Namen in `.vue`-Dateien schreiben, nicht in `.ts`: Nur dort findet sie der Scan für das Client-Bundle, sonst lädt das Icon erst nach.
- Das Nachladen klappt nur eingeloggt, Gäste bekommen 401. Eine neue Sammlung braucht deshalb ihr Paket `@iconify-json/…`, sonst lässt der Scan ihre Icons ohne Meldung weg.

**Texte**
- „Thread“ ist ein interner Begriff. In der Oberfläche, in E-Mails und Pushes heißt es Beitrag, Event oder Kommentare (GLOSSARY.md).

**Prüfen**
- Build und `pnpm typecheck` nacheinander: Beide schreiben den Datenbankpfad nach `node_modules/@nuxthub/db`.
- Direkt nach einem Deploy kann das Preview noch den alten Stand zeigen.
