# Drei Stufen für Benachrichtigungen, E-Mail als Ersatz für Push

Jede Art von Benachrichtigung gehört zu einer Stufe, und die Stufe bestimmt den Standard je Kanal:

| Stufe | E-Mail | Push |
|---|---|---|
| Wichtig | immer (Pflicht) | an, abschaltbar |
| Persönlich | an, solange kein Push-Gerät verbunden ist | an, abschaltbar |
| Nebenbei | aus, zuschaltbar | an, abschaltbar |

Es gilt der Reihe nach: Pflicht, eigene Wahl des Mitglieds, Standard der Stufe. Die Regel steht einmal, in `channelStates` (`shared/utils/notification/notification-channels.ts`). Versand und Einstellungen fragen beide sie. Eine Art kann einen Kanal weglassen (`channelRules` in der Registry), dann gibt es ihn für sie weder im Versand noch in den Einstellungen: „Neues Event“ kommt nur als Push.

Zwei Ausnahmen von den Stufen gibt es. Die täglichen LADV-Todos für Coaches gehören zu „Nebenbei“, kommen ohne eigene Wahl aber per E-Mail statt per Push. Das sagt `defaultChannel` in der Registry, die Regel bleibt `channelStates`. Und der E-Mail-Schalter bei „Neues Event“ meint die Wochenübersicht mit einem eigenen Standard (`GLOSSARY.md`, „Wochenübersicht“). Dieser Standard steht in `weeklyEmailState` neben `channelStates` und gilt ebenfalls für Versand und Einstellungen. Wer die Übersicht bekommt, entscheidet sich beim Anlegen des Versands (`preselected` in der Registry), nicht erst in der Queue.

Vorher legte jede Art ihre Standards je Kanal selbst fest, und fast alles kam doppelt. Wer viele Mails bekommt, liest irgendwann keine mehr. Zugleich hatten bei der Einführung nur 5 von 108 aktiven Mitgliedern ein Push-Gerät, also darf ohne Push nichts Persönliches verloren gehen (#498).

## Considered Options

- **Stufen mit E-Mail als Ersatz** *(gewählt)*: Doppelt kommt nur Wichtiges, ohne Push geht nichts Persönliches verloren. Preis: Der Stand der E-Mail hängt an den Geräten. Die Einstellungen müssen das erklären und nach dem Verbinden oder Trennen neu laden.
- **Standards je Art und Kanal** (vorher): im Einzelfall frei, aber ohne Linie. Jede neue Art stellt die Frage neu.
- **Alles per E-Mail, Push nur als Zugabe**: Niemand verpasst etwas, die Menge der Mails bleibt aber.

Für den Ersatz bei „Persönlich“:

- **Es zählt, ob ein Gerät verbunden ist** *(gewählt)*: Wer Push für ein Thema ausschaltet, will davon weniger und bekommt nicht plötzlich E-Mails.
- **Es zählt, ob Push für das Thema an ist**: Jedes Ausschalten von Push schaltete eine E-Mail ein.

## Consequences

- Gespeichert wird nur der Kanal, den das Mitglied umgelegt hat. Ein mitgespeicherter automatischer Stand gälte fortan als eigene Wahl und folgte den Geräten nicht mehr.
- Push ist nirgends mehr Pflicht, auch nicht bei Ankündigungen (Ergänzung zu ADR-0004). Deren E-Mail bleibt es.
- Alle Arten eines Themas haben dieselbe Stufe, sonst hätte das Thema keinen gemeinsamen Stand. Ein Test prüft das.
- Dass ein Gerät abgelaufen ist, zeigt erst der Versuch, es zu erreichen. Die E-Mail als Ersatz entsteht deshalb auch noch beim Senden, nach derselben Regel (`emailReplacesLostPush`).
