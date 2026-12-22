# Design und App-Bausteine

Wie Seiten und Overlays in dieser App gebaut werden. Vorbild ist die Event-Detailseite (`app/pages/[id]/index.vue`). Maße und Farben stehen im Code: Tokens in `app/assets/css/main.css`, Nuxt-UI-Anpassungen in `app/app.config.ts`.

## Prinzipien

- **App statt Webseite:** Mobil zuerst. Unterseiten haben eine Kopfleiste statt Logo-Header, Footer und Banner. Der Desktop zeigt dieselben Inhalte in einer zentrierten Spalte.
- **Eine Spalte, Zeilen statt Karten:** Die Seite zeigt je Thema eine Zeile, Einzelheiten öffnen sich im Sheet oder auf einer eigenen Seite.
- **Die Hauptaktion ist immer erreichbar:** schwebend am unteren Rand oder im festen Fußbereich des Sheets.
- **Zurück schließt zuerst das oberste Sheet.** Danach geht es zur vorigen Seite, an dieselbe Stelle.
- **Nichts springt:** Bekannte Daten stehen sofort da, der Rest lädt mit Platzhaltern in Endgröße.
- **Gelb heißt Hauptaktion oder „hier bist du“.** Status hat eigene Farben und immer auch Icon oder Text.
- **Fehler stehen dort, wo gehandelt wird:** im offenen Sheet als Alert, sonst als Toast. Toasts liegen unter der Kopfleiste, damit deren Knöpfe frei bleiben. Eingaben und alter Stand bleiben erhalten.
- **Für alle bedienbar:** Tippflächen in Fingergröße, Beschriftung an jedem Icon-Button, Fokus kehrt zum Auslöser zurück, ab 360 px Breite ohne seitliches Scrollen.

## Ecken und Farben

- Ecken nur mit `rounded-sm` (Etiketten, Chatblasen), `rounded-md` (Buttons, Felder) oder `rounded-full`. Einzige Ausnahme ist die obere Rundung in `AppSheet`.
- Keine festen Pixelwerte aus den Design-Specs, kein `rounded` ohne Zusatz, kein `rounded-[--ui-radius]`.
- Wer eine Datei ohnehin anfasst, ersetzt dort `rounded-[--ui-radius]` durch `rounded-sm`, bei Buttons und Feldern durch `rounded-md`.
- Farben nur über Tokens.

## Welcher Baustein wofür

| Aufgabe | Baustein |
|---|---|
| Rahmen einer Unterseite | Layout `subpage` |
| Zurück, Titel, Aktionen oben | `AppTopBar`, darin `AppTopBarButton`; Zurück-Ziel aus `useBackLink` |
| Antippbare oder reine Info-Zeile | `AppListRow`; Trennlinien setzt die Umgebung |
| Alles, was sich über die Seite legt | `AppSheet`: mobil von unten, am Desktop Dialog |
| Rückfrage vor einem endgültigen Schritt | `AppConfirm` |
| Schwebendes am unteren Rand | `AppFloating`, Fläche mit `floating-surface` |
| Statusfarben | `REGISTRATION_STATUS_CLASSES`, darunter die Tokens `--status-*` |
| Disziplinen wählen | `RegistrationDisciplinePicker` mit `disciplineOptions` |
| Auf die Hauptnavigation reagieren | `useNavBarVisibility` |
| Etwas über die Bildschirmtastatur setzen | `useAreaAboveKeyboard`; `AppSheet` kann es schon |
| Gast zum Login und zurück | `useLoginLink` |

Einzige Ausnahme von `AppSheet`: `ThreadsCommentActions` nutzt `UDrawer` direkt. Das Sheet kommt auf Touch-Geräten immer von unten und scrollt die Seite nach seiner Höhe, damit die angetippte Blase darüber sichtbar bleibt.

Fehlt einem Baustein etwas, erweitere ihn. `app/components/app/` bleibt frei von Domänen-Importen und Domain-Typen.

## Rezept für eine neue Unterseite

