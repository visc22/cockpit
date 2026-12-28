/* Tests für die Zählregeln. Prüft js/logik.js ohne Browser. Aufruf: node werkzeug/test-logik.mjs
   Alle Daten hier sind erfunden. Der Stichtag ist Donnerstag, der 24.12.2026 (Montag der Woche: 21.12.). */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const fenster = {};
vm.runInContext(readFileSync(new URL("../js/logik.js", import.meta.url), "utf8"), vm.createContext({ window: fenster, Intl, Date, Math, console }));
const L = fenster.Cockpit.logik;

const HEUTE = "2026-12-24";
let anzahl = 0, fehler = 0, gruppe = "";
function bereich(name) { gruppe = name; console.log("\n" + name); }
function test(name, fn) {
  anzahl += 1;
  try { fn(); console.log("  ok    " + name); }
  catch (e) { fehler += 1; console.log("  FEHLER " + name + "\n         " + String(e.message).split("\n").join("\n         ")); }
}
const gleich = (ist, soll) => assert.deepEqual(JSON.parse(JSON.stringify(ist)), soll);

const routine = (id, rhythmus, zahl, block) => ({ id, name: id, block: block || "Woche", bereich: "Test", rhythmus, anzahl: zahl || null, reihenfolge: 1, schritte: "" });
const daten = (routinen, eintraege, todos, ziele) => ({
  routinen, todos: todos || [], ziele: ziele || [],
  erledigt: eintraege.map(([routineId, tag, geloescht], i) => Object.assign({ id: "e" + i, routineId, tag, zeit: "" }, geloescht ? { geloescht: true } : {}))
});
const status = (r, tage, heute) => L.routineStatus(r, tage.slice().sort(), heute || HEUTE);
/* Jedes To-do ist eine Sekunde nach dem vorigen angelegt, damit die Reihenfolge feststeht */
let todoNr = 0;
const todo = (id, faellig, erledigtAm, mehr) => Object.assign({ id, text: id, faellig, erledigtAm: erledigtAm || null, angelegt: "2026-12-01T10:00:" + String(10 + (todoNr++ % 50)) + "Z", geaendert: "" }, mehr || {});

/* ------------------------------------------------------------------ */
bereich("Rhythmus \"alle X Tage\"");
const bad = routine("bad", "alle X Tage", 7);

test("einen Tag vor Ablauf noch nicht fällig", () => {
  const st = status(bad, ["2026-12-18"]);
  assert.equal(st.faellig, false);
  assert.equal(st.inTagen, 1);
  assert.equal(L.intervallText(bad, st), "morgen fällig");
});
test("genau X Tage nach dem letzten Erledigen fällig", () => {
  const st = status(bad, ["2026-12-17"]);
  assert.equal(st.faellig, true);
  assert.equal(st.ueber, 0);
  assert.equal(L.intervallText(bad, st), "heute fällig");
});
test("danach zählt die Anzeige die Tage seit der Fälligkeit", () => {
  assert.equal(L.intervallText(bad, status(bad, ["2026-12-16"])), "seit gestern fällig");
  assert.equal(L.intervallText(bad, status(bad, ["2026-12-14"])), "seit 3 Tagen fällig");
});
test("Versäumtes staut sich nicht an: nach langer Pause nur einmal fällig", () => {
  const vorher = L.uebersicht(daten([bad], [["bad", "2026-11-01"]]), HEUTE);
  gleich(vorher.ring.tag, { ist: 0, soll: 1 });
  const danach = L.uebersicht(daten([bad], [["bad", "2026-11-01"], ["bad", HEUTE]]), HEUTE);
  gleich(danach.ring.tag, { ist: 1, soll: 1 });
  const st = status(bad, ["2026-11-01", HEUTE]);
  assert.equal(st.faellig, false);
  assert.equal(L.intervallText(bad, st), "heute erledigt");
  const morgen = status(bad, ["2026-11-01", HEUTE], "2026-12-25");
  assert.equal(morgen.faellig, false);
  assert.equal(morgen.inTagen, 6);
});
test("neue Routine ohne Eintrag: \"noch nie gemacht\", nicht überfällig, zählt nicht im Tagesring", () => {
  const st = status(bad, []);
  assert.equal(st.nie, true);
  assert.equal(st.faellig, false);
  assert.equal(L.intervallText(bad, st), "noch nie gemacht");
  gleich(L.uebersicht(daten([bad], []), HEUTE).ring.tag, { ist: 0, soll: 0 });
});
test("tatsächlicher Durchschnitt erst ab drei Einträgen", () => {
  assert.equal(status(bad, ["2026-12-01"]).schnitt, null);
  assert.equal(status(bad, ["2026-12-01", "2026-12-08"]).schnitt, null);
  assert.equal(status(bad, ["2026-12-01", "2026-12-08", "2026-12-17"]).schnitt, 8);
  assert.equal(status(bad, ["2026-11-20", "2026-12-01", "2026-12-08", "2026-12-17"]).schnitt, 9);
});
test("gelöschte Einträge (Rückgängig) zählen nicht", () => {
  const u = L.uebersicht(daten([bad], [["bad", "2026-12-10"], ["bad", HEUTE, true]]), HEUTE);
  gleich(u.ring.tag, { ist: 0, soll: 1 });
});

