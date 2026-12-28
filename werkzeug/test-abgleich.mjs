/* Tests für den Abgleich zwischen Geräten. Ein nachgebautes GitHub und mehrere nachgebaute Geräte, ohne Internet.
   Aufruf: node werkzeug/test-abgleich.mjs. Alle Daten hier sind erfunden. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";
import assert from "node:assert/strict";

const quelle = (name) => readFileSync(new URL("../js/" + name, import.meta.url), "utf8");
const DATEIEN = ["speicher.js", "github.js", "abgleich.js", "bilder.js"].map((n) => [n, quelle(n)]);
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
const klon = (x) => JSON.parse(JSON.stringify(x));

/* ---------- Nachgebautes GitHub ---------- */
function gitHub(dateien) {
  const gh = { privat: true, token: "test-schluessel", schreibrecht: true, dateien: new Map(), angestossen: [], anstossGeht: true, geschrieben: 0, gelesen: 0, aus: false, vorSchreiben: null, status: 0, antwortVerloren: false, bildStatus: [] };
  const shaVon = (t) => createHash("sha1").update(t + "|" + gh.geschrieben).digest("hex");
  gh.setze = (name, inhalt) => {
    const roh = Buffer.isBuffer(inhalt) ? inhalt : Buffer.from(typeof inhalt === "string" ? inhalt : JSON.stringify(inhalt)), text = roh.toString("utf8");
    gh.dateien.set(name, { text, roh, sha: shaVon(text) });
  };
  gh.bilder = () => [...gh.dateien.keys()].filter((n) => n.startsWith("bilder/")).sort();
  gh.daten = () => JSON.parse(gh.dateien.get("daten.json").text);
  for (const [name, inhalt] of Object.entries(dateien || {})) gh.setze(name, inhalt);
  const antwort = (status, inhalt, kopf) => new Response(JSON.stringify(inhalt), { status, headers: kopf || {} });
  gh.fetch = async (adresse, opt) => {
    await warte(1);
    if (gh.aus) throw new TypeError("Failed to fetch");
    if (gh.status) return antwort(gh.status, {}, gh.kopf);
    if (opt.headers.Authorization !== "Bearer " + gh.token) return antwort(401, {});
    const weg = new URL(adresse).pathname;
    if (!weg.startsWith("/repos/test/cockpit-daten")) return antwort(404, {});
    const rest = weg.slice("/repos/test/cockpit-daten".length);
    if (rest === "") return antwort(200, { private: gh.privat, permissions: { push: gh.schreibrecht } });
    if (rest === "/dispatches") {
      if (!gh.anstossGeht) return antwort(403, {});
      gh.angestossen.push({ was: JSON.parse(opt.body), beimVerlassen: opt.keepalive });
      return new Response(null, { status: 204 });
    }
    if (rest.startsWith("/git/blobs/")) {
      const d = [...gh.dateien.values()].find((x) => x.sha === rest.slice(11));
      return d ? antwort(200, { content: Buffer.from(d.text).toString("base64"), encoding: "base64" }) : antwort(404, {});
    }
    const name = rest.replace("/contents/", ""), da = gh.dateien.get(name);
    if (name.startsWith("bilder/") && gh.bildStatus.length) return antwort(gh.bildStatus.shift(), {});
    if (opt.method === "GET") {
      gh.gelesen++;
      if (!da) return antwort(404, {});
      if (/raw/.test(opt.headers.Accept)) return new Response(da.roh, { status: 200 });
      const gross = da.text.length > 1e6;
      return antwort(200, { sha: da.sha, encoding: gross ? "none" : "base64", content: gross ? "" : Buffer.from(da.text).toString("base64").replace(/(.{60})/g, "$1\n") });
    }
    if (!gh.schreibrecht) return antwort(403, {});
    if (gh.vorSchreiben) { const f = gh.vorSchreiben; gh.vorSchreiben = null; await f(); }
    const p = JSON.parse(opt.body), jetzt = gh.dateien.get(name);
    if (jetzt && !p.sha) return antwort(422, {});
    if ((jetzt ? jetzt.sha : undefined) !== p.sha) return antwort(409, {});
    gh.geschrieben++;
    gh.setze(name, Buffer.from(p.content, "base64"));
    if (gh.antwortVerloren && name.startsWith("bilder/")) { gh.antwortVerloren = false; throw new TypeError("Failed to fetch"); }
    return antwort(200, { content: { sha: gh.dateien.get(name).sha } });
  };
  return gh;
}