1. `definePageMeta({ layout: 'subpage' })`. Hat die Seite eine eigene Eingabe am unteren Rand, dazu `mobileNav: false`.
2. `AppTopBar` als erstes Element. Mit großem Titel auf der Seite dessen Element als `titleElement` übergeben (`null`, solange er lädt). Ohne `titleElement` ist der Titel der Leiste die h1.
3. Inhalt in eine zentrierte Spalte mit `max-w-(--app-column-width)`, Themen als `section` mit Namen: `aria-labelledby` auf die Überschrift (`useId`), ohne Überschrift `aria-label`.
4. Einzelheiten und Formulare in ein `AppSheet`: Hauptbutton in den Slot `footer`. Der Slot meldet `keyboardOpen`; blende damit bei offener Tastatur Nebensächliches aus.
5. Texte und Zustände als reine Funktionen nach `shared/utils/`, test-first (`docs/agents/testing.md`).
6. Prüfen: 360 px, hell und dunkel, Desktop, Quer- und Hochformat am iPhone, Tastatur offen, Zurück-Geste bei jedem Sheet, Gast und alle Rollen.

## Stolperfallen

**Sheets und Verlauf**
- `AppSheet` hängt selbst am Verlauf. `useSheetHistory` zusätzlich nur für einen zweiten Schritt im selben Sheet (Vorbild `RegistrationMemberSheet`). Dessen Zustand beim Öffnen synchron zurücksetzen (`flush: 'sync'`), sonst stimmt die Reihenfolge der Einträge nicht.
- `plugins/sheet-history.client.ts` muss vor dem Router-Plugin laufen (`order`), sonst verlässt Zurück die Seite.
- Öffnet ein Sheet aus einem anderen, das dabei schließt, braucht es `returnFocus`. Als Ziel nie einen inaktiven Reiter nehmen: `UTabs` wechselt sonst dorthin.
- Sheets je Person mit `:key` einhängen und erst nach `nextTick` öffnen (Vorbild `openCoach`), sonst schließt ein noch laufendes Speichern die nächste Ansicht.
- Felder vor dem Ausblenden `blur()`en. Safari meldet sonst kein `focusout`, und die Navigation bleibt weg.

**Ränder und Darstellung**
- Die App nutzt den ganzen Bildschirm. Alles Fixierte oder Klebende hält `env(safe-area-inset-*)` selbst ein; `UContainer`, Kopfleisten, Sheets und Toasts tun das schon. Nicht doppelt setzen.
- `--ui-header-height` enthält den oberen sicheren Rand. Was unter der Kopfleiste klebt, nutzt `--app-top-bar-bottom`.
- Raleway setzt Ziffern mit Unterlängen. Layout `subpage` und `AppSheet` haben `lining-nums`, anderes braucht es selbst.
- Klebt am Desktop etwas (`sticky`), muss es direkt in der Spalte liegen.
- Schrift auf Gelb kommt für `UButton` und `UCheckbox` aus `app.config.ts`, sonst `text-on-primary`.

**Daten und Zurück**
- Die Scroll-Position stimmt nur, wenn die Seite im ersten Render ihre volle Höhe hat. Teilen sich mehrere Seiten Daten, hält `useEventCache` sie dafür vor.
- `useAsyncData` lädt bei vorhandenem Cache nicht neu. Die Seite stößt das nach dem Einhängen selbst an.
- Zum Neuladen `reload()` aus `useEventDetail` und `useEventThread` nehmen: `refresh()` leert bei einem Fehler die Daten.
- Steuert die Seite ihren Scroll-Stand selbst, braucht sie `scrollToTop: false`.
- Ändert sich ein Teil der Event-Seite, `EventDetailSkeleton` nachziehen.
- `navigateTo` nach einem `await` in Fetch-Hooks hat auf dem Server keinen Nuxt-Kontext. Vorbild für 404: `useEventDetail`.
- h3 entfernt Umlaute aus `statusMessage`. Meldungen kommen aus `data.message`, für Anmeldungen über `registrationErrorMessage`.
- Angeheftete Kommentare über `listComments` oder `listCommentsWithAuthors` lesen, nur dort gilt die Regel für den Altbestand.
- Links zu Event-Kommentaren über `eventCommentsPath`.

**Prüfen**
- Build und `pnpm typecheck` nacheinander: Beide schreiben den Datenbankpfad nach `node_modules/@nuxthub/db`.
- Direkt nach einem Deploy kann das Preview noch den alten Stand zeigen.
