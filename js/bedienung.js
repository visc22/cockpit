/* Bedienteile, die über allen Ansichten liegen: Meldung mit "Rückgängig",
   Eingabezeile für ein neues To-do, Blatt zum Ändern eines To-dos. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;
  const $ = (id) => document.getElementById(id);
  const wurzel = document.documentElement;

  /* ---------- Meldung ---------- */
  let meldungUhr = null, rueckFn = null;

  function melde(text, rueckgaengig) {
    const dauer = rueckgaengig ? 6000 : 2600;
    $("meldung").innerHTML = '<div class="meldung-kasten"><span>' + T.esc(text) + "</span>" +
      (rueckgaengig ? '<button type="button" data-aktion="rueckgaengig">Rückgängig</button>' : "") +
      '<i class="meldung-zeit" style="animation-duration:' + dauer + 'ms"></i></div>';
    rueckFn = rueckgaengig || null;
    $("meldung").classList.add("da");
    clearTimeout(meldungUhr);
    meldungUhr = setTimeout(meldungWeg, dauer);
  }
  function meldungWeg() {
    clearTimeout(meldungUhr);
    rueckFn = null;
    $("meldung").classList.remove("da");
  }
  function rueckgaengig() {
    const fn = rueckFn;
    meldungWeg();
    if (fn) fn();
  }

  /* ---------- Auswahl "Wann" ---------- */
  /* kurz: für die Eingabezeile, dort müssen alle Chips in eine Reihe passen */
  function wannWahl(heute, kurz) {
    const wt = L.wochentag(heute);
    const liste = [
      { id: "heute", name: "Heute", faellig: heute },
      { id: "morgen", name: "Morgen", faellig: L.plusTage(heute, 1) }
    ];
    if (wt < 4 && !kurz) liste.push({ id: "wochenende", name: "Wochenende", faellig: L.plusTage(heute, 5 - wt) });
    if (wt < 6) liste.push({ id: "naechste", name: "Nächste Woche", faellig: L.plusTage(L.wochenStart(heute), 7) });
    liste.push({ id: "spaeter", name: "Später", faellig: null });
    return liste;
  }
  const chip = (id, inhalt, an) => '<button type="button" class="chip' + (an ? " an" : "") + '" data-wann="' + id + '" data-key="c-' + id + '">' + inhalt + "</button>";

  /* ---------- Eingabezeile ---------- */
  let wahl = null; /* von Hand gewählter Chip, sonst gilt das erkannte Datum oder "Heute" */

  function eingabeStand() {
    const heute = L.heute();
    const roh = $("eingabeText").value.trim();
    const erkannt = L.erkenneDatum(roh, heute);
    const liste = wannWahl(heute, true);
    const gilt = !!(erkannt.faellig && erkannt.text);
    const treffer = gilt ? liste.find((w) => w.faellig === erkannt.faellig) : null;
    let aktiv = wahl;
    if (!aktiv) aktiv = gilt ? (treffer ? treffer.id : "erkannt") : "heute";
    return { heute, roh, erkannt, liste, gilt, treffer, aktiv };
  }

  function eingabeZeichnen() {
    const s = eingabeStand();
    let html = "";
    if (s.gilt && !s.treffer) html += chip("erkannt", T.esc(L.datumKurz(s.erkannt.faellig)) + " <small>erkannt</small>", s.aktiv === "erkannt");
    for (const w of s.liste) {
      const auto = !wahl && s.gilt && s.treffer && s.treffer.id === w.id;
      html += chip(w.id, T.esc(w.name) + (auto ? " <small>erkannt</small>" : ""), s.aktiv === w.id);
    }
    T.abgleichen($("eingabeWann"), html);
    $("eingabe").classList.toggle("hat-text", s.roh !== "");
  }

  function eingabeAbschicken() {
    const s = eingabeStand();
    if (!s.roh) { eingabeZu(); return; }
    let text = s.roh, faellig = s.heute;
    if (wahl && wahl !== "erkannt") faellig = s.liste.find((w) => w.id === wahl).faellig;
    else if (s.gilt) { text = s.erkannt.text; faellig = s.erkannt.faellig; }
    C.app.todoAnlegen(text, faellig);
    $("eingabeText").value = "";
    wahl = null;
    eingabeZeichnen();
    $("eingabeText").focus();
  }

  function eingabeAuf() {
    wurzel.classList.add("eingabe-offen");
    eingabeZeichnen();
    $("eingabeText").focus();
  }
  function eingabeZu() {
    wurzel.classList.remove("eingabe-offen");
    wahl = null;
    $("eingabeText").blur();
    eingabeZeichnen();
  }

  /* ---------- Blatt: To-do ändern ---------- */
  let blattId = null;

  function blattAuf(id) {
    const t = C.app.todo(id);
    if (!t) return;
    blattId = id;
    const liste = wannWahl(L.heute());
    const treffer = liste.find((w) => w.faellig === t.faellig);
    let chips = "";
    if (!treffer) chips += chip("bleibt", T.esc(L.datumKurz(t.faellig)), true);
    for (const w of liste) chips += chip(w.id, T.esc(w.name), !!treffer && treffer.id === w.id);
    $("blatt").innerHTML = '<div class="blatt-grund" data-aktion="blatt-zu"></div>' +
      '<div class="blatt-karte" role="dialog" aria-modal="true" aria-label="To-do ändern"><div class="blatt-griff"></div>' +
      '<p class="blatt-titel">To-do ändern</p>' +
      '<input id="blattText" class="feld" type="text" enterkeyhint="done" autocomplete="off" aria-label="Text des To-dos" value="' + T.esc(t.text) + '">' +
      '<div class="chips" id="blattWann">' + chips + "</div>" +
      '<div class="blatt-fuss"><button type="button" class="knopf rot" data-aktion="blatt-loeschen">' + T.icon("korb") + "Löschen</button>" +
      '<button type="button" class="knopf voll" data-aktion="blatt-fertig">Fertig</button></div></div>';
    $("blatt").hidden = false;
    meldungWeg();
  }

  /* Schließt das Blatt und übernimmt dabei Text und, falls gewählt, das neue Datum */
  function blattZu(neuesWann) {
    if (!blattId) return;
    const id = blattId;
    const feld = $("blattText");
    const text = feld ? feld.value.trim() : "";
    blattId = null;
    $("blatt").hidden = true;
    $("blatt").innerHTML = "";
    const aenderung = {};
    if (text) aenderung.text = text;
    if (neuesWann && neuesWann !== "bleibt") aenderung.faellig = wannWahl(L.heute()).find((w) => w.id === neuesWann).faellig;
    C.app.todoAendern(id, aenderung);
  }

  function blattLoeschen() {
    const id = blattId;
    blattId = null;
    $("blatt").hidden = true;
    $("blatt").innerHTML = "";
    C.app.todoLoeschen(id);
  }

  /* ---------- Tastatur auf dem Handy: Leisten über die Tastatur heben ---------- */
  function tastaturBeobachten() {
    const vv = window.visualViewport;
    if (!vv) return;
    const anpassen = () => {
      const gezoomt = Math.abs(vv.scale - 1) > 0.01;
      const hoehe = gezoomt ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const da = hoehe > 80;
      wurzel.style.setProperty("--tastatur", (da ? hoehe : 0) + "px");
      wurzel.classList.toggle("tastatur-da", da);
    };
    vv.addEventListener("resize", anpassen);
    vv.addEventListener("scroll", anpassen);
  }

  function start() {
    $("eingabe").addEventListener("submit", (e) => { e.preventDefault(); eingabeAbschicken(); });
    $("eingabeText").addEventListener("input", eingabeZeichnen);
    $("eingabeText").addEventListener("focus", () => { wurzel.classList.add("eingabe-offen"); eingabeZeichnen(); });
    $("eingabeGrund").addEventListener("click", eingabeZu);
    /* Chips und Senden-Knopf sollen dem Textfeld nicht den Fokus nehmen */
    const fokusHalten = (e) => { if (e.target.closest(".chip, .eingabe-los, .eingabe-plus")) e.preventDefault(); };
    $("eingabe").addEventListener("mousedown", fokusHalten);
    $("eingabeWann").addEventListener("click", (e) => {
      const c = e.target.closest("[data-wann]");
      if (!c) return;
      wahl = c.getAttribute("data-wann");
      eingabeZeichnen();
      $("eingabeText").focus();
    });
    $("eingabe").addEventListener("click", (e) => { if (e.target.closest(".eingabe-plus")) $("eingabeText").focus(); });

    $("blatt").addEventListener("click", (e) => {
      const c = e.target.closest("[data-wann]");
      if (c) { blattZu(c.getAttribute("data-wann")); return; }
      const a = e.target.closest("[data-aktion]");
      if (!a) return;
      const aktion = a.getAttribute("data-aktion");
      if (aktion === "blatt-loeschen") blattLoeschen();
      else blattZu(null);
    });
    $("blatt").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); blattZu(null); } });

    $("meldung").addEventListener("click", (e) => { if (e.target.closest('[data-aktion="rueckgaengig"]')) rueckgaengig(); });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (blattId) blattZu(null);
      else if (wurzel.classList.contains("eingabe-offen")) eingabeZu();
    });

    tastaturBeobachten();
    eingabeZeichnen();
  }

  C.bedienung = { start, melde, meldungWeg, eingabeAuf, eingabeZu, blattAuf };
})();
