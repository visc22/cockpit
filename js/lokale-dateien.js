/* Private Dateien, die nur auf dem eigenen Laptop liegen: Name, Routinen und Startwerte der Ziele.
   Online gibt es sie nicht, dort kommen die Daten aus dem Abgleich. Deshalb wird dort gar nicht erst danach gesucht. */
(function () {
  "use strict";
  const lokal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (!lokal) return;
  for (const datei of ["lokal.js", "daten/routinen.js", "daten/ziele-start.js"]) document.write('<script src="' + datei + '"><\/script>');
})();