/* ---------- Nachgebautes Gerät ---------- */
let uhrzeit = Date.parse("2026-12-24T09:00:00Z");
const stempel = () => new Date((uhrzeit += 1000)).toISOString();
function geraet(gh, daten) {
  const speicher = new Map(), hoerer = {};
  const merken = (art, fn) => { (hoerer[art] = hoerer[art] || []).push(fn); };
  const g = { daten: Object.assign({ version: 2, routinen: [], erledigt: [], todos: [], ziele: [], vision: [], leitsatz: "", name: "" }, daten || {}), speicher, bilder: new Map(), uebernommen: 0, vorgestellt: 0 };
  /* Die Uhr des Geräts lässt sich mit g.vorgestellt vorstellen */
  class Uhr extends Date { constructor(...a) { if (a.length) super(...a); else super(Uhr.now()); } static now() { return Date.now() + g.vorgestellt; } }
  const document = { hidden: false, addEventListener: merken };
  const window = { addEventListener: merken };
  const umgebung = {
    window, document, location: { hostname: "test.github.io" }, console: { error() {} },
    localStorage: { getItem: (k) => (speicher.has(k) ? speicher.get(k) : null), setItem: (k, v) => speicher.set(k, v), removeItem: (k) => speicher.delete(k) },
    Date: Uhr, fetch: (a, o) => gh.fetch(a, o), TextEncoder, TextDecoder, btoa, atob, AbortController, URL, Blob, navigator: {},
    /* Wartezeiten hundertmal schneller */
    setTimeout: (fn, ms) => setTimeout(fn, ms / 100), clearTimeout, setInterval: () => 0
  };
  const raum = vm.createContext(umgebung);
  for (const [name, text] of DATEIEN) vm.runInContext(text, raum, { filename: name });
  g.C = window.Cockpit;
  g.A = g.C.abgleich;
  /* Statt der Datenbank des Browsers */
  Object.assign(g.C.speicher, {
    ladeBilder: async () => [...g.bilder.values()], ladeBild: async (id) => g.bilder.get(id),
    speichereBild: async (b) => { if (g.voll) throw new Error("kein Platz"); g.bilder.set(b.id, b); }, loescheBild: async (id) => { g.bilder.delete(id); }
  });
  g.A.start({ daten: () => g.daten, uebernommen: () => { g.uebernommen++; }, stand() {}, fertig: (z, gilt) => { g.bilderFertig = g.C.bilder.abgleiche(z, () => g.daten.vision, gilt, () => {}); } });
  /* Abgleichen und warten, bis auch die Bilder durch sind */
  g.ganz = async () => { await g.A.abgleichen(); await g.bilderFertig; };
  /* Ein neues Bild, so wie es nach dem Verkleinern auf dem Gerät liegt */
  g.neuesBild = async (id, inhalt) => {
    await g.C.speicher.speichereBild({ id, daten: new Uint8Array(inhalt).buffer, oben: "" });
    const e = { id, satz: "", zielId: null, angelegt: stempel(), geaendert: stempel() };
    g.daten.vision.push(e);
    await g.C.bilder.lade(g.daten.vision);
    return e;
  };
  g.aendere = (fn) => { fn(g.daten); g.A.geaendert(); };
  g.verbinde = () => g.A.verbinden("test", gh.token);
  g.verstecke = () => { document.hidden = true; hoerer.visibilitychange.forEach((f) => f()); };
  g.zeige = () => { document.hidden = false; hoerer.visibilitychange.forEach((f) => f()); };
  return g;
}
const haken = (routineId, tag, mehr) => Object.assign({ id: "e" + Math.random(), routineId, tag, zeit: stempel() }, mehr || {});
const todo = (id, text, mehr) => Object.assign({ id, text, faellig: null, erledigtAm: null, angelegt: stempel(), geaendert: stempel() }, mehr || {});
const ziel = (id, ist, verlauf, mehr) => Object.assign({ id, name: id, start: 0, ist, soll: 10, verlauf, angelegt: stempel(), geaendert: stempel() }, mehr || {});

let anzahl = 0, fehler = 0;
const bereich = (name) => console.log("\n" + name);
async function test(name, fn) {
  anzahl++;
  try { await fn(); console.log("  ok    " + name); }
  catch (e) { fehler++; console.log("  FEHLER " + name + "\n         " + String(e.stack || e).split("\n").slice(0, 6).join("\n         ")); }
}
/* Wartet, bis etwas eingetreten ist, höchstens fünf Sekunden. So scheitert kein Test nur, weil der Rechner gerade viel zu tun hat. */
const bis = async (fn) => { const ende = Date.now() + 5000; while (Date.now() < ende) { try { if (fn()) return; } catch { /* noch nicht da */ } await warte(5); } };
const gleich = (ist, soll) => assert.deepEqual(klon(ist), klon(soll));
const { zusammenfuehren, gleich: selbeDaten } = geraet(gitHub()).A;
const leer = () => ({ version: 2, erledigt: [], todos: [], ziele: [] });

