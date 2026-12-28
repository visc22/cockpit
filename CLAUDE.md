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
- Gewählter Aufbau ist "Ring": Jede Seite beginnt mit einem großen Ring und einer Zahl in der Mitte, darunter Karten mit Listen. Am Laptop steht der Ring links, die Listen rechts. Die Regeln dafür stehen in `css/ring.css`. Ausnahme Vision Board: Dort steht statt des Rings ein großes Bild (`css/vision.css`).
- Fälliges nie nur über Farbe zeigen, immer auch mit Text.
- Seiten ohne Daten zeigen "Kommt später", nie erfundene Zahlen.
- Farben und Abstände stehen als Variablen in `css/basis.css`.

## Technik

- Reines HTML, CSS und JavaScript, kein Build, kein Server. `index.html` muss per Doppelklick laufen, deshalb klassische Skripte statt Module.
- Laden und Speichern liegt getrennt von der Oberfläche: `js/speicher.js` (auf dem Gerät), `js/abgleich.js` (Zusammenführen und Ablauf), `js/github.js` (nur das Gespräch mit GitHub). Bei einem Umzug ändert sich nur `js/github.js`.
- Lokale Speicher-Schlüssel beginnen mit `cockpit.`.
- Alles gehört unter den Namensraum `window.Cockpit`.
- Jede Seite hat eine eigene Datei: `js/start.js`, `js/routinen.js`, `js/todos.js`, `js/ziele.js`, `js/vision.js`, `js/wissen.js`, `js/sport.js`, `js/einstellungen.js`. Gerechnet wird in `js/logik.js`, gezeichnet aus Bausteinen in `js/teile.js`, Zustand und Aktionen liegen in `js/app.js`, Eingabezeile, Blatt und Meldung in `js/bedienung.js`.
- Auf den Seiten Routinen und Sport wird für den gewählten Tag abgehakt (heute oder einer der sechs Tage davor). Fälligkeit, Zuletzt und Schnitt zeigen immer den Stand von heute.
- Gerechnet wird immer in deutscher Zeit (Europe/Berlin), egal wo das Gerät steht. Der Tag wechselt um 3 Uhr nachts.
- Ein Ziel hat Startwert, Stand und Zielwert. Der Fortschritt rechnet vom Start zum Ziel, auch wenn der Wert sinken soll. Ein neues Ziel ist eine Zeile Text, Zahl und Termin werden erkannt.
- Die Zählregeln sind mit Tests abgesichert: `node werkzeug/test-logik.mjs`. Nach jeder Änderung an `js/logik.js` laufen lassen.
- Der Abgleich ist mit einem nachgebauten GitHub getestet: `node werkzeug/test-abgleich.mjs`. Nach jeder Änderung an `js/abgleich.js`, `js/bilder.js`, `js/github.js` oder `js/speicher.js` laufen lassen.
- Online startet die App aus einer Kopie auf dem Gerät (`sw.js`), damit sie ohne Internet läuft. Vor jedem Veröffentlichen `node werkzeug/version-schreiben.mjs` laufen lassen, sonst kommt die Änderung auf den Geräten nicht an. Ein Gerät sucht beim Öffnen höchstens alle fünf Minuten nach einer neuen Fassung und zeigt sie erst beim nächsten Öffnen.
- Vision Board: Satz, Ziel und Maße stehen in `daten.json` unter `vision`, das Bild selbst liegt als `bilder/<Kennung>.jpg` im Daten-Repository und auf jedem Gerät in der Browser-Datenbank `cockpit.v1.bilder`. `js/bilder.js` verkleinert (längste Seite 1600 Bildpunkte, Aufnahmeort fällt weg) und gleicht ab. Ein Bild ändert sich nie, ein anderes Bild ist ein neuer Eintrag. Oben steht jeden Tag ein anderes, auf allen Geräten dasselbe.
- Wissen ist eine Bibliothek: Bücher, Artikel, Videos, Podcasts in `daten.json` unter `bibliothek`. Stand ist `will`, `laeuft` oder `fertig`, dazu Sterne (0 heißt nicht bewertet) und ein eigener Satz. Der Ring zeigt die zwölf Monate, die Zahl zählt, was dieses Jahr fertig wurde. Gerade Fertiges bleibt an seinem Platz, bis die Seite gewechselt wird. `erkenneWissen()` liest Art, Autor, Stand und Sterne aus einer Zeile. Im Zweifel bleibt der Text ein Titel.
- Zusammenfassung und eigener Podcast gibt es nur bei Büchern. Sie stehen mit den Links auf andere Sammlungen in `wissen.json` im Daten-Repository. Die App liest diese Datei nur. Buchdateien selbst kommen nie in die App.
- Bei einem Eintrag nur aus einem Link steht `titelOffen: true`. Den echten Titel trägt die GitHub Action nach, die App ruft keine fremden Seiten auf.
- Sport: Der Ring zählt die Einheiten der Woche, eingetragen wird mit einem Tipp auf der Auswahl unter der Tagesreihe. Gym ist die Routine aus Notion (Bereich "Sport"), derselbe Haken wie auf Startseite und Routinen-Seite. Fußball ist freiwillig: eine freie Einheit (`FREIE_EINHEITEN` in `js/logik.js`), gespeichert in `erledigt` mit `routineId: "sport-fussball"`. Sie zählt nie zum Wochenziel und erscheint nie als offen oder verpasst.
- Schlaf, Gewicht und Körperfett auf der Sport-Seite kommen vom iPhone aus `gesundheit.json`. Die App liest sie nur und wertet nicht medizinisch. Nicht auf die Seite gehören Körpermaße, Essen und Befunde. Das Schlafziel kommt aus dem Ziel zum Schlaf, sonst gelten acht Stunden.
- `vorschau.html` ist nur ein Werkzeug zum Ausprobieren in Handy- und Laptopansicht.
- Vorschau für Tests: `node werkzeug/vorschau-server.mjs`, dann `http://localhost:4173`.

