/* Macht aus daten/routinen.json die Datei daten/routinen.js, die die App beim Start per Doppelklick laden kann.
   Prüft dabei, ob jede Routine vollständig ist. Aufruf: node werkzeug/routinen-schreiben.mjs */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const quelle = fileURLToPath(new URL("../daten/routinen.json", import.meta.url));
const ziel = fileURLToPath(new URL("../daten/routinen.js", import.meta.url));
const BLOECKE = ["Morgen", "Abend", "Woche", "Monat", "Seltener"];
const RHYTHMEN = ["täglich", "alle X Tage", "X-mal pro Woche"];

const daten = JSON.parse(await readFile(quelle, "utf8"));
const fehler = [];
const ids = new Set();
if (!Array.isArray(daten.routinen)) fehler.push("Es fehlt die Liste \"routinen\".");

for (const r of daten.routinen || []) {
  const wer = "\"" + (r.name || r.id || "ohne Namen") + "\"";
  if (!r.id) fehler.push(wer + " hat keine id.");
  if (ids.has(r.id)) fehler.push(wer + " kommt doppelt vor.");
  ids.add(r.id);
  if (!r.name) fehler.push("Eine Routine hat keinen Namen.");
  if (!BLOECKE.includes(r.block)) fehler.push(wer + " hat einen unbekannten Block: " + r.block);
  if (!RHYTHMEN.includes(r.rhythmus)) fehler.push(wer + " hat einen unbekannten Rhythmus: " + r.rhythmus);
  if (r.rhythmus !== "täglich" && !(Number(r.anzahl) > 0)) fehler.push(wer + " braucht bei diesem Rhythmus eine Anzahl.");
  if (typeof r.reihenfolge !== "number") r.reihenfolge = 999;
  if (r.rhythmus === "täglich") r.anzahl = null;
  r.schritte = r.schritte || "";
  r.link = r.link || "";
}

if (fehler.length) {
  console.error("Nicht geschrieben, bitte erst beheben:\n- " + fehler.join("\n- "));
  process.exit(1);
}

const kopf = "/* Aus Notion übernommen, nicht von Hand ändern. Neu erzeugen mit: node werkzeug/routinen-schreiben.mjs\n" +
  "   Diese Datei ist privat und steht in der .gitignore. */\n";
await writeFile(ziel, kopf + "window.COCKPIT_ROUTINEN = " + JSON.stringify(daten, null, 2) + ";\n", "utf8");
console.log(daten.routinen.length + " Routinen geschrieben, Stand " + (daten.stand || "unbekannt") + ".");
