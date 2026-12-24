# Cockpit

Persönliche Web-App für Handy und Laptop: Startseite mit dem Wichtigsten aus jedem Lebensbereich, dazu eigene Seiten. Das vollständige Briefing liegt lokal in `BRIEFING.md` und ist nicht im Repository. Lies es, wenn es vorhanden ist.

## Zusammenarbeit

- Antworte auf Deutsch, mit richtigen Umlauten, ohne Emojis und ohne Fachjargon. Erkläre Entscheidungen kurz.
- Arbeite in Schritten und warte nach jedem Schritt auf ein Okay.
- Stelle offene Fragen einzeln, nur die für den aktuellen Schritt.
- Eingaben kommen oft per Diktat. Bei möglichen Hörfehlern nachfragen.

## Bedienung (wichtigste Regel)

- Abhaken braucht einen Tipp, alles andere höchstens zwei.
- Fälliges ist direkt auf der Startseite abhakbar. Ganze Blöcke schließt ein Tipp ab.
- Kein Bestätigungsfenster, dafür immer "Rückgängig".
- Keine langen Formulare. Ein To-do ist eine Zeile Text, das Datum wird aus dem Text erkannt.
- Normale Textfelder (Diktat über die Tastatur), Schriftgröße in Feldern mindestens 16 px.
- Tippflächen mindestens 44 px, Wichtiges im unteren Bereich.
- Die Oberfläche reagiert sofort, gespeichert wird im Hintergrund.
- Listen springen beim Abhaken nicht: Erledigtes bleibt an seinem Platz und wird nur abgedunkelt.

## Look

- Dunkel, Ringe, Verläufe, Diagramme. Ruhige Übergänge, wenig Text.
- Gewählter Aufbau ist "Ring": Jede Seite beginnt mit einem großen Ring und einer Zahl in der Mitte, darunter Karten mit Listen. Am Laptop steht der Ring links, die Listen rechts. Die Regeln dafür stehen in `css/ring.css`.
- Fälliges nie nur über Farbe zeigen, immer auch mit Text.
- Seiten ohne Daten zeigen "Kommt später", nie erfundene Zahlen.
- Farben und Abstände stehen als Variablen in `css/basis.css`.

## Technik

- Reines HTML, CSS und JavaScript, kein Build, kein Server. `index.html` muss per Doppelklick laufen, deshalb klassische Skripte statt Module.
- Laden und Speichern liegt getrennt von der Oberfläche in `js/speicher.js`.
- Lokale Speicher-Schlüssel beginnen mit `cockpit.`.
- Alles gehört unter den Namensraum `window.Cockpit`.
- Jede Seite hat eine eigene Datei: `js/start.js`, `js/routinen.js`, `js/todos.js`, `js/ziele.js`. Gerechnet wird in `js/logik.js`, gezeichnet aus Bausteinen in `js/teile.js`, Zustand und Aktionen liegen in `js/app.js`, Eingabezeile, Blatt und Meldung in `js/bedienung.js`.
- Auf der Routinen-Seite wird für den gewählten Tag abgehakt (heute oder einer der sechs Tage davor). Fälligkeit, Zuletzt und Schnitt zeigen immer den Stand von heute.
- Gerechnet wird immer in deutscher Zeit (Europe/Berlin), egal wo das Gerät steht. Der Tag wechselt um 3 Uhr nachts.
- Ein Ziel hat Startwert, Stand und Zielwert. Der Fortschritt rechnet vom Start zum Ziel, auch wenn der Wert sinken soll. Ein neues Ziel ist eine Zeile Text, Zahl und Termin werden erkannt.
- Die Zählregeln sind mit Tests abgesichert: `node werkzeug/test-logik.mjs`. Nach jeder Änderung an `js/logik.js` laufen lassen.
- `vorschau.html` ist nur ein Werkzeug zum Ausprobieren in Handy- und Laptopansicht.
- Vorschau für Tests: `node werkzeug/vorschau-server.mjs`, dann `http://localhost:4173`.

## Daten

- Echte Daten liegen nur im Ordner `daten/`, der in der `.gitignore` steht: `routinen.json` (die aktiven Routinen aus Notion), `routinen.js` (derselbe Inhalt, damit der Start per Doppelklick geht) und `ziele-start.js` (die ersten Ziele, wird einmal übernommen).
- Erledigtes, To-dos, Ziele und der Leitsatz liegen im Browser unter `cockpit.v1.daten`.
- Routinen werden in Notion festgelegt und in der App nur abgehakt. Auffrischen: Liste über den Notion-Connector lesen, nur Status "Aktiv" in `daten/routinen.json` schreiben (Kennung ist die Notion-Kennung der Seite), dann `node werkzeug/routinen-schreiben.mjs`. Fehlt eine Routine in der Liste, bleibt ihr Verlauf gespeichert.
- `js/beispieldaten.js` enthält erfundene Daten. Sie erscheinen nur mit `?beispiel=1` (in der Vorschau: "Beispiel") und liegen getrennt unter `cockpit.v1.beispiel.daten`.
- Einträge werden nie entfernt, sondern als gelöscht markiert. Jeder Eintrag hat eine Kennung und einen Zeitstempel.

## Sicherheit

- Im Repository stehen nie persönliche Daten, Tokens oder Schlüssel, auch nicht in alten Versionen. Vor jedem Veröffentlichen prüfen, auch die Autor-Angaben der Commits.
- `BRIEFING.md` und `lokal.js` stehen in der `.gitignore` und bleiben dort.
- Nie im Chat nach Tokens oder Passwörtern fragen und sie nie in eine Datei schreiben.
- Nie speichern: Passwörter, IBAN, Kartennummern, Ausweisnummern, Befunde.
- In Notion nichts löschen, was nicht selbst angelegt wurde.

## Fertig ist ein Schritt erst, wenn

- alles bei 390 px Breite und am Laptop ohne seitliches Scrollen läuft, belegt mit Screenshots,
- Abhaken, Rückgängig, Anlegen und Ändern getestet sind und nach dem Neuladen stimmen,
- Testeinträge wieder entfernt sind.