/* ------------------------------------------------------------------ */
bereich("Zusammenführen");
await test("Der jüngere Eintrag gilt, egal von welcher Seite", () => {
  const alt = todo("t1", "alt"), neu = Object.assign({}, alt, { text: "neu", geaendert: stempel() });
  for (const [a, b] of [[alt, neu], [neu, alt]]) gleich(zusammenfuehren({ ...leer(), todos: [a] }, { ...leer(), todos: [b] }).todos, [neu]);
});
await test("Was nur auf einem Gerät steht, bleibt erhalten", () => {
  const m = zusammenfuehren({ ...leer(), todos: [todo("a", "A")] }, { ...leer(), todos: [todo("b", "B")] });
  gleich(m.todos.map((t) => t.id).sort(), ["a", "b"]);
});
await test("Gelöschtes kommt nicht zurück, wenn das andere Gerät einen alten Stand hat", () => {
  const alt = todo("t1", "x"), weg = Object.assign({}, alt, { geloescht: true, geaendert: stempel() });
  assert.equal(zusammenfuehren({ ...leer(), todos: [alt] }, { ...leer(), todos: [weg] }).todos[0].geloescht, true);
});
await test("Dieselbe Routine am selben Tag auf zwei Geräten zählt einmal", () => {
  const m = zusammenfuehren({ ...leer(), erledigt: [haken("bad", "2026-12-24")] }, { ...leer(), erledigt: [haken("bad", "2026-12-24"), haken("bad", "2026-12-23")] });
  assert.equal(m.erledigt.length, 2);
});
await test("Beim Ziel bleiben die eingetragenen Stände beider Geräte", () => {
  const a = ziel("z", 3, [{ tag: "2026-12-01", wert: 1, zeit: stempel() }, { tag: "2026-12-10", wert: 3, zeit: stempel() }]);
  const b = Object.assign({}, a, { ist: 4, verlauf: [a.verlauf[0], { tag: "2026-12-12", wert: 4, zeit: stempel() }], geaendert: stempel() });
  const m = zusammenfuehren({ ...leer(), ziele: [a] }, { ...leer(), ziele: [b] }).ziele[0];
  assert.equal(m.ist, 4);
  gleich(m.verlauf.map((p) => p.wert), [1, 3, 4]);
});
await test("Ein zurückgenommener Stand taucht nicht wieder auf", () => {
  const p = { tag: "2026-12-10", wert: 3, zeit: stempel() };
  const a = ziel("z", 3, [p]), b = Object.assign({}, a, { ist: 1, verlauf: [{ ...p, geloescht: true, zeit: stempel() }], geaendert: stempel() });
  assert.equal(zusammenfuehren({ ...leer(), ziele: [a] }, { ...leer(), ziele: [b] }).ziele[0].verlauf[0].geloescht, true);
});
await test("Leitsatz und Name: der zuletzt geschriebene gilt, leer überschreibt nichts Älteres ohne Zeitstempel", () => {
  const m = zusammenfuehren({ ...leer(), leitsatz: "alt", leitsatzZeit: stempel(), name: "" }, { ...leer(), leitsatz: "neu", leitsatzZeit: stempel(), name: "Test" });
  assert.equal(m.leitsatz, "neu");
  assert.equal(m.name, "Test");
  assert.equal(zusammenfuehren({ ...leer(), leitsatz: "da" }, { ...leer(), leitsatz: "" }).leitsatz, "da");
});
await test("Felder, die diese Fassung nicht kennt, bleiben stehen", () => {
  const m = zusammenfuehren(leer(), { ...leer(), neuesFeld: { a: 1 }, todos: [todo("t", "x", { bereich: "Auto" })] });
  gleich(m.neuesFeld, { a: 1 });
  assert.equal(m.todos[0].bereich, "Auto");
});
await test("Routinen und Gerätefelder kommen nie in die gemeinsamen Daten", () => {
  const m = zusammenfuehren({ ...leer(), routinen: [1], routinenStand: "x", geaendert: "y", beispiel: true }, leer());
  for (const f of ["routinen", "routinenStand", "geaendert", "beispiel"]) assert.equal(f in m, false);
});
await test("300 zufällige Stände: Reihenfolge egal, nichts geht verloren, zweimal ändert nichts", () => {
  let saat = 7;
  const zufall = (n) => (saat = (saat * 1103515245 + 12345) % 2147483648) % n;
  const stand = () => ({
    ...leer(),
    todos: [...Array(6).keys()].filter(() => zufall(2)).map((i) => ({ id: "t" + i, text: "x" + zufall(3), geaendert: "2026-01-0" + (1 + zufall(4)), ...(zufall(4) ? {} : { geloescht: true }) })),
    erledigt: [...Array(5).keys()].filter(() => zufall(2)).map((i) => ({ id: "e" + zufall(99), routineId: "r" + i, tag: "2026-01-01", zeit: "2026-01-0" + (1 + zufall(3)) })),
    ziele: [...Array(2).keys()].filter(() => zufall(2)).map((i) => ({ id: "z" + i, ist: zufall(5), geaendert: "2026-01-0" + (1 + zufall(3)), verlauf: [{ tag: "2026-01-0" + (1 + zufall(3)), wert: zufall(5), zeit: "2026-01-0" + (1 + zufall(3)) }] }))
  });
  const sortiert = (d) => { const s = klon(d); for (const f of ["todos", "erledigt", "ziele"]) s[f].sort((a, b) => ((a.routineId || a.id) < (b.routineId || b.id) ? -1 : 1)); return s; };
  for (let i = 0; i < 300; i++) {
    const a = stand(), b = stand(), c = stand();
    const ab = zusammenfuehren(a, b);
    assert.ok(selbeDaten(sortiert(ab), sortiert(zusammenfuehren(b, a))), "Reihenfolge");
    assert.ok(selbeDaten(ab, zusammenfuehren(ab, ab)), "zweimal");
    assert.ok(selbeDaten(sortiert(zusammenfuehren(ab, c)), sortiert(zusammenfuehren(a, zusammenfuehren(b, c)))), "drei Geräte");
    for (const t of a.todos.concat(b.todos)) assert.ok(ab.todos.some((x) => x.id === t.id));
  }
});

