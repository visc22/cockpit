/* Zustand, Aktionen und Start der App. Die Seiten selbst liegen in start.js und routinen.js. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile, S = C.speicher, B = C.bedienung;
  const wurzel = document.documentElement;

  /* Seiten, die es noch nicht gibt, zeigen nur einen Hinweis. Die Routinen-Seite ist fertig. */
  const SEITEN = {
    routinen: { name: "Routinen" },
    todos: { name: "To-dos", titel: "Kommt als Nächstes", text: "Alle To-dos für heute, diese Woche und später. Auf der Startseite kannst du sie schon anlegen, abhaken und ändern." },
    ziele: { name: "Ziele", titel: "Kommt als Nächstes", text: "Ziel, Ist, Soll, Termin und der nächste Schritt. Oben ein kurzer Text: Wer will ich sein?" },
    sport: { name: "Sport", titel: "Kommt später", text: "Einheiten, Gewicht, Taille und Schlaf als Verlauf." },
    vermoegen: { name: "Vermögen", titel: "Kommt später", text: "Gesamtwert, Aufteilung und Verlauf. Erst wenn die App eine richtige Anmeldung hat." },
    wissen: { name: "Wissen", titel: "Kommt später", text: "Notizen, Bücher und gespeichertes Wissen." },
    alltag: { name: "Alltag", titel: "Kommt später", text: "Verträge, Versicherungen, Steuern, Auto und Dokumente." }
  };

  const zustand = {
    daten: null,
    frisch: null,       /* gerade abgehakt, für die kleine Bewegung am Haken */
    offen: {},          /* aufgeklappte Bereiche */
    routinenTag: null   /* Routinen-Seite: Tag zum Nachtragen, sonst gilt heute */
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

  function hinweisSeite(id) {
    const s = SEITEN[id];
    return '<div class="seite" data-key="seite-' + id + '"><header class="seite-kopf">' +
      '<a class="rund-knopf" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a><h1>" + T.esc(s.name) + "</h1></header>" +
      '<div class="karte seite-leer">' + T.icon(id) + '<p class="seite-leer-titel">' + T.esc(s.titel) + "</p><p>" + T.esc(s.text) + "</p></div></div>";
  }

  function startKontext() {
    const ctx = L.uebersicht(zustand.daten, L.heute());
    ctx.frisch = zustand.frisch;
    ctx.offen = zustand.offen;
    ctx.phase = L.phase();
    ctx.gruss = L.gruss((window.COCKPIT_LOKAL && window.COCKPIT_LOKAL.name) || "");
    ctx.datum = L.datumLang(ctx.heute);
    return ctx;
  }

  /* Der Tag, für den auf der Routinen-Seite abgehakt wird: heute oder einer der sechs Tage davor */
  function routinenTag() {
    const heute = L.heute(), tag = zustand.routinenTag;
    if (!tag || tag >= heute || L.abstand(tag, heute) > 6) { zustand.routinenTag = null; return heute; }
    return tag;
  }

  function routinenKontext() {
    const ctx = L.routinenSeite(zustand.daten, routinenTag(), L.heute());
    ctx.frisch = zustand.frisch;
    ctx.phase = L.phase();
    ctx.datum = L.datumLang(ctx.tag);
    return ctx;
  }

  function zeichne() {
    const seite = seiteAusAdresse();
    if (seite !== "routinen") zustand.routinenTag = null;
    let bild;
    if (!seite) bild = C.start.zeichne(startKontext());
    else if (seite === "routinen") bild = C.routinen.zeichne(routinenKontext());
    else bild = { haupt: hinweisSeite(seite), leiste: "" };
    wurzel.setAttribute("data-seite", seite || "");
    T.abgleichen(document.getElementById("app"), bild.haupt);
    T.abgleichen(document.getElementById("leiste"), bild.leiste || "");
    zustand.frisch = null;
    /* Die Vorschau-Seite zeigt oben an, welche Seite gerade offen ist */
    if (window.parent !== window) {
      try { window.parent.postMessage({ cockpitSeite: seite || "start" }, "*"); } catch (fehler) { /* nur für die Vorschau */ }
    }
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

  /* Auf der Routinen-Seite gilt der gewählte Tag, überall sonst heute */
  const aktiverTag = () => (seiteAusAdresse() === "routinen" ? routinenTag() : L.heute());

  function routineUmschalten(id) {
    const r = zustand.daten.routinen.find((x) => x.id === id);
    if (!r) return;
    const heute = L.heute(), tag = aktiverTag();
    const war = istErledigt(id, tag);
    setzeRoutine(id, tag, !war);
    zustand.frisch = war ? null : id;
    speichern();
    zeichne();
    if (war) { B.meldungWeg(); return; }
    const text = tag === heute ? r.name + " erledigt" : r.name + " für " + L.wann(tag, heute) + " eingetragen";
    B.melde(text, () => { setzeRoutine(id, tag, false); speichern(); zeichne(); });
  }

  function blockAbschliessen(name) {
    const heute = L.heute(), tag = aktiverTag();
    const offen = zustand.daten.routinen
      .filter((r) => r.block === name && r.rhythmus === "täglich" && !istErledigt(r.id, tag))
      .map((r) => r.id);
    if (!offen.length) return;
    offen.forEach((id) => setzeRoutine(id, tag, true));
    speichern();
    zeichne();
    const text = tag === heute ? name + " abgeschlossen" : name + " für " + L.wann(tag, heute) + " abgeschlossen";
    B.melde(text, () => { offen.forEach((id) => setzeRoutine(id, tag, false)); speichern(); zeichne(); });
  }

  function tagWaehlen(tag) {
    zustand.routinenTag = tag === L.heute() ? null : tag;
    zeichne();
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
    zustand.offen.heute = true;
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
    if (aktion === "routine") routineUmschalten(id);
    else if (aktion === "todo") todoUmschalten(id);
    else if (aktion === "block") blockAbschliessen(id);
    else if (aktion === "tag-waehlen") tagWaehlen(id);
    else if (aktion === "todo-aendern") B.blattAuf(id);
    else if (aktion === "eingabe") B.eingabeAuf();
    else if (aktion === "aufklappen") { zustand.offen[id] = !zustand.offen[id]; zeichne(); }
  }

  /* ---------- Start ---------- */
  function start() {
    const p = new URLSearchParams(location.search);
    L.setzeSimulation(p.get("zeit"));
    if (p.get("rand") === "iphone") wurzel.classList.add("rahmen-iphone");
    S.loescheEinstellung("variante"); /* Rest aus der Auswahl der drei Varianten, wird nicht mehr gebraucht */

    if (p.has("zuruecksetzen")) {
      S.loescheDaten();
      p.delete("zuruecksetzen");
      try { history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p.toString() : "") + location.hash); } catch (fehler) { /* bei Doppelklick-Start nicht erlaubt, dann bleibt die Adresse */ }
    }
    zustand.daten = S.ladeDaten();
    const veraltet = zustand.daten && zustand.daten.beispiel && zustand.daten.beispielStand !== C.beispieldaten.stand;
    if (!zustand.daten || !Array.isArray(zustand.daten.routinen) || veraltet) {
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
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
