# Spec: Feinschliff der Designsprache

Stand: 22. Dezember 2026, geprüft am Code von `feat/event-liste-app` (a4c566a)

Ein Durchgang über die ganze App: weichere Ecken, eine eigene Warnfarbe, lesbares Gelb im hellen Modus und Beschriftungen in der Navigation. Aufbau und Abläufe der Seiten ändern sich nicht. Gilt für Handys ab 360 px und Desktop, dunkel und hell. Bei Widersprüchen zu Radien und Farben in älteren Design-Specs gilt diese Spec.

**Wann:** nach Event-Liste, Beiträgen, Mein Bereich und Event-Formularen, auf einem eigenen Branch. Teil 5 geht schon vorher, sobald die Event-Liste auf dem Handy läuft.

## 1. Ecken

In `main.css` `--ui-radius` von `0.15rem` auf `0.25rem` setzen. Daraus folgt:

| Element | Klasse | Heute | Neu |
| --- | --- | --- | --- |
| Etiketten, Priorität, Chatblasen, Hinweisflächen | `rounded-sm` | 2,4 px | 4 px |
| Buttons, Felder, Auswahlflächen | `rounded-md` | 3,6 px | 6 px |
| Dialog am Desktop | `rounded-lg` (Nuxt UI) | 4,8 px | 8 px |
| Sheet oben | `rounded-t-[16px]` | 16 px | bleibt |
| Schwebendes, Avatare | `rounded-full` | rund | bleibt |

Davor alle übrigen Stellen an den zentralen Wert hängen:

- `rounded-[--ui-radius]` ist in Tailwind 4 ungültiges CSS und ergibt Radius 0. Überall ersetzen: `rounded-sm`, bei Buttons und Feldern `rounded-md`.
- `rounded` ohne Zusatz ist fest 4 px. In `app.config.ts` (`card`, `pageCard`) durch `rounded-md` ersetzen.
- `rounded-lg` in `events/[id]/bearbeiten.vue` durch `rounded-sm`, falls es die Stelle dann noch gibt.
- `border-radius: 0.25rem` in `threads/MarkdownBody.vue` durch `var(--ui-radius)`.

Nicht betroffen: OG-Bilder und E-Mails.

## 2. Warnfarbe

Knappe Fristen und „Vielleicht“ werden orange. In der Event-Liste betrifft das nur den Meldeschluss: Dort ist „Vielleicht“ ein graues Icon. Gelb bleibt für Hauptaktion, „hier bist du“, „Heute“, Priorität und Auswahl.

| Token | Hell heute | Hell neu | Dunkel heute | Dunkel neu |
| --- | --- | --- | --- | --- |
| `--status-tentative` | `#92400e` | `#c2410c` | `#fbbf24` | `#fb923c` |
| `--status-tentative-bg` | `#fef3c7` | `#ffedd5` | `#33260a` | `#3a1c08` |
| `--status-tentative-border`, falls noch vorhanden | `#e2c27a` | `#f0b98a` | `#6b5215` | `#7a3d12` |

Schrift auf der eigenen Fläche hat damit einen Kontrast von 4,5 : 1 (hell) und 6,9 : 1 (dunkel).

Nuxt UI nutzt für `warning` eine eigene Farbe. Damit Buttons und Hinweise dazu passen:

- `app.config.ts`: `colors.warning: 'orange'`
- `main.css`, in `:root` und `.dark`: `--ui-warning: var(--status-tentative)`

Feste Warnfarben (`amber-…`, etwa in `profil/benachrichtigungen.vue`) durch die Tokens ersetzen.

## 3. Gelb als Schrift

`#ffb700` auf Weiß hat nur 1,75 : 1. Statt jede Stelle zu ändern, bekommt `text-primary` einen eigenen Wert. In `main.css`:

```css
@theme inline {
  --text-color-primary: var(--accent-text);
  --outline-color-primary: var(--accent-text);
}
```

- Im hellen Modus werden damit `text-primary` und Fokusrahmen mit `outline-primary` braun (`#7c3e0b`), auch in Nuxt-UI-Komponenten wie der Desktop-Navigation. Im dunklen Modus bleiben sie gelb.
- `bg-primary`, `border-primary`, `ring-primary` und `text-on-primary` ändern sich nicht. Mit Tailwind 4.3.5 geprüft, in der App noch nicht.
- Das Logo bleibt gelb (`text-yellow-500`).
- Übrige feste Flächen und Rahmen (`bg-yellow-500/…`, `border-yellow-500/…`) auf `bg-primary/…` und `border-primary/…` umstellen, feste `text-zinc-…` auf `text-muted` oder `text-dimmed`.

## 4. Navigation mit Beschriftung

„Events“ und „Meine Anmeldungen“ sind beide Kalender. Unter jedem Icon in `MobileNavBar` steht deshalb ein Wort. Die Höhe der Leiste bleibt gleich, also verschiebt sich sonst nichts.