/* ------------------------------------------------------------------ */
bereich("Zwei Geräte und GitHub");
const ROUTINEN = { stand: "2026-12-24", routinen: [{ id: "bad", name: "Bad putzen" }] };
async function paar() {
  const gh = gitHub({ "routinen.json": ROUTINEN });
  const handy = geraet(gh), laptop = geraet(gh);
  await handy.verbinde();
  await laptop.verbinde();
  return { gh, handy, laptop };
}
await test("Ein Haken vom Handy kommt am Laptop an und umgekehrt", async () => {
  const { gh, handy, laptop } = await paar();
  handy.aendere((d) => d.erledigt.push(haken("bad", "2026-12-24")));
  await warte(80);
  assert.equal(gh.daten().erledigt.length, 1);
  await laptop.A.abgleichen();
  assert.equal(laptop.daten.erledigt.length, 1);
  laptop.aendere((d) => { d.erledigt[0].geloescht = true; d.erledigt[0].zeit = stempel(); });
  await warte(80);
  await handy.A.abgleichen();
  assert.equal(handy.daten.erledigt[0].geloescht, true);
});
await test("Die Routinen kommen aus routinen.json und werden nie geschrieben", async () => {
  const { gh, handy } = await paar();
  gleich(handy.daten.routinen, ROUTINEN.routinen);
  assert.equal("routinen" in gh.daten(), false);
  gh.setze("routinen.json", { stand: "2026-12-25", routinen: [] });
  await handy.A.abgleichen();
  gleich(handy.daten.routinen, []);
});
await test("Umlaute, Anführungszeichen und Sonderzeichen bleiben heil", async () => {
  const { gh, handy, laptop } = await paar();
  const text = "Müll rausbringen, „Größe“ prüfen \u{1F697} ß €";
  handy.aendere((d) => d.todos.push(todo("t", text)));
  await bis(() => gh.daten().todos.length === 1);
  await laptop.A.abgleichen();
  assert.equal(laptop.daten.todos[0].text, text);
});
await test("Beide speichern im selben Moment: Beides ist danach auf beiden Geräten", async () => {
  const { gh, handy, laptop } = await paar();
  gh.vorSchreiben = async () => { laptop.aendere((d) => d.todos.push(todo("l", "vom Laptop"))); await laptop.A.abgleichen(); };
  handy.aendere((d) => d.todos.push(todo("h", "vom Handy")));
  await handy.A.abgleichen();
  await laptop.A.abgleichen();
  for (const d of [gh.daten(), handy.daten, laptop.daten]) gleich(d.todos.map((t) => t.id).sort(), ["h", "l"]);
  assert.equal(handy.A.stand().art, "gut");
});
await test("Offline geht nichts verloren und wird nachgeholt", async () => {
  const { gh, handy, laptop } = await paar();
  const netz = gh.fetch;
  gh.aus = true;
  handy.aendere((d) => d.todos.push(todo("h", "ohne Netz")));
  await warte(80);
  assert.equal(handy.A.stand().fehler, "netz");
  assert.equal(handy.A.stand().offen, true);
  gh.aus = false;
  gh.fetch = netz;
  laptop.aendere((d) => d.todos.push(todo("l", "inzwischen")));
  await laptop.A.abgleichen();
  await handy.A.abgleichen();
  gleich(gh.daten().todos.map((t) => t.id).sort(), ["h", "l"]);
  assert.equal(handy.A.stand().offen, false);
});
await test("Viele schnelle Tipps werden zusammen gespeichert", async () => {
  const { gh, handy } = await paar();
  const vorher = gh.geschrieben;
  for (let i = 0; i < 10; i++) { handy.aendere((d) => d.todos.push(todo("t" + i, "x"))); await warte(2); }
  await warte(120);
  assert.equal(gh.daten().todos.length, 10);
  assert.ok(gh.geschrieben - vorher <= 2, "geschrieben: " + (gh.geschrieben - vorher));
});
await test("Ein Tipp während des Abgleichs geht mit", async () => {
  const { gh, handy } = await paar();
  gh.vorSchreiben = async () => handy.aendere((d) => d.todos.push(todo("b", "mittendrin")));
  handy.aendere((d) => d.todos.push(todo("a", "zuerst")));
  await bis(() => gh.daten().todos.length === 2);
  gleich(gh.daten().todos.map((t) => t.id).sort(), ["a", "b"]);
});
await test("Beim Verlassen der App wird sofort gespeichert", async () => {
  const { gh, handy } = await paar();
  handy.aendere((d) => d.todos.push(todo("a", "schnell weg")));
  handy.verstecke();
  await warte(12);
  assert.equal(gh.daten().todos.length, 1);
});
await test("Verlassen mit veraltetem Stand überschreibt das andere Gerät nicht", async () => {
  const { gh, handy, laptop } = await paar();
  laptop.aendere((d) => d.todos.push(todo("l", "Laptop")));
  await laptop.A.abgleichen();
  handy.aendere((d) => d.todos.push(todo("h", "Handy")));
  handy.verstecke();
  await warte(150);
  gleich(gh.daten().todos.map((t) => t.id).sort(), ["h", "l"]);
});
await test("Ohne Änderung wird nichts geschrieben", async () => {
  const { gh, handy, laptop } = await paar();
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await handy.A.abgleichen();
  await laptop.A.abgleichen();
  const vorher = gh.geschrieben, bild = laptop.uebernommen;
  for (let i = 0; i < 5; i++) { await handy.A.abgleichen(); await laptop.A.abgleichen(); }
  assert.equal(gh.geschrieben, vorher);
  assert.equal(laptop.uebernommen, bild);
});
await test("Ein offenes Rückgängig trifft nach dem Abgleich noch denselben Eintrag", async () => {
  const { gh, handy } = await paar();
  const t = todo("a", "x");
  handy.aendere((d) => d.todos.push(t));
  await handy.A.abgleichen();
  await handy.A.abgleichen();
  assert.ok(handy.daten.todos[0] === t);
  handy.aendere(() => { t.geloescht = true; t.geaendert = stempel(); });
  await handy.A.abgleichen();
  assert.equal(gh.daten().todos[0].geloescht, true);
});
await test("Auch mit mehr als 1 MB Daten", async () => {
  const { gh, handy, laptop } = await paar();
  handy.aendere((d) => { for (let i = 0; i < 12000; i++) d.erledigt.push({ id: "e" + i, routineId: "routine-mit-langer-kennung-" + (i % 9), tag: "tag-" + i, zeit: stempel() }); });
  await handy.A.abgleichen();
  assert.ok(gh.dateien.get("daten.json").text.length > 1e6);
  await laptop.A.abgleichen();
  assert.equal(laptop.daten.erledigt.length, 12000);
});

