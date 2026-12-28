/* Bedienteile, die über allen Ansichten liegen: Meldung mit "Rückgängig",
   Eingabezeile für ein neues To-do, ein Ziel oder etwas für die Bibliothek, Blatt zum Ändern. */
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
  /* Chip ohne Funktion: zeigt nur, was im Text erkannt wurde */
  const hinweis = (id, inhalt, erkannt) => '<span class="chip fest' + (erkannt ? " erkannt" : "") + '" data-key="h-' + id + '">' + inhalt + "</span>";

  /* ---------- Eingabezeile ---------- */
  let art = "todo"; /* "todo", "ziel" oder "wissen": was die Zeile gerade anlegt */
  const WORTE = { todo: ["Neues To-do"], ziel: ["Neues Ziel"], wissen: ["Titel oder Link", "Titel oder Link für die Bibliothek"] };
  let wahl = null;  /* von Hand gewählter Chip, sonst gilt das erkannte Datum oder "Heute" */

  function setzeEingabe(neu) {
    if (neu === art) return;
    art = neu;
    wahl = null;
    const wort = WORTE[art];
    $("eingabeText").value = "";
    $("eingabeText").placeholder = wort[0];
    $("eingabeText").setAttribute("aria-label", wort[wort.length - 1]);
    eingabeZeichnen();
  }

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

  function zielHinweise(roh) {
    if (!roh) return hinweis("beispiel", "Beispiel: Gewicht von 82 auf 78 kg bis 30.6.");
    const z = L.erkenneZiel(roh, L.heute());
    const einheit = z.einheit ? " " + T.esc(z.einheit) : "";
    let html;
    if (z.erkannt === "von-auf") html = hinweis("zahl", "von " + L.zahlText(z.start) + " auf " + L.zahlText(z.soll) + einheit + " <small>erkannt</small>", true);
    else if (z.erkannt === "zahl") html = hinweis("zahl", "Ziel " + L.zahlText(z.soll) + einheit + " <small>erkannt</small>", true);
    else html = hinweis("zahl", "ohne Zahl, zählt in Prozent");
    /* mit Jahr, wenn der Termin nicht mehr in diesem Jahr liegt */
    if (z.termin) html += hinweis("termin", T.esc(L.terminText(z.termin, L.heute()).text.split(" · ")[0]) + " <small>erkannt</small>", true);
    return html;
  }

  /* Buch, Artikel, Video oder Podcast. Aus einem Link ergibt sich die Art von selbst, ein Tipp ändert sie. */
  function wissenHinweise(roh) {
    const w = L.erkenneWissen(roh), aktiv = wahl || w.art;
    let html = L.wissenArten().map((a) => chip(a, T.esc(a) + (!wahl && w.artErkannt && a === w.art ? " <small>erkannt</small>" : ""), a === aktiv)).join("");
    if (roh && w.von) html += hinweis("von", "von " + T.esc(w.von) + " <small>erkannt</small>", true);
    if (roh && w.stand !== "will") html += hinweis("stand", (w.stand === "laeuft" ? "läuft gerade" : "fertig" + (w.sterne ? ", " + C.wissen.sterneWort(w.sterne) : "")) + " <small>erkannt</small>", true);
    return html;
  }

  function eingabeZeichnen() {
    const roh = $("eingabeText").value.trim();
    let html = "";
    if (art === "ziel") html = zielHinweise(roh);
    else if (art === "wissen") html = wissenHinweise(roh);
    else {
      const s = eingabeStand();
      if (s.gilt && !s.treffer) html += chip("erkannt", T.esc(L.datumKurz(s.erkannt.faellig)) + " <small>erkannt</small>", s.aktiv === "erkannt");
      for (const w of s.liste) {
        const auto = !wahl && s.gilt && s.treffer && s.treffer.id === w.id;
        html += chip(w.id, T.esc(w.name) + (auto ? " <small>erkannt</small>" : ""), s.aktiv === w.id);
      }
    }
    T.abgleichen($("eingabeWann"), html);
    $("eingabe").classList.toggle("hat-text", roh !== "");
  }

  function eingabeAbschicken() {
    const roh = $("eingabeText").value.trim();
    if (!roh) { eingabeZu(); return; }
    if (art === "ziel") C.app.zielAnlegen(L.erkenneZiel(roh, L.heute()));
    else if (art === "wissen") C.app.wissenAnlegen(Object.assign(L.erkenneWissen(roh), wahl ? { art: wahl } : {}));
    else {
      const s = eingabeStand();
      let text = s.roh, faellig = s.heute;
      if (wahl && wahl !== "erkannt") faellig = s.liste.find((w) => w.id === wahl).faellig;
      else if (s.gilt) { text = s.erkannt.text; faellig = s.erkannt.faellig; }
      C.app.todoAnlegen(text, faellig);
    }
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

  /* ---------- Blatt von unten ---------- */
  let blatt = null; /* { art: "todo" | "ziel" | "leitsatz" | "vision" | "wissen", id } */

  function blattZeigen(name, inhalt) {
    $("blatt").innerHTML = '<div class="blatt-grund" data-aktion="blatt-zu"></div>' +
      '<div class="blatt-karte" role="dialog" aria-modal="true" aria-label="' + T.esc(name) + '"><div class="blatt-griff"></div>' + inhalt + "</div>";
    $("blatt").hidden = false;
    meldungWeg();
  }
  function blattLeeren() {
    blatt = null;
    $("blatt").hidden = true;
    $("blatt").innerHTML = "";
  }
  const fuss = (mitLoeschen, wort) => '<div class="blatt-fuss">' +
    (mitLoeschen ? '<button type="button" class="knopf rot" data-aktion="blatt-loeschen">' + T.icon("korb") + "Löschen</button>" : "") +
    '<button type="button" class="knopf voll" data-aktion="blatt-fertig">' + (wort || "Fertig") + "</button></div>";
  /* Liefert den Text eines Feldes nur, wenn er geändert wurde. So entsteht kein "Geändert" durch bloßes Öffnen. */
  const neu = (id) => { const f = $(id); return f && f.value !== f.defaultValue ? f.value.trim() : null; };

  /* To-do ändern */
  function blattAuf(id) {
    const t = C.app.todo(id);
    if (!t) return;
    blatt = { art: "todo", id };
    const liste = wannWahl(L.heute());
    const treffer = liste.find((w) => w.faellig === t.faellig);
    let chips = "";
    if (!treffer) chips += chip("bleibt", T.esc(L.datumKurz(t.faellig)), true);
    for (const w of liste) chips += chip(w.id, T.esc(w.name), !!treffer && treffer.id === w.id);
    blattZeigen("To-do ändern", '<p class="blatt-titel">To-do ändern</p>' +
      '<input id="blattText" class="feld" type="text" enterkeyhint="done" autocomplete="off" aria-label="Text des To-dos" value="' + T.esc(t.text) + '">' +
      '<div class="chips" id="blattWann">' + chips + "</div>" + fuss(true));
  }

  /* Ziel: Stand eintragen und nächsten Schritt festlegen, alles Weitere liegt hinter einem Tipp */
  function zielBlattAuf(id) {
    const z = C.app.ziel(id);
    if (!z) return;
    blatt = { art: "ziel", id };
    const feld = (fid, wort, wert, zusatz) => '<label class="feld-reihe"><span class="feld-wort">' + wort + "</span>" +
      '<input id="' + fid + '" class="feld" enterkeyhint="done" autocomplete="off" value="' + T.esc(wert) + '" ' + (zusatz || 'type="text"') + "></label>";
    const zahlFeld = 'type="text" inputmode="decimal"';
    blattZeigen("Ziel ändern", '<p class="blatt-titel">Ziel</p><p class="blatt-name">' + T.esc(z.name) + "</p>" +
      '<label class="feld-reihe"><span class="feld-wort">Stand jetzt</span><span class="feld-mit-einheit">' +
      '<input id="zielIst" class="feld" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="' + T.esc(L.zahlText(z.ist)) + '">' +
      (z.einheit ? '<span class="feld-einheit">' + T.esc(z.einheit) + "</span>" : "") + "</span></label>" +
      feld("zielSchritt", "Nächster Schritt", z.schritt || "") +
      '<button type="button" class="blatt-mehr" data-aktion="blatt-mehr" aria-expanded="false">Name, Zielwert und Termin' + T.icon("runter") + "</button>" +
      '<div class="blatt-weiter" id="zielMehr" hidden>' +
      feld("zielName", "Name", z.name) +
      '<div class="feld-drei">' + feld("zielStart", "Start", L.zahlText(z.start), zahlFeld) + feld("zielSoll", "Ziel", L.zahlText(z.soll), zahlFeld) + feld("zielEinheit", "Einheit", z.einheit || "") + "</div>" +
      feld("zielTermin", "Termin", z.termin || "", 'type="date"') +
      '<label class="schalter"><input id="zielStartseite" type="checkbox"' + (z.startseite !== false ? " checked" : "") + "><span>Auf der Startseite zeigen</span></label>" +
      "</div>" + fuss(true));
  }

  function zielUebernehmen(id) {
    const a = {};
    const zahl = (fid, feldName) => { const t = neu(fid); if (t !== null) { const n = L.leseZahl(t); if (n !== null) a[feldName] = n; } };
    zahl("zielIst", "ist");
    zahl("zielStart", "start");
    zahl("zielSoll", "soll");
    const schritt = neu("zielSchritt"), name = neu("zielName"), einheit = neu("zielEinheit"), termin = neu("zielTermin");
    if (schritt !== null) a.schritt = schritt;
    if (name) a.name = name;
    if (einheit !== null) a.einheit = einheit;
    if (termin !== null) a.termin = /^\d{4}-\d{2}-\d{2}$/.test(termin) ? termin : null;
    const start = $("zielStartseite");
    if (start && start.checked !== start.defaultChecked) a.startseite = start.checked;
    return a;
  }

  /* Der kurze Text "Wer will ich sein?" oben auf der Ziele-Seite */
  function leitsatzBlattAuf() {
    blatt = { art: "leitsatz" };
    blattZeigen("Wer will ich sein?", '<p class="blatt-titel">Wer will ich sein?</p>' +
      '<textarea id="leitsatzText" class="feld hoch" rows="4" autocomplete="off" aria-label="Wer will ich sein?" placeholder="Ein, zwei Sätze reichen.">' +
      T.esc(C.app.leitsatz()) + "</textarea>" + fuss(false));
  }

  /* Bild vom Vision Board: ein Satz und, wenn gewünscht, eins der Ziele */
  function visionBlattAuf(id, neuesBild) {
    const e = C.app.visionBild(id);
    if (!e) return;
    const ziele = C.app.zieleListe();
    const zielId = ziele.some((z) => z.id === e.zielId) ? e.zielId : "";
    blatt = { art: "vision", id, zielId, zielVorher: zielId };
    const zielChip = (zid, name) => '<button type="button" class="chip' + (zid === zielId ? " an" : "") + '" data-aktion="vision-ziel" data-id="' + T.esc(zid) + '" aria-pressed="' + (zid === zielId) + '"><span class="chip-text">' + T.esc(name) + "</span></button>";
    blattZeigen(neuesBild ? "Neues Bild" : "Bild ändern", '<p class="blatt-titel">' + (neuesBild ? "Neues Bild" : "Bild ändern") + "</p>" +
      '<textarea id="visionSatz" class="feld hoch kurz" rows="2" enterkeyhint="done" autocomplete="off" aria-label="Satz zum Bild" placeholder="Ein kurzer Satz dazu">' + T.esc(e.satz || "") + "</textarea>" +
      (ziele.length ? '<div class="feld-reihe"><span class="feld-wort">Gehört zum Ziel</span><div class="chips umbruch">' + zielChip("", "Keins") + ziele.map((z) => zielChip(z.id, z.name)).join("") + "</div></div>" : "") + fuss(true));
  }
  function visionZielWaehlen(knopf) {
    blatt.zielId = knopf.getAttribute("data-id");
    $("blatt").querySelectorAll('[data-aktion="vision-ziel"]').forEach((k) => {
      k.classList.toggle("an", k === knopf);
      k.setAttribute("aria-pressed", k === knopf ? "true" : "false");
    });
  }

  /* Eintrag der Bibliothek: Weg zum Inhalt, Stand, Sterne, eigener Satz, bei Büchern die Zusammenfassung */
  function wissenBlattAuf(id) {
    const x = C.app.wissenInfo(id);
    if (!x) return;
    blatt = { art: "wissen", id, sterne: x.e.sterne || 0, typ: x.art, kategorie: x.e.kategorie || "", vorher: { sterne: x.e.sterne || 0, typ: x.art, kategorie: x.e.kategorie || "" } };
    blattZeigen(x.e.titel, C.wissen.blatt(x, x.kategorien) + fuss(true, "Speichern"));
  }
  function wissenSternWaehlen(wert) {
    blatt.sterne = blatt.sterne === wert ? 0 : wert; /* derselbe Stern noch einmal nimmt die Bewertung zurück */
    $("blatt").querySelectorAll(".stern").forEach((k, i) => { k.classList.toggle("an", i < blatt.sterne); k.setAttribute("aria-pressed", i < blatt.sterne ? "true" : "false"); });
  }
  function wissenWahl(knopf) {
    const gruppe = knopf.getAttribute("data-gruppe");
    blatt[gruppe] = knopf.getAttribute("data-id");
    $("blatt").querySelectorAll('[data-gruppe="' + gruppe + '"]').forEach((k) => { k.classList.toggle("an", k === knopf); k.setAttribute("aria-pressed", k === knopf ? "true" : "false"); });
  }
  function wissenUebernehmen(b, stand) {
    const a = {}, satz = neu("wissenSatz"), titel = neu("wissenTitel"), von = neu("wissenVon"), link = neu("wissenLink"), am = neu("wissenAm");
    if (satz !== null) a.satz = satz.replace(/\s+/g, " ");
    if (titel) a.titel = titel;
    if (von !== null) a.von = von;
    if (link !== null) a.link = link;
    if (am !== null && (!am || am <= L.heute())) a.fertigAm = am || null;
    if (b.sterne !== b.vorher.sterne) a.sterne = b.sterne;
    if (b.typ !== b.vorher.typ) a.art = b.typ;
    if (b.kategorie !== b.vorher.kategorie) a.kategorie = b.kategorie;
    if (stand) a.stand = stand;
    return a;
  }

  /* Schließt das Blatt und übernimmt dabei, was geändert wurde */
  function blattZu(neuesWann) {
    if (!blatt) return;
    const b = blatt;
    if (b.art === "todo") {
      const feld = $("blattText");
      const text = feld ? feld.value.trim() : "";
      blattLeeren();
      const aenderung = {};
      if (text) aenderung.text = text;
      if (neuesWann && neuesWann !== "bleibt") aenderung.faellig = wannWahl(L.heute()).find((w) => w.id === neuesWann).faellig;
      C.app.todoAendern(b.id, aenderung);
    } else if (b.art === "ziel") {
      const aenderung = zielUebernehmen(b.id);
      blattLeeren();
      C.app.zielAendern(b.id, aenderung);
    } else if (b.art === "wissen") {
      const aenderung = wissenUebernehmen(b, neuesWann);
      blattLeeren();
      C.app.wissenAendern(b.id, aenderung);
    } else if (b.art === "vision") {
      const satz = neu("visionSatz"), aenderung = {};
      if (satz !== null) aenderung.satz = satz.replace(/\s+/g, " ");
      if (b.zielId !== b.zielVorher) aenderung.zielId = b.zielId || null;
      blattLeeren();
      C.app.visionAendern(b.id, aenderung);
    } else {
      const text = $("leitsatzText") ? $("leitsatzText").value : "";
      blattLeeren();
      C.app.leitsatzAendern(text);
    }
  }

  function blattLoeschen() {
    if (!blatt) return;
    const b = blatt;
    blattLeeren();
    if (b.art === "todo") C.app.todoLoeschen(b.id);
    else if (b.art === "ziel") C.app.zielLoeschen(b.id);
    else if (b.art === "vision") C.app.visionLoeschen(b.id);
    else if (b.art === "wissen") C.app.wissenLoeschen(b.id);
  }

  function blattMehr(knopf) {
    const mehr = knopf.nextElementSibling;
    if (!mehr) return;
    mehr.hidden = !mehr.hidden;
    knopf.setAttribute("aria-expanded", mehr.hidden ? "false" : "true");
    if (!mehr.hidden) knopf.scrollIntoView({ block: "start", behavior: "smooth" });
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
      else if (aktion === "blatt-mehr") blattMehr(a);
      else if (aktion === "vision-ziel") visionZielWaehlen(a);
      else if (aktion === "wissen-stern") wissenSternWaehlen(Number(a.getAttribute("data-wert")));
      else if (aktion === "wissen-wahl") wissenWahl(a);
      else if (aktion === "wissen-stand") blattZu(a.getAttribute("data-id"));
      else blattZu(null);
    });
    $("blatt").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.target.tagName !== "TEXTAREA" || e.target.id === "visionSatz" || e.target.id === "wissenSatz") && e.target.tagName !== "BUTTON") { e.preventDefault(); blattZu(null); }
    });
    /* Eine Zahl wird beim Antippen ganz markiert, damit der neue Stand sie gleich ersetzt */
    $("blatt").addEventListener("focusin", (e) => {
      if (e.target.getAttribute && e.target.getAttribute("inputmode") === "decimal") { try { e.target.select(); } catch (fehler) { /* nicht nötig */ } }
    });

    $("meldung").addEventListener("click", (e) => { if (e.target.closest('[data-aktion="rueckgaengig"]')) rueckgaengig(); });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (blatt) blattZu(null);
      else if (wurzel.classList.contains("eingabe-offen")) eingabeZu();
    });

    tastaturBeobachten();
    eingabeZeichnen();
  }

  /* Ist gerade etwas offen, das nicht unterbrochen werden darf? */
  const beschaeftigt = () => !!blatt || C.vision.offen() || C.vision.waehltGerade() || C.app.zustand.bilderWarten > 0 || wurzel.classList.contains("eingabe-offen") || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");

  C.bedienung = { start, beschaeftigt, melde, meldungWeg, eingabeAuf, eingabeZu, setzeEingabe, blattAuf, zielBlattAuf, leitsatzBlattAuf, visionBlattAuf, wissenBlattAuf, blattOffen: () => !!blatt };
})();
