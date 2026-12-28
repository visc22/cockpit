/* Hält eine vollständige Kopie der App auf dem Gerät, damit sie ohne Internet und ohne Warten startet.
   Persönliche Daten laufen hier nie durch: Es geht nur um die Dateien aus der Liste, alles andere holt der Browser selbst.
   Version und Liste schreibt: node werkzeug/version-schreiben.mjs */
/* AUTOMATISCH ANFANG */
const VERSION = "e01ade58";
const DATEIEN = [
  "index.html",
  "css/basis.css",
  "css/ring.css",
  "css/routinen.css",
  "css/seiten.css",
  "css/vision.css",
  "css/wissen.css",
  "css/sport.css",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-180.png",
  "js/lokale-dateien.js",
  "js/speicher.js",
  "js/github.js",
  "js/abgleich.js",
  "js/bilder.js",
  "js/logik.js",
  "js/beispieldaten.js",
  "js/teile.js",
  "js/bedienung.js",
  "js/start.js",
  "js/routinen.js",
  "js/todos.js",
  "js/ziele.js",
  "js/vision.js",
  "js/wissen.js",
  "js/sport.js",
  "js/einstellungen.js",
  "js/offline.js",
  "js/app.js",
  "icons/icon-192.png",
  "icons/icon-512.png"
];
/* AUTOMATISCH ENDE */
const NAME = "cockpit-app-" + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(NAME)
    .then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  /* Nur die eigenen alten Kopien löschen. Unter derselben Adresse können andere Seiten liegen. */
  e.waitUntil(caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => n.startsWith("cockpit-app-") && n !== NAME).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const adresse = new URL(e.request.url);
  const wurzel = new URL("./", self.location).href;
  if (e.request.method !== "GET" || !adresse.href.startsWith(wurzel)) return;
  const datei = adresse.href.slice(wurzel.length).replace(/[?#].*$/, "") || "index.html";
  if (!DATEIEN.includes(datei)) return;
  e.respondWith(caches.open(NAME).then((c) => c.match(datei)).then((r) => r || fetch(e.request)));
});