/* ------------------------------------------------------------------ */
bereich("Bilder vom Vision Board");
const FOTO = [255, 216, 255, 0, 128, 200, 13, 10, 254, 195, 40]; /* enthält Bytes, die als Text kaputtgehen würden */
const bytes = (g, id) => (g.bilder.has(id) ? [...new Uint8Array(g.bilder.get(id).daten)] : null);
const offen = (g) => g.C.bilder.offen("test", g.daten.vision);
await test("Ein Bild vom Handy kommt Byte für Byte am Laptop an", async () => {
  const { gh, handy, laptop } = await paar();
  const e = await handy.neuesBild("b1", FOTO);
  e.satz = "Am Meer";
  assert.equal(offen(handy), 1);
  await handy.ganz();
  assert.equal(offen(handy), 0);
  gleich(gh.bilder(), ["bilder/b1.jpg"]);
  assert.equal(gh.dateien.get("daten.json").text.includes("bilder/"), false);
  await laptop.ganz();
  assert.equal(laptop.daten.vision[0].satz, "Am Meer");
  gleich(bytes(laptop, "b1"), FOTO);
  assert.ok(laptop.C.bilder.url("b1"));
  assert.equal(offen(laptop), 0);
});
await test("Satz und Ziel: der jüngere Stand gilt, das Bild wird nicht noch einmal übertragen", async () => {
  const { gh, handy, laptop } = await paar();
  await handy.neuesBild("b1", FOTO); await handy.ganz(); await laptop.ganz();
  const sha = gh.dateien.get("bilder/b1.jpg").sha;
  laptop.daten.vision[0].satz = "Neu"; laptop.daten.vision[0].zielId = "z1"; laptop.daten.vision[0].geaendert = stempel();
  await laptop.ganz();
  const gelesen = gh.gelesen;
  await handy.ganz();
  assert.equal(handy.daten.vision[0].satz, "Neu");
  assert.equal(handy.daten.vision[0].zielId, "z1");
  assert.equal(gh.dateien.get("bilder/b1.jpg").sha, sha);
  /* Vier Dateien liest jeder Abgleich, das Bild darf nicht dazukommen */
  assert.ok(gh.gelesen - gelesen <= 4, "gelesen: " + (gh.gelesen - gelesen));
});
await test("Ist das Bild noch nicht hochgeladen, holt der Laptop es beim nächsten Mal", async () => {
  const { gh, handy, laptop } = await paar();
  await handy.neuesBild("b1", FOTO); await handy.ganz();
  const datei = gh.dateien.get("bilder/b1.jpg");
  gh.dateien.delete("bilder/b1.jpg");
  await laptop.ganz();
  assert.equal(laptop.daten.vision.length, 1);
  assert.equal(laptop.C.bilder.url("b1"), "");
  assert.equal(laptop.A.stand().fehler, null);
  gh.dateien.set("bilder/b1.jpg", datei);
  await laptop.ganz();
  gleich(bytes(laptop, "b1"), FOTO);
});
await test("Ohne Internet bleibt das Bild auf dem Gerät und geht später hinaus", async () => {
  const { gh, handy } = await paar();
  gh.aus = true;
  await handy.neuesBild("b1", FOTO); await handy.ganz();
  assert.equal(offen(handy), 1);
  gh.aus = false;
  await handy.ganz();
  assert.equal(offen(handy), 0);
  gleich([...gh.dateien.get("bilder/b1.jpg").roh], FOTO);
});
await test("Geht nur die Antwort verloren, wird das Bild erkannt und nicht ersetzt", async () => {
  const { gh, handy } = await paar();
  gh.antwortVerloren = true;
  await handy.neuesBild("b1", FOTO); await handy.ganz();
  assert.equal(offen(handy), 1);
  const sha = gh.dateien.get("bilder/b1.jpg").sha;
  await handy.ganz();
  assert.equal(offen(handy), 0);
  assert.equal(gh.dateien.get("bilder/b1.jpg").sha, sha);
});
await test("Speichert gerade jemand anderes, wird es noch einmal versucht", async () => {
  const { gh, handy } = await paar();
  gh.bildStatus = [409, 409];
  await handy.neuesBild("b1", FOTO); await handy.ganz();
  assert.equal(offen(handy), 0);
});
await test("Eine Störung bei den Bildern hält To-dos und Routinen nicht auf", async () => {
  const { gh, handy, laptop } = await paar();
  gh.bildStatus = Array(20).fill(503);
  await handy.neuesBild("b1", FOTO);
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await handy.ganz();
  await laptop.ganz();
  assert.equal(laptop.daten.todos.length, 1);
  assert.equal(handy.A.stand().art, "gut");
  assert.equal(offen(handy), 1);
});
await test("Gelöschte Bilder werden weder hochgeladen noch geholt", async () => {
  const { gh, handy, laptop } = await paar();
  const e = await handy.neuesBild("b1", FOTO);
  e.geloescht = true; e.geaendert = stempel();
  await handy.ganz(); await laptop.ganz();
  gleich(gh.bilder(), []);
  assert.equal(laptop.daten.vision[0].geloescht, true);
  assert.equal(laptop.C.bilder.url("b1"), "");
});
await test("Ein gelöschtes Bild bleibt eine Woche auf dem Gerät, danach wird es weggeräumt", async () => {
  for (const [tage, da] of [[2, true], [9, false]]) {
    const g = geraet(gitHub());
    g.bilder.set("b1", { id: "b1", daten: new Uint8Array(FOTO).buffer, oben: "test" });
    await g.C.bilder.lade([{ id: "b1", geloescht: true, geaendert: new Date(Date.now() - tage * 86400000).toISOString() }]);
    assert.equal(g.bilder.has("b1"), da);
  }
});
await test("Kein Platz auf dem Gerät: Das Bild ist trotzdem zu sehen", async () => {
  const { handy, laptop } = await paar();
  await handy.neuesBild("b1", FOTO); await handy.ganz();
  laptop.voll = true;
  await laptop.ganz();
  assert.ok(laptop.C.bilder.url("b1"));
});