/* ------------------------------------------------------------------ */
bereich("Nachträglich abhaken");
test("gestern nachgetragen: heute nicht mehr fällig, nächste Fälligkeit rechnet ab gestern", () => {
  const vorher = status(bad, ["2026-12-10"]);
  assert.equal(vorher.faellig, true);
  const st = status(bad, ["2026-12-10", "2026-12-23"]);
  assert.equal(st.faellig, false);
  assert.equal(st.erledigtHeute, false);
  assert.equal(st.tageSeit, 1);
  assert.equal(st.inTagen, 6);
});
test("der Ring des gewählten Tages zählt den Nachtrag, der von heute nicht", () => {
  const d = daten([bad], [["bad", "2026-12-10"], ["bad", "2026-12-23"]]);
  const seite = L.routinenSeite(d, "2026-12-23", HEUTE);
  assert.equal(seite.istHeute, false);
  assert.equal(seite.tagWort, "Gestern");
  gleich(seite.ring.tag, { ist: 1, soll: 1 });
  assert.equal(seite.gruppen[0].eintraege[0].an, true);
  assert.equal(seite.gruppen[0].eintraege[0].zuletzt, 1);
  gleich(L.routinenSeite(d, HEUTE, HEUTE).ring.tag, { ist: 0, soll: 0 });
});
test("vor dem Nachtrag war die Routine an dem Tag offen", () => {
  const seite = L.routinenSeite(daten([bad], [["bad", "2026-12-10"]]), "2026-12-23", HEUTE);
  gleich(seite.ring.tag, { ist: 0, soll: 1 });
});
test("die Tagesreihe zeigt die letzten sieben Tage bis heute", () => {
  const seite = L.routinenSeite(daten([bad], []), HEUTE, HEUTE);
  gleich(seite.tage7.map((t) => t.tag), ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
  gleich(seite.tage7.map((t) => t.kurz), ["Fr", "Sa", "So", "Mo", "Di", "Mi", "Do"]);
});

/* ------------------------------------------------------------------ */
bereich("Rhythmus \"X-mal pro Woche\"");
const kraft = routine("kraft", "X-mal pro Woche", 4);

test("die Woche geht von Montag bis Sonntag", () => {
  const tage = ["2026-12-20", "2026-12-21", "2026-12-23"]; /* Sonntag der Vorwoche, Montag, Mittwoch */
  const st = status(kraft, tage);
  assert.equal(st.anzahl, 2);
  assert.equal(st.ziel, 4);
  assert.equal(status(kraft, tage.concat("2026-12-27"), "2026-12-27").anzahl, 3); /* Sonntag gehört noch dazu */
  assert.equal(status(kraft, tage.concat("2026-12-27"), "2026-12-28").anzahl, 0); /* Montag beginnt neu */
});
test("im Tagesring zählt eine Einheit nur an dem Tag, an dem sie gemacht wurde", () => {
  gleich(L.uebersicht(daten([kraft], [["kraft", "2026-12-21"]]), HEUTE).ring.tag, { ist: 0, soll: 0 });
  gleich(L.uebersicht(daten([kraft], [["kraft", HEUTE]]), HEUTE).ring.tag, { ist: 1, soll: 1 });
});
test("im Wochenring zählt das Ziel, mehr als das Ziel füllt ihn nicht über", () => {
  gleich(L.uebersicht(daten([kraft], [["kraft", "2026-12-21"], ["kraft", "2026-12-23"]]), HEUTE).ring.woche, { ist: 2, soll: 4 });
  const viel = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"].map((t) => ["kraft", t]).concat([["kraft", "2026-12-25"]]);
  gleich(L.uebersicht(daten([kraft], viel), "2026-12-25").ring.woche, { ist: 4, soll: 4 });
});
test("tatsächlicher Schnitt pro Woche erst ab drei Einträgen, aus den vollen Wochen", () => {
  const schnitt = (tage) => L.routinenSeite(daten([kraft], tage.map((t) => ["kraft", t])), HEUTE, HEUTE).gruppen[0].eintraege[0].schnitt;
  assert.equal(schnitt(["2026-12-21", "2026-12-23"]), null);
  /* Woche ab 7.12.: drei Einheiten, Woche ab 14.12.: vier, die laufende Woche zählt nicht mit */
  assert.equal(schnitt(["2026-12-07", "2026-12-09", "2026-12-11", "2026-12-14", "2026-12-15", "2026-12-17", "2026-12-19", "2026-12-21"]), 3.5);
});

/* ------------------------------------------------------------------ */
bereich("Rhythmus \"täglich\"");
const morgens = routine("morgens", "täglich", null, "Morgen"), abends = routine("abends", "täglich", null, "Abend");

test("die letzten sieben Tage als Punkte, der letzte ist heute", () => {
  const st = status(morgens, ["2026-12-18", "2026-12-21", HEUTE]);
  gleich(st.letzte7, [true, false, false, true, false, false, true]);
  assert.equal(st.erledigtHeute, true);
});
test("tägliche Routinen zählen jeden Tag im Tagesring", () => {
  const u = L.uebersicht(daten([morgens, abends], [["morgens", HEUTE]]), HEUTE);
  gleich(u.ring.tag, { ist: 1, soll: 2 });
  gleich(u.ring.woche, { ist: 1, soll: 14 });
  assert.equal(u.morgen.erledigt, 1);
  assert.equal(u.abend.erledigt, 0);
  assert.equal(u.routinenOffen, 1);
});

/* ------------------------------------------------------------------ */
bereich("Tageswechsel um 3 Uhr, deutsche Zeit");
const um = (zeit) => { L.setzeUhr(() => new Date(zeit)); return L.heute(); };

test("im Winter: 2:59 Uhr zählt noch zum Vortag, 3:00 Uhr zum neuen Tag", () => {
  assert.equal(um("2026-12-25T01:59:00Z"), "2026-12-24");
  assert.equal(L.phase(), "Abend");
  assert.equal(um("2026-12-25T02:00:00Z"), "2026-12-25");
  assert.equal(L.phase(), "Morgen");
});
test("im Sommer gilt die Sommerzeit", () => {
  assert.equal(um("2026-07-01T00:59:00Z"), "2026-06-30");
  assert.equal(um("2026-07-01T01:00:00Z"), "2026-07-01");
});
test("es gilt die deutsche Zeit, egal wo das Gerät steht", () => {
  assert.equal(um("2026-12-24T22:30:00Z"), "2026-12-24"); /* 23:30 in Deutschland, in Tokio schon der 25. */
  assert.equal(L.jetzt().getHours(), 23);
  assert.equal(um("2026-12-24T05:30:00Z"), "2026-12-24"); /* 6:30 in Deutschland, in Los Angeles noch der 23. */
  assert.equal(L.phase(), "Morgen");
});
test("ab 15 Uhr steht der Abendblock oben", () => {
  um("2026-12-24T13:59:00Z");
  assert.equal(L.phase(), "Morgen");
  um("2026-12-24T14:00:00Z");
  assert.equal(L.phase(), "Abend");
});
test("die Vorschau kann Morgen und Abend vorgeben", () => {
  um("2026-12-24T11:00:00Z");
  L.setzeSimulation("abend");
  assert.equal(L.jetzt().getHours(), 21);
  assert.equal(L.heute(), "2026-12-24");
  L.setzeSimulation("morgen");
  assert.equal(L.jetzt().getHours(), 8);
  L.setzeSimulation(null);
});
L.setzeUhr(null);

/* ------------------------------------------------------------------ */
bereich("Pausierte oder gelöschte Routine");
test("der Verlauf bleibt erhalten und stört nicht", () => {
  const d = daten([kraft], [["weg", "2026-12-10"], ["weg", "2026-12-17"], ["kraft", HEUTE]]);
  const u = L.uebersicht(d, HEUTE);
  gleich(u.ring.tag, { ist: 1, soll: 1 });
  assert.equal(d.erledigt.length, 3);
  L.routinenSeite(d, HEUTE, HEUTE);
  assert.equal(d.erledigt.length, 3);
});
test("wird sie wieder aktiv, ist ihr Verlauf wieder da", () => {
  const weg = routine("weg", "alle X Tage", 7);
  const d = daten([kraft, weg], [["weg", "2026-12-10"], ["weg", "2026-12-17"]]);
  const x = L.uebersicht(d, HEUTE).intervall[0];
  assert.equal(x.st.tageSeit, 7);
  assert.equal(x.st.faellig, true);
});

/* ------------------------------------------------------------------ */
bereich("Datum im Text eines To-dos");
const datum = [
  ["Freitag Reifen wechseln", "Reifen wechseln", "2026-12-25"],
  ["15.01. Auto zum TÜV", "Auto zum TÜV", "2027-01-15"],
  ["31.12. Sekt kaufen", "Sekt kaufen", "2026-12-31"],
  ["morgen Oma anrufen", "Oma anrufen", "2026-12-25"],
  ["heute Abend Oma anrufen", "Oma anrufen (Abend)", "2026-12-24"],
  ["übermorgen Müll rausbringen", "Müll rausbringen", "2026-12-26"],
  ["in 3 Tagen Paket abholen", "Paket abholen", "2026-12-27"],
  ["in zwei Wochen Steuer abgeben", "Steuer abgeben", "2027-01-07"],
  ["nächste Woche Angebot einholen", "Angebot einholen", "2026-12-28"],
  ["Wochenende Keller aufräumen", "Keller aufräumen", "2026-12-26"],
  ["Zahnarzt am Montag", "Zahnarzt", "2026-12-28"],
  ["Donnerstag Sperrmüll", "Sperrmüll", "2026-12-31"],
  ["Blumen gießen", "Blumen gießen", null]
];
for (const [text, rest, faellig] of datum) {
  test("\"" + text + "\"", () => gleich(L.erkenneDatum(text, HEUTE), { text: rest, faellig }));
}

/* ------------------------------------------------------------------ */
bereich("To-dos");
test("die To-dos-Seite ordnet nach heute, diese Woche, später, ohne Datum und erledigt", () => {
  const d = daten([], [], [
    todo("alt", "2026-12-23"), todo("heute", HEUTE), todo("heuteFertig", HEUTE, HEUTE),
    todo("samstag", "2026-12-26"), todo("januar", "2027-01-05"), todo("irgendwann", null),
    todo("gesternFertig", "2026-12-22", "2026-12-23"), todo("langeHer", "2026-11-01", "2026-11-02"),
    todo("weg", HEUTE, null, { geloescht: true })
  ]);
  const s = L.todoSeite(d, HEUTE);
  const namen = (liste) => liste.map((t) => t.id);
  gleich(namen(s.listen.heute), ["alt", "heute", "heuteFertig"]);
  gleich(namen(s.listen.woche), ["samstag"]);
  gleich(namen(s.listen.spaeter), ["januar"]);
  gleich(namen(s.listen.ohne), ["irgendwann"]);
  gleich(namen(s.listen.erledigt), ["gesternFertig"]);
  assert.equal(s.ueberfaellig, 1);
  assert.equal(s.offen, 5);
  gleich(s.ring.tag, { ist: 1, soll: 3 });
  gleich(s.ring.woche, { ist: 2, soll: 5 });
  gleich(s.tage.map((t) => t.offen), [0, 0, 0, 2, 0, 1, 0]);
});
test("ein heute erledigtes To-do bleibt an seinem Platz", () => {
  const s = L.todoSeite(daten([], [], [todo("a", "2026-12-26", HEUTE), todo("b", null, HEUTE)]), HEUTE);
  assert.equal(s.listen.woche.length, 1);
  assert.equal(s.listen.ohne.length, 1);
  assert.equal(s.listen.erledigt.length, 0);
});
test("die Startseite zählt Routinen und heutige To-dos im selben Ring", () => {
  const u = L.uebersicht(daten([morgens], [["morgens", HEUTE]], [todo("alt", "2026-12-23"), todo("heute", HEUTE, HEUTE), todo("samstag", "2026-12-26")]), HEUTE);
  gleich(u.ring.tag, { ist: 2, soll: 3 });
  assert.equal(u.todosOffen, 2);
});

/* ------------------------------------------------------------------ */
bereich("Ziele");
test("Fortschritt, wenn der Wert steigen soll", () => {
  assert.equal(L.zielStand({ start: 0, ist: 6, soll: 12 }).anteil, 0.5);
  assert.equal(L.zielStand({ start: 5, ist: 13, soll: 21 }).anteil, 0.5);
  assert.equal(L.zielStand({ start: 0, ist: 14, soll: 12 }).erreicht, true);
});
test("Fortschritt, wenn der Wert sinken soll", () => {
  const st = L.zielStand({ start: 90, ist: 87.5, soll: 85 });
  assert.equal(st.anteil, 0.5);
  assert.equal(st.sinkt, true);
  assert.equal(L.zielStand({ start: 90, ist: 91, soll: 85 }).anteil, 0); /* schlechter als am Start: nie unter null */
  assert.equal(L.zielStand({ start: 90, ist: 84, soll: 85 }).erreicht, true);
});
test("ein Ziel als eine Zeile Text", () => {
  gleich(L.erkenneZiel("Umfang von 42,5 auf 40 cm bis 30.6.", HEUTE), { name: "Umfang", start: 42.5, soll: 40, einheit: "cm", termin: "2027-06-30", erkannt: "von-auf" });
  gleich(L.erkenneZiel("gewicht von 90 kg auf 85 kg", HEUTE), { name: "Gewicht", start: 90, soll: 85, einheit: "kg", termin: null, erkannt: "von-auf" });
  gleich(L.erkenneZiel("12 Bücher lesen bis 31.12.2027", HEUTE), { name: "12 Bücher lesen", start: 0, soll: 12, einheit: "Bücher", termin: "2027-12-31", erkannt: "zahl" });
  gleich(L.erkenneZiel("Selbstbewusster werden", HEUTE), { name: "Selbstbewusster werden", start: 0, soll: 100, einheit: "%", termin: null, erkannt: "ohne" });
  const bereichZiel = L.erkenneZiel("Umfang 40 bis 42 cm", HEUTE);
  assert.equal(bereichZiel.termin, null); /* "bis 42 cm" ist kein Termin */
  assert.equal(bereichZiel.name, "Umfang 40 bis 42 cm");
});
test("Zahlen lesen und schreiben wie im Deutschen", () => {
  assert.equal(L.leseZahl("72,5"), 72.5);
  assert.equal(L.leseZahl("72.5"), 72.5);
  assert.equal(L.leseZahl("10.000"), 10000);
  assert.equal(L.leseZahl(" 6,75 Std."), 6.75);
  assert.equal(L.leseZahl("keine"), null);
  assert.equal(L.zahlText(72.5), "72,5");
  assert.equal(L.zahlText(10000), "10.000");
  assert.equal(L.zahlText(6.256), "6,26");
});
test("Termin in Worten", () => {
  gleich(L.terminText(null, HEUTE), { text: "ohne Termin", vorbei: false });
  gleich(L.terminText("2026-12-30", HEUTE), { text: "bis 30.12. · noch 6 Tage", vorbei: false });
  gleich(L.terminText("2027-02-04", HEUTE), { text: "bis 4.2.2027 · noch 6 Wochen", vorbei: false });
  gleich(L.terminText("2027-06-30", HEUTE), { text: "bis 30.6.2027 · noch 6 Monate", vorbei: false });
  gleich(L.terminText("2026-12-20", HEUTE), { text: "Termin war am 20.12.", vorbei: true });
});
test("die Ziele-Seite: Startseiten-Ziele zuerst, Schnitt über alle, Gelöschtes fehlt", () => {
  const z = (id, ist, mehr) => Object.assign({ id, name: id, einheit: "", start: 0, ist, soll: 10, termin: null, schritt: "", verlauf: [{ tag: "2026-12-20", wert: ist }], angelegt: "2026-12-0" + id.length + "T10:00:00Z" }, mehr || {});
  const d = daten([], [], [], [z("a", 5, { startseite: false }), z("bb", 10), z("ccc", 0), z("dddd", 9, { geloescht: true })]);
  const s = L.zieleSeite(d, HEUTE);
  gleich(s.ziele.map((x) => x.z.id), ["bb", "ccc", "a"]);
  assert.equal(s.schnitt, 0.5);
  assert.equal(s.erreicht, 1);
  assert.equal(s.ziele[0].standVom, "vom 20.12.");
  gleich(L.uebersicht(d, HEUTE).zieleStart.map((x) => x.z.id), ["bb", "ccc"]);
});

/* ------------------------------------------------------------------ */
bereich("Vision Board");
const bildE = (id, tag, mehr) => Object.assign({ id, satz: id, zielId: null, tag, angelegt: tag + "T10:00:00Z", geaendert: "" }, mehr || {});
const mitBildern = (vision, ziele) => Object.assign(daten([], [], [], ziele), { vision, leitsatz: "Ruhig bleiben" });
test("ohne Bilder: leere Seite mit Leitsatz, auch bei alten Daten ohne diese Liste", () => {
  const s = L.visionSeite(mitBildern([]), HEUTE);
  assert.equal(s.oben, null);
  assert.equal(s.leitsatz, "Ruhig bleiben");
  gleich(L.visionSeite(daten([], []), HEUTE).bilder, []);
});
test("das neueste Bild zuerst, Gelöschtes fehlt", () => {
  const s = L.visionSeite(mitBildern([bildE("a", "2026-12-01"), bildE("b", "2026-12-20"), bildE("c", "2026-12-22", { geloescht: true }), bildE("d", "2026-12-10")]), HEUTE);
  gleich(s.bilder.map((x) => x.e.id), ["b", "d", "a"]);
});
test("ein heute hinzugefügtes Bild steht heute oben", () => {
  const alle = [bildE("a", "2026-12-01"), bildE("b", "2026-12-02"), bildE("neu", HEUTE)];
  assert.equal(L.visionSeite(mitBildern(alle), HEUTE).oben.e.id, "neu");
});
test("sonst steht jeden Tag ein anderes Bild oben, und jedes kommt dran", () => {
  const alle = ["a", "b", "c", "d"].map((id, i) => bildE(id, "2026-12-0" + (i + 1)));
  const folge = [0, 1, 2, 3, 4].map((i) => L.visionSeite(mitBildern(alle), L.plusTage(HEUTE, i)).oben.e.id);
  assert.equal(new Set(folge.slice(0, 4)).size, 4);
  assert.equal(folge[4], folge[0]);
  assert.ok(L.visionSeite(mitBildern(alle), "2025-06-01").oben, "auch vor dem Startdatum");
});
test("die Reihenfolge der Einträge ändert nichts, so zeigen alle Geräte dasselbe", () => {
  const alle = ["a", "b", "c"].map((id) => bildE(id, "2026-12-05"));
  assert.equal(L.visionSeite(mitBildern(alle), HEUTE).oben.e.id, L.visionSeite(mitBildern(alle.slice().reverse()), HEUTE).oben.e.id);
});
test("das Ziel zum Bild, ein gelöschtes Ziel stört nicht", () => {
  const z = (id, mehr) => Object.assign({ id, name: id, einheit: "", start: 0, ist: 5, soll: 10, termin: null, schritt: "", verlauf: [], angelegt: "2026-12-01T10:00:00Z" }, mehr || {});
  const s = L.visionSeite(mitBildern([bildE("a", "2026-12-02", { zielId: "z1" }), bildE("b", "2026-12-01", { zielId: "z2" })], [z("z1"), z("z2", { geloescht: true })]), HEUTE);
  assert.equal(s.bilder[0].ziel.st.anteil, 0.5);
  assert.equal(s.bilder[1].ziel, null);
});

/* ------------------------------------------------------------------ */
bereich("Wissen: die Bibliothek");
let buchNr = 0;
const buch = (id, mehr) => Object.assign({ id, titel: id, art: "Buch", von: "", kategorie: "", link: "", stand: "will", sterne: 0, satz: "", fertigAm: null, angelegt: "2026-12-01T10:00:" + String(10 + buchNr++) + "Z", geaendert: "" }, mehr || {});
const regal = (...b) => Object.assign(daten([], []), { bibliothek: b });
const fertig = (id, am, mehr) => buch(id, Object.assign({ stand: "fertig", fertigAm: am }, mehr || {}));
test("leer, auch bei alten Daten ohne diese Liste", () => {
  const s = L.wissenSeite(daten([], []), HEUTE);
  gleich([s.gesamt, s.imJahr, s.arten, s.laeuft, s.links], [0, 0, [], [], []]);
});
test("die Zahl im Ring: nur dieses Jahr, nach Monaten, Gelöschtes und Unbekanntes zählt nicht", () => {
  const s = L.wissenSeite(regal(fertig("a", "2026-01-31"), fertig("b", "2026-12-24"), fertig("c", "2026-12-01"), fertig("d", "2025-12-31"), fertig("e", null), fertig("f", "2026-05-05", { geloescht: true }), buch("g")), HEUTE);
  assert.equal(s.imJahr, 3);
  gleich(s.monate, [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
  assert.equal(s.fertigGesamt, 5);
  gleich(s.regal.map((x) => x.e.id), ["b", "c", "a", "d", "e"]);
});
test("Filter nach Art, eine unbekannte Art aus Notion bekommt einen eigenen Knopf, ein leerer Filter fällt weg", () => {
  const d = regal(buch("a"), buch("b", { art: "Video", stand: "laeuft" }), buch("c", { art: "Kurs" }), buch("d"));
  gleich(L.wissenSeite(d, HEUTE).arten, [{ art: "Buch", name: "Bücher", anzahl: 2 }, { art: "Video", name: "Videos", anzahl: 1 }, { art: "Kurs", name: "Kurs", anzahl: 1 }]);
  gleich(L.wissenSeite(d, HEUTE, "Buch").will.map((x) => x.e.id), ["d", "a"]);
  assert.equal(L.wissenSeite(d, HEUTE, "Buch").laeuft.length, 0);
  assert.equal(L.wissenSeite(d, HEUTE, "Podcast").filter, null);
});
test("gerade Fertiges bleibt an seinem Platz, sonst steht es im Regal", () => {
  const d = regal(fertig("a", HEUTE), buch("b"));
  gleich(L.wissenSeite(d, HEUTE, null, new Map([["a", "will"]])).will.map((x) => x.e.id), ["b", "a"]);
  gleich(L.wissenSeite(d, HEUTE).regal.map((x) => x.e.id), ["a"]);
});
test("nach den Sternen wird nur gefragt, wenn es noch frisch ist", () => {
  const s = L.wissenSeite(regal(fertig("a", "2026-12-20"), fertig("b", "2026-10-01"), fertig("c", "2026-12-20", { sterne: 3 }), fertig("d", null)), HEUTE);
  gleich(s.regal.filter((x) => x.bewerten).map((x) => x.e.id), ["a"]);
});
test("Schnitt der Sterne nur aus Bewertetem", () => {
  assert.equal(L.wissenSeite(regal(fertig("a", null, { sterne: 5 }), fertig("b", null, { sterne: 4 }), fertig("c", null, { sterne: 4 }), fertig("d", null)), HEUTE).schnitt, 4.3);
});
test("eine Zeile Text: Autor, Art, Stand und Sterne", () => {
  const w = (t) => { const x = L.erkenneWissen(t); return [x.titel, x.art, x.von, x.stand, x.sterne]; };
  gleich(w("Der ruhige Kopf von Mara Lindholm"), ["Der ruhige Kopf", "Buch", "Mara Lindholm", "will", 0]);
  gleich(w("Der ruhige Kopf von Mara Lindholm, gelesen, 4 von 5 Sternen"), ["Der ruhige Kopf", "Buch", "Mara Lindholm", "fertig", 4]);
  gleich(w("ruhiger Kopf fünf Sterne fertig"), ["Ruhiger Kopf", "Buch", "", "fertig", 5]);
  gleich(w("Podcast Abendrunde"), ["Abendrunde", "Podcast", "", "will", 0]);
  gleich(w("ich lese gerade Der ruhige Kopf"), ["Der ruhige Kopf", "Buch", "", "laeuft", 0]);
  gleich(w("Fertig: „Der ruhige Kopf“"), ["Der ruhige Kopf", "Buch", "", "fertig", 0]);
  gleich(w("★★★☆☆ Der ruhige Kopf")[0], "★★★☆☆ Der ruhige Kopf");
});
test("Titel, die nur so aussehen, bleiben ganz", () => {
  for (const t of ["Buch der Unruhe", "Das Ende von allem", "Vier Sterne deluxe", "Der Fünf Sterne Koch", "Die 4-Stunden-Woche", "Gelesen", "Fertig", "10 von 10 Dinge"]) assert.equal(L.erkenneWissen(t).titel, t);
});
test("ein Link: Art, Platzhalter-Titel und Text daneben", () => {
  const w = (t) => { const x = L.erkenneWissen(t); return [x.titel, x.art, x.link, x.nurLink]; };
  gleich(w("https://youtu.be/abc"), ["Video von YouTube", "Video", "https://youtu.be/abc", true]);
  gleich(w("https://www.zeitung.example/leben/2026-05/ruhig-schlafen-lernen-12345678.html?x=1"), ["Ruhig schlafen lernen", "Artikel", "https://www.zeitung.example/leben/2026-05/ruhig-schlafen-lernen-12345678.html?x=1", true]);
  gleich(w("Schlaf gut https://m.youtube.com/watch?v=1."), ["Schlaf gut", "Video", "https://m.youtube.com/watch?v=1", false]);
  gleich(w("https://open.spotify.com/episode/1 gehört"), ["Podcast auf Spotify", "Podcast", "https://open.spotify.com/episode/1", true]);
  assert.equal(L.erkenneWissen("https://example.org/a-12345678").titel, "Artikel von example.org");
});
test("nur echte Internetadressen lassen sich antippen", () => {
  gleich(["https://example.org/x", "example.org/x", "javascript:alert(1)", "data:text/html,x", "nur Text", "", "file:///c:/x", "https://"].map((x) => L.linkAdresse(x)), ["https://example.org/x", "https://example.org/x", "", "", "", "", "", ""]);
});
test("Zusammenfassung und eigener Podcast hängen am Eintrag, Kategorien enthalten auch eigene", () => {
  const d = Object.assign(regal(buch("a", { kategorie: "Kochen" }), buch("b")), { wissenTexte: { a: { zusammenfassung: "Kurz" } }, wissenLinks: [{ name: "x", adresse: "javascript:1" }, { name: "Sammlung", adresse: "https://example.org" }] });
  const s = L.wissenSeite(d, HEUTE);
  assert.equal(s.will.find((x) => x.e.id === "a").lang.zusammenfassung, "Kurz");
  gleich(s.links.map((l) => l.name), ["Sammlung"]);
  assert.ok(L.wissenKategorien(d).includes("Kochen") && L.wissenKategorien(d).includes("Geld"));
});

/* ------------------------------------------------------------------ */
bereich("Sport");
const gym = Object.assign(routine("gym", "X-mal pro Woche", 4), { name: "Gym", bereich: "Sport" });
const FB = "sport-fussball";
const sport = (eintraege, mehr, tag) => L.sportSeite(Object.assign(daten([gym, bad], eintraege), mehr || {}), tag || HEUTE, HEUTE);
test("Gym zählt zum Wochenziel, Fußball steht daneben und zählt nicht mit", () => {
  const s = sport([["gym", "2026-12-21"], ["gym", "2026-12-23"], [FB, "2026-12-22"], ["gym", "2026-12-20"]]);
  gleich(s.woche, { ist: 2, soll: 4, name: "Gym" });
  gleich(s.extra, [{ name: "Fußball", anzahl: 1 }]);
});
test("ohne Spiel kommt Fußball nirgends als offen vor, auch nicht auf Startseite und Routinen-Seite", () => {
  const s = sport([["gym", "2026-12-21"]]);
  gleich(s.extra, []);
  gleich(s.wahl, [{ id: "gym", name: "Gym", an: false, extra: false }, { id: FB, name: "Fußball", an: false, extra: true }]);
  const mit = daten([gym, bad], [["gym", "2026-12-21"], [FB, HEUTE], [FB, "2026-12-13"]]), ohne = daten([gym, bad], [["gym", "2026-12-21"]]);
  for (const fn of [(d) => L.uebersicht(d, HEUTE), (d) => L.routinenSeite(d, HEUTE, HEUTE)]) gleich(fn(mit), JSON.parse(JSON.stringify(fn(ohne))));
});
test("mehr als das Ziel wird nicht abgeschnitten", () => {
  assert.equal(sport([["gym", "2026-12-21"], ["gym", "2026-12-22"], ["gym", "2026-12-23"], ["gym", HEUTE]]).woche.ist, 4);
  const sonntag = L.sportSeite(daten([gym], [0, 1, 2, 3, 4].map((i) => ["gym", "2026-12-2" + (1 + i)])), "2026-12-27", "2026-12-27");
  assert.equal(sonntag.woche.ist, 5);
});
test("nachtragen: Die Auswahl zeigt den gewählten Tag, der Ring bleibt bei dieser Woche", () => {
  const s = sport([["gym", "2026-12-19"], [FB, "2026-12-19"]], {}, "2026-12-19");
  gleich(s.wahl.map((w) => w.an), [true, true]);
  assert.equal(s.woche.ist, 0);
  assert.equal(s.istHeute, false);
  gleich(s.tage7.filter((t) => t.ziel.length || t.extra.length).map((t) => [t.tag, t.ziel, t.extra]), [["2026-12-19", ["Gym"], ["Fußball"]]]);
});
test("acht Wochen: vor dem ersten Eintrag gibt es keine Null, sondern nichts", () => {
  const s = sport([["gym", "2026-12-08"], [FB, "2026-12-13"], ["gym", "2026-12-22"]]);
  assert.equal(s.wochen.length, 8);
  gleich(s.wochen.slice(-4).map((w) => [w.start, w.davor, w.ist, w.extra]), [["2026-11-30", true, 0, 0], ["2026-12-07", false, 1, 1], ["2026-12-14", false, 0, 0], ["2026-12-21", false, 1, 0]]);
  assert.equal(sport([]).eingetragen, false);
});
test("zurückgenommene Einheiten zählen nicht", () => assert.equal(sport([["gym", "2026-12-21", true]]).woche.ist, 0));
test("ohne aktive Sport-Routine zählt der Ring alle Einheiten", () => {
  const s = L.sportSeite(daten([bad], [[FB, "2026-12-22"]]), HEUTE, HEUTE);
  gleich(s.woche, { ist: 1, soll: 0, name: "Einheiten" });
  gleich(s.extra, []);
});
const nacht = (min) => ({ schlaf: min });
const naechte = (o) => ({ gesundheit: { naechte: o } });
test("Schlaf: letzte Nacht, Schnitt erst ab drei Nächten, Lücken bleiben Lücken", () => {
  const zwei = sport([], naechte({ "2026-12-24": nacht(430), "2026-12-22": nacht(400) })).schlaf;
  assert.equal(zwei.schnitt, null);
  gleich([zwei.letzte.tag, zwei.letzte.schlaf, zwei.letzte.vorTagen], ["2026-12-24", 430, 0]);
  gleich(zwei.naechte.slice(-3).map((n) => n.minuten), [400, null, 430]);
  assert.equal(zwei.naechte.length, 14);
  const drei = sport([], naechte({ "2026-12-24": nacht(430), "2026-12-22": nacht(400), "2026-12-18": nacht(370), "2026-12-17": nacht(100) })).schlaf;
  assert.equal(drei.schnitt, 400);
});
test("Schlaf: Fehlt die letzte Nacht, steht dabei, wie alt der Stand ist", () => {
  const s = sport([], naechte({ "2026-12-20": nacht(420), "2026-12-30": nacht(999), "2026-12-24": { schlaf: 0 } })).schlaf;
  gleich([s.letzte.tag, s.letzte.vorTagen], ["2026-12-20", 4]);
});
test("Schlafziel: aus dem Ziel zum Schlaf in Stunden, sonst acht", () => {
  const z = (name, einheit, soll, mehr) => ({ ziele: [Object.assign({ id: "z", name, einheit, start: 7, ist: 7, soll }, mehr)] });
  gleich([z("Besser schlafen", "Std.", 7.5), z("Schlaf", "%", 7), z("Schlaf", "Std.", 90), z("Schlaf", "h", 7, { geloescht: true }), {}].map((m) => sport([], m).schlaf.ziel), [450, 480, 480, 480, 480]);
});
test("Puls und Atmung: Wert der letzten Nacht, Schnitt erst ab drei Nächten, ältere Werte nie als neue", () => {
  const n = { "2026-12-22": nacht(400), "2026-12-23": nacht(420), "2026-12-24": nacht(430) };
  const s = (mehr) => sport([], { gesundheit: Object.assign({ naechte: n }, mehr) }).schlaf;
  gleich([s({ puls: { "2026-12-22": 50, "2026-12-23": 54, "2026-12-24": 58 } }).puls, s({ puls: { "2026-12-23": 54 } }).puls, s({}).atem], [{ wert: 58, schnitt: 54 }, { wert: null, schnitt: null }, { wert: null, schnitt: null }]);
  gleich(s({ atem: { "2026-12-22": 14.2, "2026-12-23": 14.3, "2026-12-24": 14.6 } }).atem, { wert: 14.6, schnitt: 14.4 });
});
const bewegung = (mehr) => sport([], { gesundheit: mehr }).bewegung;
test("Bewegung: groß steht der letzte vollständige Tag, der laufende zählt nicht zum Schnitt", () => {
  const b = bewegung({ schritte: { "2026-12-20": 6000, "2026-12-21": 9000, "2026-12-22": 7000, "2026-12-23": 8000, "2026-12-24": 300 }, kalorien: { "2026-12-23": 410 }, bewegungBis: HEUTE });
  gleich(b.letzter, { tag: "2026-12-23", vorTagen: 1, laeuft: false, schritte: 8000, kalorien: 410 });
  gleich([b.schnitt, b.schnittKalorien, b.tage.length], [7500, null, 14]);
  gleich(b.tage.slice(-2).map((t) => [t.schritte, t.gross, t.laeuft]), [[8000, true, false], [300, false, true]]);
});
test("Bewegung: Blieb eine Lieferung aus, gilt auch der angefangene Tag von damals nicht als vollständig", () => {
  const b = bewegung({ schritte: { "2026-12-21": 9000, "2026-12-22": 7000, "2026-12-23": 200 }, bewegungBis: "2026-12-23" });
  gleich([b.letzter.tag, b.letzter.vorTagen, b.schnitt], ["2026-12-22", 2, null]);
  gleich([bewegung({ schritte: { "2026-12-24": 200 }, bewegungBis: HEUTE }).letzter.laeuft, bewegung({ kalorien: { "2026-12-23": 400 }, bewegungBis: HEUTE }).letzter.schritte], [true, null]);
});
test("Bewegung: Der Schnitt nimmt die sieben Tage vor heute", () => {
  const schritte = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [L.plusTage(HEUTE, -i), 7000]).concat([[L.plusTage(HEUTE, -8), 70000]]));
  assert.equal(bewegung({ schritte, bewegungBis: HEUTE }).schnitt, 7000);
});
const zeit = (von, bis) => ({ schlaf: 400, von, bis });
test("Schlafzeiten: Der Schnitt über Mitternacht stimmt, 23 Uhr liegt vor 1 Uhr", () => {
  const z = sport([], naechte({ "2026-12-22": zeit("23:00", "7:00"), "2026-12-23": zeit("1:00", "9:00"), "2026-12-24": zeit("0:00", "8:30") })).zeiten;
  gleich([z.von, z.bis].map((x) => [L.uhrText(x.schnitt), L.uhrText(x.frueh), L.uhrText(x.spaet)]), [["0:00", "23:00", "1:00"], ["8:10", "7:00", "9:00"]]);
  gleich([z.oben, z.unten, z.linien.map(L.uhrText)], [600, 1320, ["22:00", "2:00", "6:00", "10:00"]]);
});
test("Schlafzeiten: Aufwachen nach 12 Uhr mittags bleibt hinter dem Einschlafen, unter drei Nächten gibt es kein Bild", () => {
  const z = sport([], naechte({ "2026-12-22": zeit("6:20", "13:30"), "2026-12-23": zeit("4:00", "12:00"), "2026-12-24": zeit("5:00", "12:30") })).zeiten;
  assert.ok(z.tage.filter((t) => t.von !== null).every((t) => t.bis > t.von));
  assert.equal(L.uhrText(z.bis.spaet), "13:30");
  assert.equal(sport([], naechte({ "2026-12-23": zeit("4:00", "12:00"), "2026-12-24": zeit("5:00", "12:30"), "2026-12-22": nacht(400) })).zeiten.da, false);
});
const viele = (von, bis, wert) => Object.fromEntries(Array.from({ length: von - bis + 1 }, (_, i) => [L.plusTage(HEUTE, -(von - i)), wert]));
test("Wochenvergleich: sieben Tage gegen die sieben davor, der heutige Tag zählt bei Schritten und Gym noch nicht", () => {
  const g = { naechte: Object.assign(viele(13, 7, nacht(400)), viele(6, 0, nacht(430))), schritte: Object.assign(viele(14, 8, 6000), viele(7, 1, 8000), { [HEUTE]: 50 }), bewegungBis: HEUTE };
  const e = [["gym", "2026-12-01"], ["gym", "2026-12-11"], ["gym", "2026-12-15"], ["gym", "2026-12-18"], ["gym", HEUTE]];
  gleich(sport(e, { gesundheit: g }).vergleich, [{ art: "schlaf", jetzt: 430, davor: 400 }, { art: "schritte", jetzt: 8000, davor: 6000 }, { art: "einheit", name: "Gym", jetzt: 1, davor: 2 }]);
  gleich(sport(e.concat([[FB, "2026-12-20"]]), {}).vergleich.map((z) => [z.name, z.jetzt, z.davor]), [["Gym", 1, 2], ["Fußball", 1, 0]]);
});
test("Wochenvergleich: Zu wenige Werte oder ein frischer Anfang ergeben keinen Vergleich statt einer falschen Null", () => {
  gleich(sport([["gym", "2026-12-15"]], { gesundheit: { naechte: Object.assign(viele(9, 7, nacht(400)), viele(6, 0, nacht(430))) } }).vergleich, []);
  gleich(sport([], {}).vergleich, []);
});
test("Zuletzt geliefert: nach deutscher Zeit, ohne Angabe nichts", () => {
  const l = (stand) => sport([], { gesundheit: { stand } }).lieferung;
  gleich([l("2026-12-24T07:00:00.000Z").vorTagen, l("2026-12-22T23:30:00.000Z").vorTagen, l("2026-12-21T12:00:00.000Z").vorTagen, l("2026-12-25T00:30:00.000Z").vorTagen], [0, 1, 3, 0]);
  gleich([l(null), l("quatsch"), sport([], {}).lieferung], [null, null, null]);
});
test("Gewicht: BMI nur mit Größe, Körperfett nur wenn es kommt, Vergleich mit vier Wochen davor", () => {
  const g = (mehr) => sport([], { gesundheit: Object.assign({ gewicht: { "2026-11-20": 81.4, "2026-11-25": 81, "2026-12-01": 90, "2026-12-23": 80 } }, mehr) }).gewicht;
  gleich([g().wert, g().bmi, g().fett, g().unterschied, g().damalsVor, g().vorTagen], [80, null, null, -1, 4, 1]);
  gleich([g({ groesse: 200 }).bmi, g({ fett: { "2026-12-01": 18.2 } }).fett], [20, 18.2]);
  gleich(g().lagen.map((x) => Math.round(x * 33)), [0, 5, 11, 33]);
});
test("ohne Daten vom iPhone bleibt alles leer, ohne Fehler", () => {
  for (const m of [{}, { gesundheit: null }, { gesundheit: {} }, naechte({})]) {
    const s = sport([], m);
    gleich([s.schlaf.da, s.schlaf.letzte, s.schlaf.schnitt, s.gewicht.da], [false, null, null, false]);
    gleich([s.bewegung.da, s.bewegung.letzter, s.bewegung.schnitt, s.schlaf.puls, s.unklar], [false, null, null, { wert: null, schnitt: null }, {}]);
  }
});

/* ------------------------------------------------------------------ */
console.log("\n" + (fehler ? fehler + " von " + anzahl + " Tests fehlgeschlagen." : "Alle " + anzahl + " Tests bestanden.") + " Zeitzone des Geräts: " + Intl.DateTimeFormat().resolvedOptions().timeZone);
process.exit(fehler ? 1 : 0);
