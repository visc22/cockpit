/* Damit die App auch ohne Internet startet: sw.js legt online eine Kopie der App-Dateien auf dem Gerät ab.
   Am Laptop (Doppelklick oder Vorschau) passiert hier nichts, dort liegen die Dateien ohnehin. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const PAUSE = 5 * 60000;   /* so oft höchstens nach einer neuen Fassung sehen. Am Handy bleibt die App oft tagelang offen */

  function start(meldeVersion) {
    const pruefen = new URLSearchParams(location.search).get("offline") === "1";
    if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || pruefen)) return;
    const sw = navigator.serviceWorker;
    const warSchonDa = !!sw.controller;
    let neu = false, zuletzt = Date.now();

    const version = async () => {
      const namen = (await caches.keys()).filter((n) => n.startsWith("cockpit-app-"));
      if (namen.length) meldeVersion(namen[namen.length - 1].replace("cockpit-app-", ""));
    };
    sw.register("sw.js", { updateViaCache: "none" }).then((r) => {
      sw.ready.then(version).catch(() => {});
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) return;
        /* Eine neue Fassung wird erst beim Zurückkommen geladen, nie mitten in einer Eingabe */
        if (neu && !C.bedienung.beschaeftigt()) { location.reload(); return; }
        if (Date.now() - zuletzt > PAUSE) { zuletzt = Date.now(); r.update().catch(() => {}); }
      });
    }).catch(() => { /* dann läuft die App eben nur mit Internet */ });
    sw.addEventListener("controllerchange", () => { neu = warSchonDa; version().catch(() => {}); });
  }

  C.offline = { start };
})();