/* ------------------------------------------------------------------ */
bereich("Wenn etwas nicht stimmt");
const verbindenGeht = async (gh, token) => { const g = geraet(gh); try { await g.A.verbinden("test", token || gh.token); return g.A.stand().fehler || "ok"; } catch (f) { assert.equal(g.A.stand().verbunden, false); return f.art; } };
await test("Falscher Schlüssel", async () => assert.equal(await verbindenGeht(gitHub(), "falsch"), "schluessel"));
await test("Schlüssel ohne Schreibrecht", async () => { const gh = gitHub(); gh.schreibrecht = false; assert.equal(await verbindenGeht(gh), "rechte"); });
await test("Falscher GitHub-Name", async () => { const g = geraet(gitHub()); await assert.rejects(g.A.verbinden("jemand", "test-schluessel"), (f) => f.art === "fehlt"); });
await test("Öffentliches Repository: Es wird nichts übertragen", async () => { const gh = gitHub(); gh.privat = false; assert.equal(await verbindenGeht(gh), "oeffentlich"); assert.equal(gh.geschrieben, 0); });
await test("Schlüssel läuft später ab: Die Einträge bleiben, nach neuem Verbinden geht es weiter", async () => {
  const { gh, handy } = await paar();
  gh.token = "neuer";
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await handy.A.abgleichen();
  assert.equal(handy.A.stand().fehler, "schluessel");
  handy.A.trennen();
  assert.equal(handy.daten.todos.length, 1);
  await handy.verbinde();
  assert.equal(gh.daten().todos.length, 1);
});
for (const [was, inhalt] of [["kaputter Text", "{ kaputt"], ["Liste statt Daten", "[]"], ["To-dos sind keine Liste", '{"todos":{}}']]) {
  await test("Beschädigte daten.json wird nie überschrieben: " + was, async () => {
    const { gh, handy } = await paar();
    gh.setze("daten.json", inhalt);
    handy.aendere((d) => d.todos.push(todo("a", "x")));
    await handy.A.abgleichen();
    assert.equal(handy.A.stand().fehler, "kaputt");
    assert.equal(gh.dateien.get("daten.json").text, inhalt);
    assert.equal(handy.daten.todos.length, 1);
  });
}
await test("Daten einer neueren Fassung werden nicht angefasst", async () => {
  const { gh, handy } = await paar();
  gh.setze("daten.json", { version: 99 });
  await handy.A.abgleichen();
  assert.equal(handy.A.stand().fehler, "version");
  gleich(gh.daten(), { version: 99 });
});
await test("GitHub bremst oder ist gestört", async () => {
  const { gh, handy } = await paar();
  gh.status = 403; gh.kopf = { "x-ratelimit-remaining": "0" };
  await handy.A.abgleichen();
  assert.equal(handy.A.stand().fehler, "bremse");
  gh.status = 503;
  await handy.A.abgleichen();
  assert.equal(handy.A.stand().fehler, "stoerung");
  gh.status = 0;
  await handy.A.abgleichen();
  assert.equal(handy.A.stand().art, "gut");
});
await test("Verschwindet das Repository, wird keine neue Datei angelegt", async () => {
  const { gh, handy } = await paar();
  const vorher = gh.geschrieben;
  gh.status = 404;
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await handy.A.abgleichen();
  assert.equal(handy.A.stand().fehler, "fehlt");
  assert.equal(gh.geschrieben, vorher);
});

