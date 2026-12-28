/* Vision Board: oben groß das Bild des Tages mit dem Leitsatz, darunter alle anderen Bilder mit ihrem Satz.
   Ein Tipp auf ein Bild zeigt es ganz, dort lässt sich weiterwischen und der Satz ändern. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const T = C.teile, B = C.bedienung;
  const $ = (id) => document.getElementById(id);
  const wurzel = document.documentElement;

  const farbe = (e) => (/^#[0-9a-f]{6}$/i.test(e.farbe || "") ? e.farbe : "#1a2327");
  const istQuer = (e) => (e.breite || 1) >= (e.hoehe || 1) * 1.1;
  const beschreibung = (x) => x.e.satz || (x.ziel ? "Bild zu " + x.ziel.z.name : "Bild ohne Satz");

  /* Das Bild oder, solange es noch nicht auf dem Gerät ist, eine ruhige Fläche in seinem Farbton */
  function bild(x, klasse) {
    const url = C.bilder.url(x.e.id);
    return url ? '<img class="' + klasse + '" src="' + T.esc(url) + '" alt="" draggable="false" decoding="async">'
      : '<span class="' + klasse + ' fehlt">' + T.icon("vision") + "<small>Wird geladen</small></span>";
  }
  /* Das Ziel zum Bild: kleiner Ring, Name, Prozent */
  function zielZeile(x) {
    if (!x.ziel) return "";
    const anteil = x.ziel.st.anteil;
    return '<span class="vb-ziel">' + T.ring([{ wert: anteil, farbe: "ziel", r: 40, staerke: 17 }], { klasse: "klein" }) +
      '<span class="vb-name">' + T.esc(x.ziel.z.name) + "</span><b>" + T.prozent(anteil) + " %</b></span>";
  }
  const text = (x) => (x.e.satz || x.ziel ? '<span class="vb-text">' + (x.e.satz ? '<span class="vb-satz">' + T.esc(x.e.satz) + "</span>" : "") + zielZeile(x) + "</span>" : "");

  function kachel(x) {
    return '<button type="button" class="vb' + (istQuer(x.e) ? " quer" : "") + '" data-aktion="vision" data-id="' + T.esc(x.e.id) + '" data-key="v-' + T.esc(x.e.id) +
      '" style="--farbe:' + farbe(x.e) + '" aria-label="' + T.esc(beschreibung(x)) + ', groß zeigen">' + bild(x, "vb-bild") + text(x) + "</button>";
  }

  /* Karte auf der Startseite: das Bild des Tages */
  function startKarte(ctx) {
    const x = ctx.oben;
    return '<a class="karte vb vb-start" href="#/vision" data-key="vision-start" style="--farbe:' + farbe(x.e) + '" aria-label="' + T.esc("Vision Board: " + beschreibung(x)) + '">' +
      bild(x, "vb-bild") + text(x) + "</a>";
  }
  /* Schmales Bild oben auf der Karte eines Ziels */
  const zielBild = (x) => '<span class="zk-bild" style="--farbe:' + farbe(x.e) + '">' + bild(x, "zk-foto") + "</span>";

  /* ---------- Seite ---------- */
  function zeichne(ctx) {
    const x = ctx.oben, rest = ctx.bilder.filter((y) => y !== x);

    const kopf = '<header class="kopf rkopf"><a class="rund-knopf rkopf-zurueck" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a>" +
      '<p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">Vision Board</h1></header>';

    const satz = ctx.leitsatz || "Tippe hier und schreib in ein, zwei Sätzen, wer du sein willst.";
    const leitsatz = '<button type="button" class="vh-leitsatz' + (ctx.leitsatz ? (ctx.leitsatz.length > 110 ? " lang" : "") : " leer") + '" data-aktion="leitsatz">' +
      '<span class="titel">Wer will ich sein?</span><span class="vh-satz">' + T.esc(satz) + "</span></button>";

    let held;
    if (x) {
      const unter = x.e.satz || x.ziel
        ? '<button type="button" class="vh-unter" data-aktion="vision" data-id="' + T.esc(x.e.id) + '">' + (x.e.satz ? '<span class="vh-unter-satz">' + T.esc(x.e.satz) + "</span>" : "") + zielZeile(x) + "</button>" : "";
      held = '<section class="vh" data-key="vh" style="--farbe:' + farbe(x.e) + '">' +
        '<button type="button" class="vh-bild" data-aktion="vision" data-id="' + T.esc(x.e.id) + '" data-key="vh-' + T.esc(x.e.id) + '" aria-label="' + T.esc("Bild des Tages: " + beschreibung(x)) + ', groß zeigen">' + bild(x, "vh-foto") + "</button>" +
        kopf + leitsatz + "</section>" + unter;
    } else {
      held = '<section class="vh leer" data-key="vh-leer">' + kopf +
        '<button type="button" class="held-ring vh-ring" data-aktion="bild-neu">' + T.ring([{ wert: ctx.warten ? 0.25 : 0, farbe: "ziel", r: 41.5, staerke: 8 }], { skala: true }) +
        '<span class="held-mitte">' + (ctx.warten ? '<span class="held-von">Wird vorbereitet</span>' : T.icon("plus") + '<span class="held-von">Erstes Bild</span>') + "</span></button>" +
        leitsatz + "</section>";
    }

    /* Hochformate stehen zu zweit. Bleibt eins übrig, füllt daneben ein Feld für ein neues Bild die Lücke. */
    const hoch = rest.filter((y) => !istQuer(y.e)).length + ctx.warten;
    const board = rest.length || (x && ctx.warten)
      ? '<div class="vb-board">' + '<span class="vb warten" aria-label="Bild wird vorbereitet"></span>'.repeat(ctx.warten) + rest.map(kachel).join("") +
        (hoch % 2 ? '<button type="button" class="vb vb-neu" data-aktion="bild-neu" data-key="vb-neu">' + T.icon("plus") + "<span>Bild hinzufügen</span></button>" : "") + "</div>"
      : '<p class="vb-hinweis">' + (x ? "Dein erstes Bild ist da. Mit jedem weiteren wächst hier dein Board, und oben steht jeden Tag ein anderes."
        : "Such dir Fotos aus, die zeigen, wo du hinwillst: ein Ort, ein Mensch, ein Moment. Zu jedem passt ein kurzer Satz und, wenn du magst, eins deiner Ziele.") + "</p>";

    const stand = ctx.offen
      ? '<p class="status-zeile">' + (ctx.offen === 1 ? "1 Bild wird" : ctx.offen + " Bilder werden") + " noch gesichert</p>"
      : C.einstellungen.statusZeile(ctx.abgleich);

    const haupt = '<div class="v-ring s-vision" data-key="seite-vision"><div class="ring-links">' + held + '</div><div class="ring-rechts">' + board + stand + "</div></div>";
    const leiste = '<a class="zurueck-unten" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>" +
      '<button type="button" class="bild-neu" data-aktion="bild-neu"><span class="eingabe-plus">' + T.icon("plus") + "</span>Bild hinzufügen</button>";
    return { haupt, leiste };
  }

  /* ---------- Ein Bild ganz zeigen, weiterwischen ---------- */
  let auf = false;
  const band = () => $("schau").querySelector(".schau-band");
  const stelle = () => { const b = band(); return b && b.clientWidth ? Math.round(b.scrollLeft / b.clientWidth) : 0; };
  const seiten = () => Array.from($("schau").querySelectorAll(".schau-seite"));

  function schauSeite(x) {
    return '<figure class="schau-seite" data-key="s-' + T.esc(x.e.id) + '" data-id="' + T.esc(x.e.id) + '" style="--farbe:' + farbe(x.e) + '">' +
      '<div class="schau-platz">' + bild(x, "schau-bild") + "</div>" +
      (x.e.satz || x.ziel ? "<figcaption>" + (x.e.satz ? '<p class="schau-satz">' + T.esc(x.e.satz) + "</p>" : "") +
        (x.ziel ? '<button type="button" class="schau-ziel" data-aktion="ziel" data-id="' + T.esc(x.ziel.z.id) + '" aria-label="' + T.esc(x.ziel.z.name) + ', Stand eintragen">' + zielZeile(x) + "</button>" : "") + "</figcaption>" : "") + "</figure>";
  }
  function schauZeichnen(ctx) {
    if (!auf) return;
    if (!ctx.bilder.length) { schauZu(); return; }
    T.abgleichen($("schau"), '<div class="schau-band" tabindex="0" aria-label="Bilder, zum Weiterwischen">' + ctx.bilder.map(schauSeite).join("") + "</div>" +
      '<button type="button" class="rund-knopf schau-pfeil links" data-aktion="schau-vor" data-id="-1" aria-label="Voriges Bild">' + T.icon("zurueck") + "</button>" +
      '<button type="button" class="rund-knopf schau-pfeil rechts" data-aktion="schau-vor" data-id="1" aria-label="Nächstes Bild">' + T.icon("pfeil") + "</button>" +
      '<div class="schau-leiste"><button type="button" class="knopf" data-aktion="schau-zu">' + T.icon("zurueck") + 'Zurück</button><span class="schau-nr" data-fest="1"></span>' +
      '<button type="button" class="knopf" data-aktion="schau-aendern">Ändern</button></div>');
    nummer();
  }
  function nummer() {
    const n = seiten().length, i = Math.min(stelle(), n - 1), nr = $("schau").querySelector(".schau-nr");
    if (!nr) return;
    const wort = n > 1 ? i + 1 + " von " + n : "";
    if (nr.textContent !== wort) nr.textContent = wort;
    $("schau").classList.toggle("am-anfang", i <= 0);
    $("schau").classList.toggle("am-ende", i >= n - 1);
  }
  function schauAuf(id, ctx) {
    auf = true;
    $("schau").hidden = false;
    wurzel.classList.add("schau-offen");
    schauZeichnen(ctx);
    const i = Math.max(0, ctx.bilder.findIndex((x) => x.e.id === id));
    band().scrollLeft = i * band().clientWidth;
    nummer();
    band().focus({ preventScroll: true });
  }
  function schauZu() {
    if (!auf) return;
    auf = false;
    $("schau").hidden = true;
    $("schau").innerHTML = "";
    wurzel.classList.remove("schau-offen");
  }
  function schauVor(schritt) { band().scrollBy({ left: schritt * band().clientWidth, behavior: "smooth" }); }
  const aktuelles = () => { const s = seiten()[stelle()]; return s ? s.getAttribute("data-id") : null; };

  /* ---------- Bilder auswählen ---------- */
  let waehlt = 0; /* seit wann die Fotoauswahl offen ist. So lange darf die App nicht neu laden, sonst ist die Auswahl weg. */
  function waehlen() {
    waehlt = Date.now();
    $("bildWahl").value = "";
    $("bildWahl").click();
  }

  function start() {
    const schau = $("schau"), wahl = $("bildWahl");
    schau.addEventListener("scroll", nummer, true);
    schau.addEventListener("click", (e) => {
      const a = e.target.closest("[data-aktion]"), aktion = a && a.getAttribute("data-aktion");
      if (aktion === "schau-zu") schauZu();
      else if (aktion === "schau-aendern") B.visionBlattAuf(aktuelles());
      else if (aktion === "schau-vor") schauVor(Number(a.getAttribute("data-id")));
      else if (aktion === "ziel") B.zielBlattAuf(a.getAttribute("data-id"));
    });
    /* Vor allen anderen Tasten: Liegt ein Blatt darüber, gehört ihm die Taste */
    document.addEventListener("keydown", (e) => {
      if (!auf || B.blattOffen()) return;
      if (e.key === "Escape") { e.stopPropagation(); schauZu(); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); schauVor(e.key === "ArrowLeft" ? -1 : 1); }
    }, true);
    window.addEventListener("hashchange", schauZu);
    window.addEventListener("resize", () => { if (auf) nummer(); });

    wahl.addEventListener("change", () => { waehlt = 0; C.app.bilderAufnehmen(Array.from(wahl.files)); });
    wahl.addEventListener("cancel", () => { waehlt = 0; });

    /* Am Laptop gehen Bilder auch durch Hineinziehen und Einfügen */
    const hier = () => wurzel.getAttribute("data-seite") === "vision" && !auf && !B.blattOffen();
    document.addEventListener("dragover", (e) => { if (hier()) e.preventDefault(); });
    document.addEventListener("drop", (e) => {
      if (!hier() || !e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      C.app.bilderAufnehmen(Array.from(e.dataTransfer.files));
    });
    document.addEventListener("paste", (e) => {
      if (hier() && e.clipboardData && e.clipboardData.files.length) C.app.bilderAufnehmen(Array.from(e.clipboardData.files));
    });
  }

  C.vision = {
    start, zeichne, startKarte, zielBild, waehlen, schauAuf, schauZeichnen,
    offen: () => auf,
    waehltGerade: () => waehlt > 0 && Date.now() - waehlt < 10 * 60000
  };
})();
