/* Laden und Speichern auf dem Gerät. Bewusst getrennt von der Oberfläche.
   Den Abgleich zwischen den Geräten macht abgleich.js, das Gespräch mit GitHub github.js.
   Bei einem Umzug, zum Beispiel zu Cloudflare, ändert sich nur github.js.

   - Erledigtes, To-dos, Ziele, Bibliothek und die zuletzt geholten Routinen liegen im Speicher des Browsers
   - Lokal am Laptop kommen die Routinen aus daten/routinen.js und die Startwerte der Ziele aus daten/ziele-start.js
   - Bilder vom Vision Board sind dafür zu groß und liegen in einer kleinen Datenbank des Browsers
   - Der Zugang zu GitHub liegt getrennt von den Daten und ist in keiner Sicherung enthalten */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const PRAEFIX = "cockpit.v1.";
  /* Die Vorschau mit Beispieldaten bekommt einen eigenen Platz, damit sie die echten Daten nie berührt */
  let bereich = "";

  function lesen(name, ersatz) {
    try {
      const roh = localStorage.getItem(PRAEFIX + name);
      return roh === null ? ersatz : JSON.parse(roh);
    } catch (fehler) {
      return ersatz;
    }
  }

  function schreiben(name, wert) {
    try {
      localStorage.setItem(PRAEFIX + name, JSON.stringify(wert));
      return true;
    } catch (fehler) {
      return false;
    }
  }

  function entfernen(name) {
    try {
      localStorage.removeItem(PRAEFIX + name);
    } catch (fehler) {
      /* ohne Speicher läuft die App trotzdem weiter */
    }
  }

  /* Die Routinen aus der Datei. Fehlt die Datei, kommt null zurück und es gilt der zuletzt gespeicherte Stand. */
  function ladeRoutinen() {
    const r = window.COCKPIT_ROUTINEN;
    if (!r || !Array.isArray(r.routinen)) return null;
    return { stand: r.stand || null, routinen: r.routinen.map((x) => Object.assign({}, x)) };
  }

  function ladeZieleStart() {
    const z = window.COCKPIT_ZIELE_START;
    return Array.isArray(z) ? z.map((x) => Object.assign({}, x)) : null;
  }

  /* ---------- Bilder ---------- */
  /* Ein Eintrag: { id, daten (ArrayBuffer), oben (GitHub-Name, in dessen Ablage das Bild schon liegt, sonst "") } */
  let datenbank = null, datenbankName = "";
  function oeffne() {
    const name = PRAEFIX + bereich + "bilder";
    if (datenbank && datenbankName === name) return datenbank;
    datenbankName = name;
    const p = new Promise((gut, schlecht) => {
      const a = indexedDB.open(name, 1);
      a.onupgradeneeded = () => a.result.createObjectStore("bilder", { keyPath: "id" });
      a.onsuccess = () => gut(a.result);
      a.onerror = () => schlecht(a.error);
    });
    datenbank = p;
    p.catch(() => { if (datenbank === p) datenbank = null; });
    return p;
  }
  async function beiBildern(art, tu, zweiterVersuch) {
    try {
      const d = await oeffne();
      return await new Promise((gut, schlecht) => {
        const t = d.transaction("bilder", art), a = tu(t.objectStore("bilder"));
        t.oncomplete = () => gut(a.result);
        t.onabort = t.onerror = () => schlecht(t.error);
      });
    } catch (fehler) {
      /* Das iPhone trennt die Verbindung manchmal, wenn die App im Hintergrund war. Einmal neu öffnen reicht dann. */
      if (zweiterVersuch) throw fehler;
      datenbank = null;
      return beiBildern(art, tu, true);
    }
  }

  C.speicher = {
    ladeBilder: () => beiBildern("readonly", (b) => b.getAll()),
    ladeBild: (id) => beiBildern("readonly", (b) => b.get(id)),
    speichereBild: (bild) => beiBildern("readwrite", (b) => b.put(bild)),
    loescheBild: (id) => beiBildern("readwrite", (b) => b.delete(id)),
    loescheBilder: () => beiBildern("readwrite", (b) => b.clear()),
    setzeBeispiel: (an) => { bereich = an ? "beispiel." : ""; },
    ladeDaten: () => lesen(bereich + "daten", null),
    speichereDaten: (daten) => schreiben(bereich + "daten", daten),
    loescheDaten: () => entfernen(bereich + "daten"),
    ladeRoutinen,
    ladeZieleStart,
    ladeEinstellung: (name, ersatz) => lesen("einstellung." + name, ersatz),
    speichereEinstellung: (name, wert) => schreiben("einstellung." + name, wert),
    loescheEinstellung: (name) => entfernen("einstellung." + name),
    exportiere: () => JSON.stringify(lesen(bereich + "daten", {}), null, 2)
  };
})();