/* ------------------------------------------------------------------ */
bereich("Bibliothek");
const buch = (id, titel, mehr) => Object.assign({ id, titel, art: "Buch", stand: "will", sterne: 0, angelegt: stempel(), geaendert: stempel() }, mehr || {});
await test("Ein Buch vom Handy steht am Laptop, Sterne vom Laptop stehen am Handy", async () => {
  const { gh, handy, laptop } = await paar();
  handy.aendere((d) => { d.bibliothek = [buch("w1", "Ruhe")]; });
  await handy.A.abgleichen(); await laptop.A.abgleichen();
  assert.equal(laptop.daten.bibliothek[0].titel, "Ruhe");
  laptop.aendere((d) => { Object.assign(d.bibliothek[0], { sterne: 4, geaendert: stempel() }); });
  await laptop.A.abgleichen(); await handy.A.abgleichen();
  assert.equal(handy.daten.bibliothek[0].sterne, 4);
  assert.equal(gh.daten().bibliothek.length, 1);
});
await test("Zusammenfassungen und Links kommen aufs Gerät, stehen aber nie in daten.json", async () => {
  const { gh, handy } = await paar();
  gh.setze("wissen.json", { links: [{ name: "Sammlung", adresse: "https://example.org" }], texte: { w1: { zusammenfassung: "Kurz\n\nund gut" } } });
  const vorher = handy.uebernommen;
  await handy.A.abgleichen();
  assert.equal(handy.daten.wissenTexte.w1.zusammenfassung, "Kurz\n\nund gut");
  assert.equal(handy.daten.wissenLinks[0].name, "Sammlung");
  assert.equal(handy.uebernommen, vorher + 1);
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await handy.A.abgleichen();
  assert.equal(gh.daten().wissenTexte, undefined);
  assert.equal(gh.daten().wissenLinks, undefined);
  assert.equal(handy.uebernommen, vorher + 1);
});
await test("Fehlt wissen.json oder ist sie beschädigt, läuft alles andere weiter und der letzte Stand bleibt", async () => {
  const { gh, handy, laptop } = await paar();
  gh.setze("wissen.json", { texte: { w1: { zusammenfassung: "Da" } } });
  await handy.A.abgleichen();
  for (const kaputt of ["{kaputt", "[]", { texte: [] }]) {
    gh.setze("wissen.json", kaputt);
    laptop.aendere((d) => d.todos.push(todo("t" + JSON.stringify(kaputt), "x")));
    await laptop.A.abgleichen(); await handy.A.abgleichen();
    assert.equal(handy.A.stand().art, "gut");
    assert.equal(handy.daten.wissenTexte.w1.zusammenfassung, "Da");
  }
  assert.equal(handy.daten.todos.length, 3);
});
await test("Schritte, Kalorien, Puls und Atmung kommen mit, Unbrauchbares wird leer statt falsch", async () => {
  const { gh, handy } = await paar();
  gh.setze("gesundheit.json", { naechte: {}, schritte: { "2026-12-23": 8000 }, kalorien: [], puls: { "2026-12-24": 54 }, atem: "x", bewegungBis: "2026-12-24", unklar: { atem: "leer" } });
  await handy.A.abgleichen();
  const g = handy.daten.gesundheit;
  gleich([g.schritte, g.kalorien, g.puls, g.atem, g.bewegungBis, g.unklar], [{ "2026-12-23": 8000 }, {}, { "2026-12-24": 54 }, {}, "2026-12-24", { atem: "leer" }]);
});
await test("Schlaf und Gewicht kommen aufs Gerät, stehen aber nie in daten.json", async () => {
  const { gh, handy } = await paar();
  gh.setze("gesundheit.json", { version: 1, stand: "2026-12-24T07:00:00.000Z", naechte: { "2026-12-24": { schlaf: 437 } }, gewicht: { "2026-12-24": 80 }, groesse: 184 });
  const vorher = handy.uebernommen;
  await handy.A.abgleichen();
  assert.equal(handy.daten.gesundheit.naechte["2026-12-24"].schlaf, 437);
  gleich([handy.daten.gesundheit.gewicht, handy.daten.gesundheit.fett, handy.daten.gesundheit.groesse], [{ "2026-12-24": 80 }, {}, 184]);
  assert.equal(handy.uebernommen, vorher + 1);
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await handy.A.abgleichen();
  assert.equal(gh.daten().gesundheit, undefined);
  assert.equal(handy.uebernommen, vorher + 1);
});
await test("Fehlt gesundheit.json oder ist sie beschädigt, läuft alles andere weiter und der letzte Stand bleibt", async () => {
  const { gh, handy, laptop } = await paar();
  gh.setze("gesundheit.json", { naechte: { "2026-12-24": { schlaf: 437 } } });
  await handy.A.abgleichen();
  const schlecht = ["{kaputt", "[]", "null", { naechte: [] }, { naechte: null }];
  for (const kaputt of schlecht) {
    gh.setze("gesundheit.json", kaputt);
    laptop.aendere((d) => d.todos.push(todo("t" + JSON.stringify(kaputt), "x")));
    await laptop.A.abgleichen(); await handy.A.abgleichen();
    assert.equal(handy.A.stand().art, "gut");
    assert.equal(handy.daten.gesundheit.naechte["2026-12-24"].schlaf, 437);
  }
  assert.equal(handy.daten.todos.length, schlecht.length);
});
await test("Fußball von zwei Geräten am selben Tag bleibt ein Eintrag, das jüngere Rückgängig gilt", () => {
  const f = (id, zeit, mehr) => ({ id, routineId: "sport-fussball", tag: "2026-12-13", zeit, ...mehr });
  const m = zusammenfuehren({ ...leer(), erledigt: [f("a", "2026-12-13T18:00:00.000Z")] }, { ...leer(), erledigt: [f("b", "2026-12-13T19:00:00.000Z", { geloescht: true })] });
  assert.equal(m.erledigt.length, 1);
  assert.equal(m.erledigt[0].geloescht, true);
});
await test("Eine ältere App ohne Bibliothek lässt sie im gemeinsamen Stand stehen", () => {
  const m = zusammenfuehren({ ...leer(), todos: [todo("a", "A")] }, { ...leer(), bibliothek: [buch("w1", "Ruhe")] });
  assert.equal(m.bibliothek.length, 1);
});

