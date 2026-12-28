/* Schreibt in sw.js, welche Dateien zur App gehören, und eine Version daraus. Vor jedem Veröffentlichen laufen lassen:
   node werkzeug/version-schreiben.mjs            schreibt
   node werkzeug/version-schreiben.mjs --pruefen  meldet nur, ob die Version noch passt */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const pfad = (name) => fileURLToPath(new URL("../" + name, import.meta.url));
const TEXT = /\.(html|css|js|svg|webmanifest)$/;
/* Zeilenenden zählen nicht, sie unterscheiden sich zwischen Windows und GitHub */
const lies = (name) => (TEXT.test(name) ? readFileSync(pfad(name), "utf8").replace(/\r\n/g, "\n") : readFileSync(pfad(name)));

const seite = lies("index.html"), angaben = JSON.parse(lies("manifest.webmanifest"));
const ausSeite = [...seite.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^":]+)"/g)].map((t) => t[1]);
const dateien = [...new Set(["index.html", ...ausSeite, ...angaben.icons.map((i) => i.src)])];
const fehlend = dateien.filter((d) => !existsSync(pfad(d)));
const privat = dateien.filter((d) => /^(daten\/|lokal\.js|BRIEFING)/.test(d));
if (fehlend.length || privat.length) {
  console.error("Abgebrochen. Fehlt: " + (fehlend.join(", ") || "nichts") + ". Privat: " + (privat.join(", ") || "nichts"));
  process.exit(1);
}

const ohneBlock = (s) => s.replace(/\/\* AUTOMATISCH ANFANG \*\/[\s\S]*?\/\* AUTOMATISCH ENDE \*\//, "/* AUTOMATISCH ANFANG */\n/* AUTOMATISCH ENDE */");
const sw = lies("sw.js");
const summe = createHash("sha256").update(ohneBlock(sw));
for (const d of dateien) summe.update("\0" + d + "\0").update(lies(d));
const version = summe.digest("hex").slice(0, 8);

if (process.argv.includes("--pruefen")) {
  const passt = sw.includes('const VERSION = "' + version + '";');
  console.log(passt ? "Version " + version + " passt." : "Die Version in sw.js ist veraltet. Bitte node werkzeug/version-schreiben.mjs laufen lassen.");
  process.exit(passt ? 0 : 1);
}
const block = "/* AUTOMATISCH ANFANG */\nconst VERSION = \"" + version + "\";\nconst DATEIEN = [\n" + dateien.map((d) => '  "' + d + '"').join(",\n") + "\n];\n/* AUTOMATISCH ENDE */";
writeFileSync(pfad("sw.js"), ohneBlock(sw).replace("/* AUTOMATISCH ANFANG */\n/* AUTOMATISCH ENDE */", () => block), "utf8");
console.log("Version " + version + " mit " + dateien.length + " Dateien geschrieben.");
