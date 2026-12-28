/* Kleiner lokaler Server für die Vorschau. Liefert die Dateien ohne Zwischenspeicher aus. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ORDNER = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PORT = Number(process.env.PORT) || 4173;
const TYPEN = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

createServer(async (anfrage, antwort) => {
  try {
    let pfad = decodeURIComponent(new URL(anfrage.url, "http://localhost").pathname);
    if (pfad.endsWith("/")) pfad += "index.html";
    const datei = normalize(join(ORDNER, pfad));
    const erlaubt = datei === ORDNER || datei.startsWith(ORDNER + sep);
    const versteckt = pfad.split("/").some((teil) => teil.startsWith("."));
    if (!erlaubt || versteckt || pfad.toLowerCase().endsWith(".md")) throw new Error("gesperrt");
    const inhalt = await readFile(datei);
    antwort.writeHead(200, {
      "Content-Type": TYPEN[extname(datei).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    antwort.end(inhalt);
  } catch {
    antwort.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    antwort.end("Nicht gefunden");
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log("Vorschau läuft auf http://localhost:" + PORT);
});
