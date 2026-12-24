# Event-Kommentare auf eigener Seite statt inline oder als Overlay

Die Event-Detailseite zeigt nur eine Vorschau der Kommentare (angehefteter und neuester Kommentar, Anzahl). Der Chat liegt auf einer eigenen Seite unterhalb des Events (`/:id/kommentare`), auf Handy und Desktop gleich. Benachrichtigungen verlinken direkt dorthin, alte Links mit `#kommentare` werden umgeleitet.

Der Chat braucht den unteren Bildschirmrand für die Eingabezeile, dort schweben auf der Detailseite aber Anmelde-Leiste und Navigation. Als Seite funktionieren Zurück-Geste und Direktlinks ohne Sonderlogik, und die vorhandene Scroll-Logik (Seiten-Scroll) bleibt gültig.

## Considered Options

- **Eigene Seite** *(gewählt)*: gleiches Muster wie die Beitragsseite. Preis: Beim Zurückgehen wird die Detailseite neu aufgebaut; Daten müssen aus dem Cache kommen und die Scrollposition wiederhergestellt werden.
- **Vollbild-Overlay**: Detailseite bleibt stehen. Verlangt aber einen eigenen Scrollbereich mit fester Eingabezeile (auf iOS mit Tastatur fehleranfällig), den Umbau der Scroll-Logik und eine Sonderbehandlung für Direktlinks.
- **Inline mit Fenster der letzten 6** (ADR 0007): macht die Seite lang, die Eingabezeile konkurriert mit den schwebenden Leisten.
