/* Zustand, Aktionen und Start der App. Die Ansichten selbst liegen in start-*.js. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile, S = C.speicher, B = C.bedienung;
  const wurzel = document.documentElement;
  const VARIANTEN = ["ring", "fokus", "dashboard"];

  const SEITEN = {
    routinen: { name: "Routinen", titel: "Kommt als Nächstes", text: "Morgen, Abend, Woche, Monat und Seltener, mit Verlauf und tatsächlichem Durchschnitt. Diese Seite baue ich in der Variante, für die du dich entscheidest." },
    todos: { name: "To-dos", titel: "Kommt als Nächstes", text: "Alle To-dos für heute, diese Woche und später. Auf der Startseite kannst du sie schon anlegen, abhaken und ändern." },
    ziele: { name: "Ziele", titel: "Kommt als Nächstes", text: "Ziel, Ist, Soll, Termin und der nächste Schritt. Oben ein kurzer Text: Wer will ich sein?" },
    sport: { name: "Sport", titel: "Kommt später", text: "Einheiten, Gewicht, Taille und Schlaf als Verlauf." },
    vermoegen: { name: "Vermögen", titel: "Kommt später", text: "Gesamtwert, Aufteilung und Verlauf. Erst wenn die App eine richtige Anmeldung hat." },
    wissen: { name: "Wissen", titel: "Kommt später", text: "Notizen, Bücher und gespeichertes Wissen." },
    alltag: { name: "Alltag", titel: "Kommt später", text: "Verträge, Versicherungen, Steuern, Auto und Dokumente." }
  };

  const zustand = {
    daten: null,
    variante: "ring",
    frisch: null,   /* gerade abgehakt, für die kleine Bewegung am Haken */
    offen: {},      /* aufgeklappte Bereiche */
    zurueck: [],    /* Fokus: auf "Später" gestellt */
    haelt: []       /* Fokus: in der Liste abgehakt, bleibt bis zum nächsten Schritt stehen */
  };

  const stempel = () => new Date().toISOString();

  function speichern() {
    zustand.daten.geaendert = stempel();
    S.speichereDaten(zustand.daten);
  }

  /* ---------- Zeichnen ---------- */
  function seiteAusAdresse() {
    const id = (location.hash || "").replace(/^#\/?/, "");
    return Object.prototype.hasOwnProperty.call(SEITEN, id) ? id : null;
  }

  function seiteZeichnen(id) {
    const s = SEITEN[id];
    return '<div class="seite" data-key="seite-' + id + '"><header class="seite-kopf">' +
      '<a class="rund-knopf" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a><h1>" + T.esc(s.name) + "</h1></header>" +
      '<div class="karte seite-leer">' + T.icon(id) + '<p class="seite-leer-titel">' + T.esc(s.titel) + "</p><p>" + T.esc(s.text) + "</p></div></div>";
  }

  function kontext() {
    const ctx = L.uebersicht(zustand.daten, L.heute());
    ctx.frisch = zustand.frisch;
    ctx.offen = zustand.offen;
    ctx.zurueck = zustand.zurueck;
    ctx.haelt = zustand.haelt;
    ctx.phase = L.phase();
    ctx.gruss = L.gruss((window.COCKPIT_LOKAL && window.COCKPIT_LOKAL.name) || "");
    ctx.datum = L.datumLang(ctx.heute);
    return ctx;
  }

  function zeichne() {
    const ctx = kontext();
    const seite = seiteAusAdresse();
    const variante = C.varianten[zustand.variante];
    const bild = variante.zeichne(ctx, seite);
    wurzel.setAttribute("data-variante", zustand.variante);
    wurzel.setAttribute("data-seite", seite || "");
    T.abgleichen(document.getElementById("app"), seite ? seiteZeichnen(seite) : bild.haupt);
    T.abgleichen(document.getElementById("leiste"), seite ? (bild.leisteSeite || "") : (bild.leiste || ""));
    zustand.frisch = null;
  }

  /* ---------- Routinen ---------- */
  function setzeRoutine(id, tag, an) {
    let e = zustand.daten.erledigt.find((x) => x.routineId === id && x.tag === tag);
    if (!e) {
      if (!an) return;
      zustand.daten.erledigt.push({ id: L.neueId(), routineId: id, tag, zeit: stempel() });
      return;
    }
    if (an) delete e.geloescht;
    else e.geloescht = true;
    e.zeit = stempel();
  }
  const istErledigt = (id, tag) => zustand.daten.erledigt.some((x) => x.routineId === id && x.tag === tag && !x.geloescht);

  function routineUmschalten(id) {
    const r = zustand.daten.routinen.find((x) => x.id === id);
    if (!r) return;
    const heute = L.heute();
    const war = istErledigt(id, heute);
    setzeRoutine(id, heute, !war);
    zustand.frisch = war ? null : id;
    speichern();
    zeichne();
    if (war) B.meldungWeg();
    else B.melde(r.name + " erledigt", () => { setzeRoutine(id, heute, false); speichern(); zeichne(); });
  }

  function blockAbschliessen(name) {
    const ctx = kontext();
    const block = name === "Morgen" ? ctx.morgen : ctx.abend;
    const heute = ctx.heute;
    const offen = block.schritte.filter((x) => !x.st.erledigtHeute).map((x) => x.r.id);
    if (!offen.length) return;
    offen.forEach((id) => setzeRoutine(id, heute, true));
    speichern();
    zeichne();
    B.melde(name + " abgeschlossen", () => { offen.forEach((id) => setzeRoutine(id, heute, false)); speichern(); zeichne(); });
  }

  /* ---------- To-dos ---------- */
  const todo = (id) => zustand.daten.todos.find((t) => t.id === id && !t.geloescht) || null;

  function todoUmschalten(id) {
    const t = todo(id);
    if (!t) return;
    const war = !!t.erledigtAm;
    t.erledigtAm = war ? null : L.heute();
    t.geaendert = stempel();
    zustand.frisch = war ? null : id;
    speichern();
    zeichne();
    if (war) B.meldungWeg();
    else B.melde(t.text + " erledigt", () => { t.erledigtAm = null; t.geaendert = stempel(); speichern(); zeichne(); });
  }

  function todoAnlegen(text, faellig) {
    const t = { id: L.neueId(), text, faellig: faellig || null, erledigtAm: null, angelegt: stempel(), geaendert: stempel() };
    zustand.daten.todos.push(t);
    /* Ein neues To-do soll sofort zu sehen sein, auch wenn die Liste sonst gekürzt ist */
    zustand.offen.heute = zustand.offen.dtodos = zustand.offen.danach = true;
    speichern();
    zeichne();
    const wann = t.faellig ? "Für " + L.wann(t.faellig, L.heute()) + " gespeichert" : "Für später gespeichert";
    B.melde(wann, () => { t.geloescht = true; t.geaendert = stempel(); speichern(); zeichne(); });
  }

  function todoAendern(id, aenderung) {
    const t = todo(id);
    if (!t) return;
    const vorher = { text: t.text, faellig: t.faellig };
    const neuText = Object.prototype.hasOwnProperty.call(aenderung, "text") ? aenderung.text : t.text;
    const neuFaellig = Object.prototype.hasOwnProperty.call(aenderung, "faellig") ? aenderung.faellig : t.faellig;
    if (neuText === vorher.text && neuFaellig === vorher.faellig) return;
    t.text = neuText;
    t.faellig = neuFaellig;
    t.geaendert = stempel();
    speichern();
    zeichne();
    const wort = neuFaellig !== vorher.faellig
      ? (neuFaellig ? "Auf " + L.wann(neuFaellig, L.heute()) + " verschoben" : "Auf später verschoben")
      : "Geändert";
    B.melde(wort, () => { t.text = vorher.text; t.faellig = vorher.faellig; t.geaendert = stempel(); speichern(); zeichne(); });
  }

  function todoLoeschen(id) {
    const t = todo(id);
    if (!t) return;
    t.geloescht = true;
    t.geaendert = stempel();
    speichern();
    zeichne();
    B.melde("Gelöscht", () => { delete t.geloescht; t.geaendert = stempel(); speichern(); zeichne(); });
  }

  /* ---------- Tipper ---------- */
  function beiTipp(e) {
    const a = e.target.closest("[data-aktion]");
    if (!a) return;
    const aktion = a.getAttribute("data-aktion");
    const id = a.getAttribute("data-id");
    const inFokusListe = zustand.variante === "fokus" && !!a.closest("[data-haelt]");
    if (aktion === "routine") {
      if (inFokusListe && !zustand.haelt.includes(id)) zustand.haelt.push(id);
      routineUmschalten(id);
    } else if (aktion === "todo") {
      if (inFokusListe && !zustand.haelt.includes(id)) zustand.haelt.push(id);
      todoUmschalten(id);
    } else if (aktion === "block") blockAbschliessen(id);
    else if (aktion === "todo-aendern") B.blattAuf(id);
    else if (aktion === "eingabe") B.eingabeAuf();
    else if (aktion === "aufklappen") { zustand.offen[id] = !zustand.offen[id]; zeichne(); }
    else if (aktion === "fokus-erledigt") {
      zustand.haelt = [];
      if (a.getAttribute("data-typ") === "todo") todoUmschalten(id); else routineUmschalten(id);
    } else if (aktion === "fokus-spaeter") {
      zustand.haelt = [];
      zustand.zurueck = zustand.zurueck.filter((x) => x !== id).concat(id);
      zeichne();
    }
  }

  /* ---------- Start ---------- */
  function start() {
    const p = new URLSearchParams(location.search);
    const gewuenscht = p.get("variante");
    zustand.variante = VARIANTEN.includes(gewuenscht) ? gewuenscht : S.ladeEinstellung("variante", "ring");
    if (!VARIANTEN.includes(zustand.variante)) zustand.variante = "ring";
    S.speichereEinstellung("variante", zustand.variante);
    L.setzeSimulation(p.get("zeit"));
    if (p.get("rand") === "iphone") wurzel.classList.add("rahmen-iphone");

    if (p.has("zuruecksetzen")) {
      S.loescheDaten();
      p.delete("zuruecksetzen");
      try { history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p.toString() : "") + location.hash); } catch (fehler) { /* bei Doppelklick-Start nicht erlaubt, dann bleibt die Adresse */ }
    }
    zustand.daten = S.ladeDaten();
    if (!zustand.daten || !Array.isArray(zustand.daten.routinen)) {
      zustand.daten = C.beispieldaten(L.heute());
      speichern();
    }

    document.getElementById("app").addEventListener("click", beiTipp);
    document.getElementById("leiste").addEventListener("click", beiTipp);
    window.addEventListener("hashchange", () => { B.eingabeZu(); zeichne(); window.scrollTo(0, 0); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) zeichne(); });

    B.start();
    zeichne();
  }

  C.app = { todo, todoAnlegen, todoAendern, todoLoeschen, zeichne, zustand };
  C.varianten = C.varianten || {};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