## Daten

- Echte Daten liegen nur im Ordner `daten/`, der in der `.gitignore` steht: `routinen.json` (die aktiven Routinen aus Notion), `routinen.js` (derselbe Inhalt, damit der Start per Doppelklick geht) und `ziele-start.js` (die ersten Ziele, wird einmal übernommen).
- Erledigtes, To-dos, Ziele, Bibliothek und der Leitsatz liegen im Browser unter `cockpit.v1.daten`.
- Routinen werden in Notion festgelegt und in der App nur abgehakt. Sie kommen online automatisch (siehe Notion). Fehlt eine Routine in der Liste, bleibt ihr Verlauf gespeichert. Für den Start per Doppelklick am Laptop gibt es eine eigene Kopie: `daten/routinen.json` ändern, dann `node werkzeug/routinen-schreiben.mjs`.
- Das Daten-Repository liegt lokal unter `daten/online/` und ist ein eigenes Git. Dort immer erst `git pull`, denn Geräte und Notion-Abgleich speichern laufend hinein. `daten.json` dort nie von Hand ändern.
- `js/beispieldaten.js` enthält erfundene Daten. Sie erscheinen nur mit `?beispiel=1` (in der Vorschau: "Beispiel") und liegen getrennt unter `cockpit.v1.beispiel.daten`.
- Gemeinsamer Stand (ab Schritt 3): privates Repository `cockpit-daten` mit `daten.json` (Erledigtes, To-dos, Ziele, Vision Board, Bibliothek, Leitsatz, Name), `routinen.json`, `wissen.json` und `gesundheit.json` (alle drei liest die App nur). Den Zugang gibt der Nutzer je Gerät in den Einstellungen ein, er liegt unter `cockpit.v1.einstellung.zugang` und nie in einer Sicherung.
- Zusammengeführt wird pro Eintrag, der jüngere Zeitstempel gilt. Zeitstempel eines Eintrags nur über `beruehre()` in `js/app.js` setzen. Felder, die die App nicht kennt, bleiben erhalten. Eine beschädigte Datei wird nie überschrieben.
- Die Vorschau am Laptop bleibt unverbunden, damit Testklicks nie in den echten Daten landen.
- Persönliche Bilder liegen nur im Daten-Repository, nie im öffentlichen. Gelöschte Bilder verschwinden aus der App, die Datei bleibt im Daten-Repository. Die Beispielbilder sind gezeichnet.
- Einträge werden nie entfernt, sondern als gelöscht markiert. Jeder Eintrag hat eine Kennung und einen Zeitstempel.

## Notion

- Die App spricht nie selbst mit Notion. Im Daten-Repository läuft eine GitHub Action (`.github/workflows/notion.yml`, Skript `notion/abgleich.mjs`): alle zwei Stunden, auf Knopfdruck und wenn die App sie anstößt (beim Öffnen höchstens alle zehn Minuten, nach geänderten To-dos oder Einträgen der Bibliothek beim Verlassen).
- To-dos und Bibliothek gehen in beide Richtungen, Routinen, Zusammenfassungen und eigene Podcasts nur von Notion in die App. `notion-stand.json` merkt sich den letzten gemeinsamen Stand je Eintrag, damit klar ist, welche Seite sich geändert hat.
- In Notion wird nie gelöscht: In der App Gelöschtes bekommt dort den Status "Gelöscht".
- Der Notion-Zugang darf nur die Listen "To-dos", "Routinen" und "Bibliothek" sehen. Fehlt der Zugriff auf die Bibliothek, läuft der Rest weiter. Sein Schlüssel liegt als Secret `NOTION_SCHLUESSEL` im Daten-Repository, der Nutzer trägt ihn selbst ein.
- Tests: `node daten/online/notion/test.mjs`. Nach jeder Änderung am Skript laufen lassen. Im Protokoll der Action stehen nur Zahlen, nie Inhalte.

## Schlaf und Gewicht vom iPhone

- Weg: Oura schreibt in Apple Health, ein Kurzbefehl auf dem iPhone schickt die letzten sieben Tage an das Daten-Repository (`repository_dispatch`, Art `gesundheit`). Dort sortiert eine GitHub Action sie ein (`.github/workflows/gesundheit.yml`, Skript `gesundheit/empfang.mjs`) und schreibt `gesundheit.json`. Die Anleitung für den Nutzer ist `gesundheit/ANLEITUNG.md` im Daten-Repository.
- Die Schnittstelle von Oura wird nicht benutzt: Ihr Vertrag erlaubt nicht, die Daten an eine KI zu geben oder dauerhaft zu speichern. HRV, Ruhepuls und die Werte von Oura fehlen deshalb.
- Eine Nacht gehört zu dem Tag, an dem man aufwacht. Doppeltes zählt einmal, Quellen werden nie gemischt, Oura geht vor. Unverständliches wird nicht geraten: Der Grund steht unter `fehler`, die App zeigt ihn an, die letzte Lieferung liegt in `gesundheit/unklar.json`.
- Gesundheitszahlen liegen nur im Daten-Repository und auf den Geräten, nie im öffentlichen. Im Protokoll der Action stehen nur Zahlen, nie Inhalte.
- Tests: `node daten/online/gesundheit/test.mjs`. Nach jeder Änderung am Skript laufen lassen.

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
