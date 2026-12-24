# Formulare, Tastatur und Entwürfe

Ergänzt `design.md`.

## Tastatur

- Felder vor dem Ausblenden `blur()`en. Safari meldet sonst kein `focusout`, und die Navigation bleibt weg.
- iOS öffnet die Tastatur nur, wenn das Feld noch im Tipp selbst den Fokus bekommt. Es muss also schon im Dokument stehen (Vorbild `openSearch` in `AppTopBar`).
- Android lässt den Fokus im Feld, wenn man nur die Tastatur schließt. Das Feld gibt ihn dann selbst ab, sonst bleibt die Navigation weg.
- `useNavBarTracking` misst in `MobileNavBar`, für Gäste in `EventLoginBar`. Schwebt auf einer anderen Gast-Seite etwas über einem Eingabefeld, muss sie es selbst starten.

## Eingaben

- `AppFormPage` braucht `mobileNav: false`, aber nur, solange die Eingabe da ist: `route.meta.mobileNav` nach dem Einhängen umstellen (Vorbild Beitrag, etwa bei „gelöscht“).
- Felder für Datum und Uhrzeit melden beim Tippen und Drehen Zwischenwerte, auch leere. Was davon abhängt, vom Stand beim Betreten des Felds aus rechnen (Vorbild `EventForm`).
- Beim Bearbeiten nur das Geänderte senden. Kommt währenddessen ein neuerer Stand an, bleiben die eigenen Änderungen, alles andere folgt ihm (Vorbild `app/pages/events/[id]/bearbeiten.vue`).
- Wer nach dem Speichern weiterleitet, hält den Button gesperrt, bis die nächste Seite da ist. Sonst speichert ein zweiter Tipp noch einmal (Vorbild `ThreadsThreadForm`).

## Entwürfe

- `useFormDraft` bekommt einen eigenen Schlüssel und eigene `DraftRules`. Eine neue Art in `DRAFT_KINDS` eintragen, sonst löscht das Ausloggen sie nicht.
- Vorbilder: `thread-draft.ts` speichert den ganzen Text und weist auf fremde Änderungen hin, `event-draft.ts` nur die geänderten Felder.
- Senden nur über `send`: Wer währenddessen zurückgeht und das Formular wieder öffnet, findet es gesperrt, bis das Ergebnis da ist.

## Event-Formular

- Ein neues Feld braucht einen Eintrag in `eventFormValues` und `eventFields` (`event-form.ts`), in `FIELD_CHECKS` (`event-draft.ts`) und in den Schemas von `POST` und `PATCH /api/events`. Fehlt es im Schema, verwirft der Server es still.
- Uhrzeiten und letzter Tag schließen sich aus. Werte deshalb nur über `withChanges`, `moveStart`, `moveFirstDay` und `switchMultiDay` zusammensetzen.
- Ob ein Event vergangen ist, sagt `isEventPast`, in Abfragen `lastDayColumn`. `isDayPast` prüft nur einen einzelnen Tag.