/* ------------------------------------------------------------------ */
bereich("Notion anstoßen");
const vorMinuten = (g, min) => g.C.speicher.speichereEinstellung("abgleich", Object.assign(g.C.speicher.ladeEinstellung("abgleich", {}), { notionZeit: Date.now() - min * 60000 }));
await test("Beim Verbinden einmal, beim Öffnen höchstens alle zehn Minuten", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  assert.equal(gh.angestossen.length, 2); /* Handy und Laptop je einmal */
  gleich(gh.angestossen[0].was, { event_type: "notion" });
  handy.verstecke(); handy.zeige();
  await warte(10);
  assert.equal(gh.angestossen.length, 2);
  vorMinuten(handy, 11);
  handy.verstecke(); handy.zeige();
  await warte(10);
  assert.equal(gh.angestossen.length, 3);
});
await test("Ein geändertes To-do geht beim Verlassen mit, ein Haken an einer Routine löst nichts aus", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  vorMinuten(handy, 3);
  handy.aendere((d) => d.erledigt.push(haken("bad", "2026-12-24")));
  await warte(60);
  handy.verstecke();
  await warte(10);
  assert.equal(gh.angestossen.length, 2);
  handy.zeige();
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  handy.verstecke();
  await warte(20);
  assert.equal(gh.angestossen.length, 3);
  assert.equal(gh.angestossen[2].beimVerlassen, true);
  assert.equal(gh.daten().todos.length, 1);
  handy.zeige(); handy.verstecke();
  await warte(10);
  assert.equal(gh.angestossen.length, 3);
});
await test("Eine geänderte Bibliothek geht beim Verlassen genauso mit", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  vorMinuten(handy, 3);
  handy.aendere((d) => { d.bibliothek = [buch("w1", "Ruhe")]; });
  handy.verstecke();
  await warte(20);
  assert.equal(gh.angestossen.length, 3);
});
await test("Darf der Schlüssel nicht anstoßen, läuft die App ohne Fehler weiter und fragt nicht dauernd nach", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  gh.anstossGeht = false;
  vorMinuten(handy, 11);
  handy.verstecke(); handy.zeige();
  await warte(20);
  assert.equal(handy.A.stand().fehler, null);
  gh.anstossGeht = true;
  handy.verstecke(); handy.zeige();
  await warte(20);
  assert.equal(gh.angestossen.length, 2);
});
await test("Ohne Internet wird das Anstoßen beim nächsten Öffnen nachgeholt", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  gh.aus = true;
  vorMinuten(handy, 11);
  handy.verstecke(); handy.zeige();
  await warte(20);
  gh.aus = false;
  handy.verstecke(); handy.zeige();
  await warte(20);
  assert.equal(gh.angestossen.length, 3);
});
await test("Der Knopf stößt auch früher an, aber nicht bei jedem Tipp", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  await handy.A.vonHand();
  assert.equal(gh.angestossen.length, 2);
  vorMinuten(handy, 1);
  await handy.A.vonHand();
  await warte(10);
  assert.equal(gh.angestossen.length, 3);
});
await test("Kurz nach dem Anstoßen sieht die App von allein nach dem Ergebnis", async () => {
  const { gh, handy } = await paar();
  await warte(10);
  const d = gh.daten(); d.todos.push(todo("aus-notion", "Neu aus Notion")); gh.setze("daten.json", d);
  assert.equal(handy.daten.todos.length, 0);
  handy.vorgestellt = 25000;
  await warte(350); /* im Test vergehen 25 Sekunden in einer Viertelsekunde */
  assert.equal(handy.daten.todos.length, 1);
});

bereich("Schlüssel");
await test("Der Schlüssel steht weder in der Sicherung noch in den gemeinsamen Daten", async () => {
  const { gh, handy } = await paar();
  handy.C.speicher.speichereDaten(handy.daten);
  assert.equal(handy.C.speicher.exportiere().includes(gh.token), false);
  assert.equal([...gh.dateien.values()].some((d) => d.text.includes(gh.token)), false);
});
await test("Nach dem Trennen geht nichts mehr hinaus, und der Schlüssel ist weg", async () => {
  const { gh, handy } = await paar();
  const vorher = gh.geschrieben;
  handy.A.trennen();
  handy.aendere((d) => d.todos.push(todo("a", "x")));
  await warte(80);
  assert.equal(gh.geschrieben, vorher);
  assert.equal([...handy.speicher.values()].some((w) => w.includes(gh.token)), false);
});

console.log("\n" + (fehler ? fehler + " von " + anzahl + " Tests fehlgeschlagen." : "Alle " + anzahl + " Tests bestanden."));
process.exit(fehler ? 1 : 0);
