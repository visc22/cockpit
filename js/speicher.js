/* Laden und Speichern. Bewusst getrennt von der Oberfläche,
   damit später ein anderer Speicherort (GitHub, Cloudflare) nur diese Datei betrifft. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const PRAEFIX = "cockpit.v1.";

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

  C.speicher = {
    ladeDaten: () => lesen("daten", null),
    speichereDaten: (daten) => schreiben("daten", daten),
    loescheDaten: () => entfernen("daten"),
    ladeEinstellung: (name, ersatz) => lesen("einstellung." + name, ersatz),
    speichereEinstellung: (name, wert) => schreiben("einstellung." + name, wert),
    loescheEinstellung: (name) => entfernen("einstellung." + name),
    exportiere: () => JSON.stringify(lesen("daten", {}), null, 2)
  };
})();