| Element | Wert |
| --- | --- |
| Texte | Events, Beiträge, Anmeldungen, Profil |
| Leiste | Höhe `--mobile-nav-height` (62 px), Innenabstand 6 px, kein Abstand zwischen den Punkten |
| Punkt | 48 px hoch, mindestens 68 px breit, 8 px Innenabstand seitlich, `rounded-full` |
| Icon | 22 px, darunter 1 px Abstand |
| Schrift | 11 px, Zeilenhöhe 14 px, halbfett, einzeilig |
| Aktiv | Gelbe Fläche hinter Icon und Text, `text-on-primary`, gefülltes Icon |

- `NAV_ITEMS` bekommt dafür einen kurzen Text (`shortLabel`). Am Desktop steht weiter „Meine Anmeldungen“, ebenso als Titel der Seite.
- Der sichtbare Text ist der Name des Links, das `aria-label` entfällt.
- Die Leiste ist rund 310 px breit und passt bei 360 px. Vergrößert jemand die Schrift, darf sie nicht über den Rand laufen.

## 5. Zwei schwebende Leisten: erst testen

Filterleiste und Navigation liegen in der Event-Liste übereinander. Ob das stört, zeigt nur das echte Handy. Einige Tage nutzen und dann entscheiden:

| Beobachtung | Folge |
| --- | --- |
| Stört nicht | Nichts ändern |
| Ein zweiter Tipp auf die Filterleiste trifft die Navigation | Lösung A |
| Man sieht oben in der Liste zu wenig | Lösung B |

**Lösung A, Navigation wartet:** Springt die Liste nach einer Filteränderung an den Anfang, bleibt die Navigation noch 1 Sekunde nach dem letzten Tipp ausgeblendet. Die Filterleiste bleibt so lange unten stehen. War die Navigation beim Tipp schon sichtbar, ändert sich nichts. Neues Ereignis in `nav-bar-visibility.ts`, test-first.

**Lösung B, Filter oben:** Die Art-Filter kleben mobil unter der Kopfleiste, wie heute am Desktop, und scrollen nicht mit. Unten schwebt nur noch die Navigation. Das ändert das freigegebene Design und gilt dann für alle Seiten mit Filterleiste. Vor der Umsetzung zeichnen und mit Paul abstimmen.

## 6. Tickets

| Ticket | Inhalt | Hängt ab von |
| --- | --- | --- |
| 1 | Radien, feste Farben und `text-primary` an die zentralen Werte hängen (Teile 1 und 3) | alle vier Pakete |
| 2 | `--ui-radius` und Warnfarbe umstellen (Teile 1 und 2) | 1 |
| 3 | Navigation mit Beschriftung (Teil 4) | alle vier Pakete |
| 4 | Nur falls nötig: Lösung A | Test am Handy |

`docs/agents/design.md` in Ticket 2 ergänzen: Orange heißt Warnung oder „Vielleicht“, Gelb nie. `text-primary` ist im hellen Modus braun.

## 7. Abnahme

1. Diese Suche findet nichts mehr:
   `grep -rnE 'rounded-\[--|rounded-lg|[" ]rounded[" ]|(bg|border)-(yellow|amber)-|text-(amber|zinc)-' app --include=*.vue --include=*.ts`
   Ausnahme: der Griff in `AppSheet` und OG-Bilder.
2. `--ui-radius` testweise auf `1rem`: Alle Ecken außer Sheet, Schwebendem und Avataren verändern sich sichtbar. Danach zurücksetzen.
3. Event-Liste mit knapper Frist und Priorität sieht aus wie `screens/vergleich.png`, dunkel und hell.
4. Detailseite: Leiste mit „Vielleicht“, Anmelde-Sheet und Coach-Sheet zeigen dasselbe Orange, klar unterscheidbar von Rot.
5. Heller Modus: Kein gelber Text auf Weiß mehr, auch nicht in Header, Menü, Login und Installieren. Fokusrahmen sind mit der Tastatur gut sichtbar.
6. Navigation bei 360 px auf allen vier Seiten, auch mit vergrößerter Schrift, wie `screens/navigation-360.png`.
7. Alle Seiten einmal durchsehen, auch Admin und Superuser, bei 360 px und am Desktop.

## Nicht Teil dieser Spec

- Statusleiste (`theme-color`): steht in #343
- Seitenübergänge, Ziehen zum Aktualisieren, Verhalten offline: stehen in #314
- Schriftarten, Schriftgrößen und Abstände

## Bilder

| Datei | Zeigt |
| --- | --- |
| `screens/vergleich.png` | Event-Liste mit der ruhigeren Zeile und allen Sonderfällen, vorher und nachher, dunkel und hell |
| `screens/navigation-360.png` | Navigation bei 360 px: heute, neu, neu mit „Anmeldungen“ aktiv, dazu die verworfene Variante mit anderem Icon |

„Vorher“ und „Heute“ meinen den bisherigen Entwurf mit 2,4 px. `navigation-360.png` zeigt noch die alte Zeile, dort zählt nur die Navigation.
