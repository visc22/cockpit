/* Zustand, Aktionen und Start der App. Die Seiten selbst liegen in start.js, routinen.js, todos.js und ziele.js. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile, S = C.speicher, B = C.bedienung;
  const wurzel = document.documentElement;

  /* Seiten, die es noch nicht gibt, zeigen nur einen Hinweis. Routinen, To-dos und Ziele sind fertig. */
  const SEITEN = {
    routinen: { name: "Routinen" },
    todos: { name: "To-dos" },
    ziele: { name: "Ziele" },
    sport: { name: "Sport", titel: "Kommt später", text: "Einheiten, Gewicht, Taille und Schlaf als Verlauf." },
    vermoegen: { name: "Vermögen", titel: "Kommt später", text: "Gesamtwert, Aufteilung und Verlauf. Erst wenn die App eine richtige Anmeldung hat." },
    wissen: { name: "Wissen", titel: "Kommt später", text: "Notizen, Bücher und gespeichertes Wissen." },
    alltag: { name: "Alltag", titel: "Kommt später", text: "Verträge, Versicherungen, Steuern, Auto und Dokumente." }
  };

  const zustand = {
    daten: null,
    beispiel: false,    /* Vorschau mit erfundenen Daten, getrennt von den echten */
    frisch: null,       /* gerade abgehakt, für die kleine Bewegung am Haken */
    offen: {},          /* aufgeklappte Bereiche */
    routinenTag: null   /* Routinen-Seite: Tag zum Nachtragen, sonst gilt heute */
  };

  const stempel = () => new Date().toISOString();
  const hat = (o, feld) => Object.prototype.hasOwnProperty.call(o, feld);

  function speichern() {
    zustand.daten.geaendert = stempel();
    S.speichereDaten(zustand.daten);
  }

  /* ---------- Zeichnen ---------- */
  function seiteAusAdresse() {
    const id = (location.hash || "").replace(/^#\/?/, "");
    return hat(SEITEN, id) ? id : null;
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

  function seitenKontext(ctx) {
    ctx.frisch = zustand.frisch;
    ctx.offen = zustand.offen;
    ctx.datum = L.datumLang(ctx.heute);
    return ctx;
  }

  function zeichne() {
    const seite = seiteAusAdresse();
    if (seite !== "routinen") zustand.routinenTag = null;
    let bild;
    if (!seite) bild = C.start.zeichne(startKontext());
    else if (seite === "routinen") bild = C.routinen.zeichne(routinenKontext());
    else if (seite === "todos") bild = C.todos.zeichne(seitenKontext(L.todoSeite(zustand.daten, L.heute())));
    else if (seite === "ziele") bild = C.ziele.zeichne(seitenKontext(L.zieleSeite(zustand.daten, L.heute())));
    else bild = { haupt: hinweisSeite(seite), leiste: "" };
    wurzel.setAttribute("data-seite", seite || "");
    B.setzeEingabe(seite === "ziele" ? "ziel" : "todo");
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
    const war = !!t.erledigtAm, vorher = t.erledigtAm;
    t.erledigtAm = war ? null : L.heute();
    t.geaendert = stempel();
    zustand.frisch = war ? null : id;
    speichern();
    zeichne();
    if (!war) B.melde(t.text + " erledigt", () => { t.erledigtAm = null; t.geaendert = stempel(); speichern(); zeichne(); });
    /* Ein älteres erledigtes To-do wandert beim Öffnen zurück in seine Liste, deshalb auch hier "Rückgängig" */
    else if (vorher !== L.heute()) B.melde(t.text + " wieder offen", () => { t.erledigtAm = vorher; t.geaendert = stempel(); speichern(); zeichne(); });
    else B.meldungWeg();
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
    const neuText = hat(aenderung, "text") ? aenderung.text : t.text;
    const neuFaellig = hat(aenderung, "faellig") ? aenderung.faellig : t.faellig;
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

  /* ---------- Ziele ---------- */
  const ziel = (id) => zustand.daten.ziele.find((z) => z.id === id && !z.geloescht) || null;
  const zahl = (wert, ersatz) => (wert === null || wert === undefined || !isFinite(Number(wert)) ? ersatz : Number(wert));

  function neuesZiel(vorgabe, tag) {
    const zeit = stempel();
    const start = zahl(vorgabe.start, 0);
    const ist = zahl(vorgabe.ist, start);
    return {
      id: L.neueId(), name: String(vorgabe.name || "").trim(), einheit: String(vorgabe.einheit || "").trim(),
      start, ist, soll: zahl(vorgabe.soll, 100), termin: vorgabe.termin || null, schritt: String(vorgabe.schritt || "").trim(),
      startseite: vorgabe.startseite !== false, verlauf: [{ tag: vorgabe.standVom || tag, wert: ist }],
      angelegt: zeit, geaendert: zeit
    };
  }

  function zielAnlegen(vorgabe) {
    if (!vorgabe || !String(vorgabe.name || "").trim()) return;
    /* Auf die Startseite kommen die ersten drei, weitere stehen nur auf der Ziele-Seite */
    const aufStart = zustand.daten.ziele.filter((z) => !z.geloescht && z.startseite !== false).length < 3;
    const z = neuesZiel(Object.assign({}, vorgabe, { startseite: aufStart }), L.heute());
    zustand.daten.ziele.push(z);
    zustand.frisch = z.id;
    speichern();
    zeichne();
    B.melde("Ziel angelegt", () => { z.geloescht = true; z.geaendert = stempel(); speichern(); zeichne(); });
  }

  function zielAendern(id, aenderung) {
    const z = ziel(id);
    if (!z) return;
    const vorher = JSON.parse(JSON.stringify(z));
    let anders = false;
    for (const feld of ["name", "einheit", "start", "ist", "soll", "termin", "schritt", "startseite"]) {
      if (!hat(aenderung, feld) || aenderung[feld] === z[feld]) continue;
      z[feld] = aenderung[feld];
      anders = true;
    }
    if (!anders) return;
    if (z.ist !== vorher.ist) {
      /* Jeder neue Stand kommt in den Verlauf, pro Tag höchstens ein Eintrag */
      const tag = L.heute();
      if (!Array.isArray(z.verlauf)) z.verlauf = [];
      const letzter = z.verlauf[z.verlauf.length - 1];
      if (letzter && letzter.tag === tag) letzter.wert = z.ist;
      else z.verlauf.push({ tag, wert: z.ist });
      zustand.frisch = z.id;
    }
    z.geaendert = stempel();
    speichern();
    zeichne();
    const wort = z.ist !== vorher.ist ? (L.zielStand(z).erreicht ? "Ziel erreicht" : "Stand eingetragen") : "Geändert";
    B.melde(wort, () => {
      for (const feld of Object.keys(z)) if (!hat(vorher, feld)) delete z[feld];
      Object.assign(z, vorher);
      z.geaendert = stempel();
      speichern();
      zeichne();
    });
  }

  function zielLoeschen(id) {
    const z = ziel(id);
    if (!z) return;
    z.geloescht = true;
    z.geaendert = stempel();
    speichern();
    zeichne();
    B.melde("Ziel gelöscht", () => { delete z.geloescht; z.geaendert = stempel(); speichern(); zeichne(); });
  }

  function leitsatzAendern(text) {
    const vorher = zustand.daten.leitsatz || "";
    const neu = String(text || "").trim();
    if (neu === vorher) return;
    zustand.daten.leitsatz = neu;
    speichern();
    zeichne();
    B.melde("Gespeichert", () => { zustand.daten.leitsatz = vorher; speichern(); zeichne(); });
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
    else if (aktion === "ziel") B.zielBlattAuf(id);
    else if (aktion === "leitsatz") B.leitsatzBlattAuf();
    else if (aktion === "eingabe") B.eingabeAuf();
    else if (aktion === "aufklappen") { zustand.offen[id] = !zustand.offen[id]; zeichne(); }
  }

  /* ---------- Laden ---------- */
  /* Sorgt dafür, dass alle Listen da sind, auch wenn noch nie etwas gespeichert wurde */
  function vorbereiten(d) {
    for (const feld of ["routinen", "erledigt", "todos", "ziele"]) if (!Array.isArray(d[feld])) d[feld] = [];
    if (typeof d.leitsatz !== "string") d.leitsatz = "";
    for (const z of d.ziele) {
      if (!Array.isArray(z.verlauf)) z.verlauf = [];
      z.start = zahl(z.start, 0);
    }
    return d;
  }

  function ladeBeispiel(neu) {
    if (neu) S.loescheDaten();
    let d = S.ladeDaten();
    if (!d || !d.beispiel || d.beispielStand !== C.beispieldaten.stand) {
      d = C.beispieldaten(L.heute());
      zustand.daten = vorbereiten(d);
      speichern();
    } else zustand.daten = vorbereiten(d);
  }

  function ladeEcht() {
    let d = S.ladeDaten(), anders = false;
    /* Beispieldaten aus der ersten Vorschau gehören nicht zu den echten Daten */
    if (!d || d.beispiel) { d = { version: 2 }; anders = true; }
    vorbereiten(d);
    /* Die Routinen kommen aus Notion. Was dort aktiv ist, gilt. Der Verlauf bleibt, auch wenn eine Routine pausiert. */
    const r = S.ladeRoutinen();
    if (r && JSON.stringify(r.routinen) !== JSON.stringify(d.routinen)) { d.routinen = r.routinen; anders = true; }
    if (r && d.routinenStand !== r.stand) { d.routinenStand = r.stand; anders = true; }
    /* Die Startwerte der Ziele werden nur einmal übernommen */
    if (!d.zieleStart) {
      const start = S.ladeZieleStart();
      if (start) {
        for (const vorgabe of start) d.ziele.push(neuesZiel(vorgabe, L.heute()));
        d.zieleStart = true;
        anders = true;
      }
    }
    zustand.daten = d;
    if (anders) speichern();
  }

  /* ---------- Start ---------- */
  function start() {
    const p = new URLSearchParams(location.search);
    L.setzeSimulation(p.get("zeit"));
    if (p.get("rand") === "iphone") wurzel.classList.add("rahmen-iphone");
    S.loescheEinstellung("variante"); /* Rest aus der Auswahl der drei Varianten, wird nicht mehr gebraucht */

    zustand.beispiel = p.get("beispiel") === "1";
    S.setzeBeispiel(zustand.beispiel);
    if (zustand.beispiel) ladeBeispiel(p.has("zuruecksetzen"));
    else ladeEcht();
    if (p.has("zuruecksetzen")) {
      p.delete("zuruecksetzen");
      try { history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p.toString() : "") + location.hash); } catch (fehler) { /* bei Doppelklick-Start nicht erlaubt, dann bleibt die Adresse */ }
    }

    document.getElementById("app").addEventListener("click", beiTipp);
    document.getElementById("leiste").addEventListener("click", beiTipp);
    window.addEventListener("hashchange", () => { B.eingabeZu(); zeichne(); window.scrollTo(0, 0); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) zeichne(); });

    B.start();
    zeichne();
  }

  C.app = {
    todo, todoAnlegen, todoAendern, todoLoeschen,
    ziel, zielAnlegen, zielAendern, zielLoeschen,
    leitsatz: () => zustand.daten.leitsatz || "", leitsatzAendern,
    zeichne, zustand
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
