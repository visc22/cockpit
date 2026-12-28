/* Zustand, Aktionen und Start der App. Die Seiten selbst liegen in start.js, routinen.js, todos.js, ziele.js, vision.js, wissen.js, sport.js und einstellungen.js. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile, S = C.speicher, B = C.bedienung, A = C.abgleich, BI = C.bilder, V = C.vision;
  const wurzel = document.documentElement;

  /* Seiten, die es noch nicht gibt, zeigen nur einen Hinweis. Offen sind noch Vermögen und Alltag. */
  const SEITEN = {
    routinen: { name: "Routinen" },
    todos: { name: "To-dos" },
    ziele: { name: "Ziele" },
    vision: { name: "Vision Board" },
    wissen: { name: "Wissen" },
    sport: { name: "Sport" },
    einstellungen: { name: "Einstellungen" },
    vermoegen: { name: "Vermögen", titel: "Kommt später", text: "Gesamtwert, Aufteilung und Verlauf. Erst wenn die App eine richtige Anmeldung hat." },
    alltag: { name: "Alltag", titel: "Kommt später", text: "Verträge, Versicherungen, Steuern, Auto und Dokumente." }
  };

  const zustand = {
    daten: null,
    beispiel: false,    /* Vorschau mit erfundenen Daten, getrennt von den echten */
    frisch: null,       /* gerade abgehakt, für die kleine Bewegung am Haken */
    offen: {},          /* aufgeklappte Bereiche */
    wissenArt: null,    /* Wissen-Seite: nur Bücher, Artikel, Videos oder Podcasts */
    wissenHier: new Map(), /* gerade Fertiges bleibt an seinem Platz, bis die Seite gewechselt wird */
    bilderWarten: 0,    /* so viele ausgewählte Bilder werden gerade verkleinert */
    version: "",        /* Stand der App, nur online bekannt */
    routinenTag: null   /* Routinen und Sport: Tag zum Nachtragen, sonst gilt heute */
  };

  const stempel = () => new Date().toISOString();
  const hat = (o, feld) => Object.prototype.hasOwnProperty.call(o, feld);

  /* Neuer Zeitstempel für einen Eintrag. Er ist immer jünger als der alte, auch wenn die Uhr eines anderen Geräts vorgeht. */
  function beruehre(eintrag, feld) {
    const f = feld || "geaendert";
    eintrag[f] = new Date(Math.max(Date.now(), (Date.parse(eintrag[f]) || 0) + 1)).toISOString();
  }

  function speichern() {
    zustand.daten.geaendert = stempel();
    S.speichereDaten(zustand.daten);
    if (!zustand.beispiel) A.geaendert();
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
    ctx.gruss = L.gruss(zustand.daten.name || "");
    ctx.datum = L.datumLang(ctx.heute);
    ctx.abgleich = abgleichStand();
    ctx.vision = L.visionSeite(zustand.daten, ctx.heute);
    ctx.wissen = seitenKontext(L.wissenSeite(zustand.daten, ctx.heute, null, zustand.wissenHier));
    ctx.sport = L.sportSeite(zustand.daten, ctx.heute, ctx.heute);
    return ctx;
  }

  /* Wie es um den Abgleich steht. Im Beispiel gibt es keinen. */
  function abgleichStand() {
    return Object.assign(A.stand(), { beispiel: zustand.beispiel, online: location.protocol === "https:" });
  }

  /* Der Tag, für den auf den Seiten Routinen und Sport abgehakt wird: heute oder einer der sechs Tage davor */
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

  function sportKontext() {
    const ctx = seitenKontext(L.sportSeite(zustand.daten, routinenTag(), L.heute()));
    ctx.datum = L.datumLang(ctx.tag);
    return ctx;
  }

  function zieleKontext() {
    const ctx = seitenKontext(L.zieleSeite(zustand.daten, L.heute()));
    const bilder = L.visionSeite(zustand.daten, ctx.heute).bilder;
    ctx.bildZu = (zielId) => bilder.find((x) => x.e.zielId === zielId) || null;
    return ctx;
  }

  function visionKontext() {
    const ctx = seitenKontext(L.visionSeite(zustand.daten, L.heute()));
    ctx.warten = zustand.bilderWarten;
    ctx.abgleich = abgleichStand();
    ctx.offen = ctx.abgleich.verbunden && !zustand.beispiel ? BI.offen(ctx.abgleich.besitzer, zustand.daten.vision) : 0;
    return ctx;
  }

  const MIT_TAGWAHL = ["routinen", "sport"];
  function zeichne() {
    const seite = seiteAusAdresse();
    if (!MIT_TAGWAHL.includes(seite)) zustand.routinenTag = null;
    let bild;
    if (!seite) bild = C.start.zeichne(startKontext());
    else if (seite === "routinen") bild = C.routinen.zeichne(routinenKontext());
    else if (seite === "todos") bild = C.todos.zeichne(seitenKontext(L.todoSeite(zustand.daten, L.heute())));
    else if (seite === "ziele") bild = C.ziele.zeichne(zieleKontext());
    else if (seite === "vision") bild = V.zeichne(visionKontext());
    else if (seite === "wissen") bild = C.wissen.zeichne(seitenKontext(L.wissenSeite(zustand.daten, L.heute(), zustand.wissenArt, zustand.wissenHier)));
    else if (seite === "sport") bild = C.sport.zeichne(sportKontext());
    else if (seite === "einstellungen") {
      bild = C.einstellungen.zeichne({ abgleich: abgleichStand(), name: zustand.daten.name || "", vorschlag: A.besitzerAusAdresse(), version: zustand.version });
    } else bild = { haupt: hinweisSeite(seite), leiste: "" };
    wurzel.setAttribute("data-seite", seite || "");
    B.setzeEingabe(seite === "ziele" ? "ziel" : seite === "wissen" ? "wissen" : "todo");
    T.abgleichen(document.getElementById("app"), bild.haupt);
    T.abgleichen(document.getElementById("leiste"), bild.leiste || "");
    if (V.offen()) V.schauZeichnen(visionKontext());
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
    beruehre(e, "zeit");
  }
  const istErledigt = (id, tag) => zustand.daten.erledigt.some((x) => x.routineId === id && x.tag === tag && !x.geloescht);

  /* Auf den Seiten Routinen und Sport gilt der gewählte Tag, überall sonst heute */
  const aktiverTag = () => (MIT_TAGWAHL.includes(seiteAusAdresse()) ? routinenTag() : L.heute());

  function routineUmschalten(id) {
    /* Freie Einheiten wie Fußball gibt es nur auf der Sport-Seite, gespeichert werden sie wie eine Routine */
    const r = zustand.daten.routinen.find((x) => x.id === id) || L.freieEinheit(id);
    if (!r) return;
    const heute = L.heute(), tag = aktiverTag();
    const war = istErledigt(id, tag);
    setzeRoutine(id, tag, !war);
    zustand.frisch = war ? null : id;
    speichern();
    zeichne();
    if (war) { B.meldungWeg(); return; }
    const text = tag === heute ? r.name + (seiteAusAdresse() === "sport" ? " eingetragen" : " erledigt") : r.name + " für " + L.wann(tag, heute) + " eingetragen";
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
    beruehre(t);
    zustand.frisch = war ? null : id;
    speichern();
    zeichne();
    if (!war) B.melde(t.text + " erledigt", () => { t.erledigtAm = null; beruehre(t); speichern(); zeichne(); });
    /* Ein älteres erledigtes To-do wandert beim Öffnen zurück in seine Liste, deshalb auch hier "Rückgängig" */
    else if (vorher !== L.heute()) B.melde(t.text + " wieder offen", () => { t.erledigtAm = vorher; beruehre(t); speichern(); zeichne(); });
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
    B.melde(wann, () => { t.geloescht = true; beruehre(t); speichern(); zeichne(); });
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
    beruehre(t);
    speichern();
    zeichne();
    const wort = neuFaellig !== vorher.faellig
      ? (neuFaellig ? "Auf " + L.wann(neuFaellig, L.heute()) + " verschoben" : "Auf später verschoben")
      : "Geändert";
    B.melde(wort, () => { t.text = vorher.text; t.faellig = vorher.faellig; beruehre(t); speichern(); zeichne(); });
  }

  function todoLoeschen(id) {
    const t = todo(id);
    if (!t) return;
    t.geloescht = true;
    beruehre(t);
    speichern();
    zeichne();
    B.melde("Gelöscht", () => { delete t.geloescht; beruehre(t); speichern(); zeichne(); });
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
      startseite: vorgabe.startseite !== false, verlauf: [{ tag: vorgabe.standVom || tag, wert: ist, zeit }],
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
    B.melde("Ziel angelegt", () => { z.geloescht = true; beruehre(z); speichern(); zeichne(); });
  }

  /* Jeder neue Stand kommt in den Verlauf, pro Tag höchstens ein Eintrag. Mit wert null wird er zurückgenommen. */
  function standEintragen(z, tag, wert) {
    let p = z.verlauf.find((x) => x.tag === tag);
    if (!p) {
      if (wert === null) return;
      p = { tag, wert };
      z.verlauf.push(p);
    }
    if (wert === null) p.geloescht = true;
    else { p.wert = wert; delete p.geloescht; }
    beruehre(p, "zeit");
  }

  const ZIEL_FELDER = ["name", "einheit", "start", "ist", "soll", "termin", "schritt", "startseite"];

  function zielAendern(id, aenderung) {
    const z = ziel(id);
    if (!z) return;
    const vorher = JSON.parse(JSON.stringify(z));
    let anders = false;
    for (const feld of ZIEL_FELDER) {
      if (!hat(aenderung, feld) || aenderung[feld] === z[feld]) continue;
      z[feld] = aenderung[feld];
      anders = true;
    }
    if (!anders) return;
    const tag = L.heute(), neuerStand = z.ist !== vorher.ist;
    if (neuerStand) {
      standEintragen(z, tag, z.ist);
      zustand.frisch = z.id;
    }
    beruehre(z);
    speichern();
    zeichne();
    const wort = neuerStand ? (L.zielStand(z).erreicht ? "Ziel erreicht" : "Stand eingetragen") : "Geändert";
    B.melde(wort, () => {
      for (const feld of ZIEL_FELDER) z[feld] = vorher[feld];
      if (neuerStand) {
        const davor = vorher.verlauf.find((x) => x.tag === tag && !x.geloescht);
        standEintragen(z, tag, davor ? davor.wert : null);
      }
      beruehre(z);
      speichern();
      zeichne();
    });
  }

  function zielLoeschen(id) {
    const z = ziel(id);
    if (!z) return;
    z.geloescht = true;
    beruehre(z);
    speichern();
    zeichne();
    B.melde("Ziel gelöscht", () => { delete z.geloescht; beruehre(z); speichern(); zeichne(); });
  }

  function leitsatzAendern(text) {
    const vorher = zustand.daten.leitsatz || "";
    const neu = String(text || "").trim();
    if (neu === vorher) return;
    const setze = (wert) => { zustand.daten.leitsatz = wert; beruehre(zustand.daten, "leitsatzZeit"); speichern(); zeichne(); };
    setze(neu);
    B.melde("Gespeichert", () => setze(vorher));
  }

  /* ---------- Vision Board ---------- */
  const visionBild = (id) => zustand.daten.vision.find((e) => e.id === id && !e.geloescht) || null;

  /* Ausgewählte Bilder nacheinander verkleinern und eintragen. Danach fragt bei einem einzelnen das Blatt nach dem Satz. */
  async function bilderAufnehmen(dateien) {
    const liste = dateien.filter((d) => /^image\//.test(d.type) || (!d.type && /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i.test(d.name)));
    if (!liste.length) { if (dateien.length) B.melde("Das ist kein Bild"); return; }
    zustand.bilderWarten += liste.length;
    zeichne();
    window.scrollTo({ top: 0, behavior: "smooth" });
    const neue = [];
    /* Von hinten, damit das zuerst ausgewählte am Ende vorn steht */
    for (const datei of liste.reverse()) {
      try {
        const id = L.neueId(), angaben = await BI.nimmAuf(id, datei), zeit = stempel();
        const e = Object.assign({ id, satz: "", zielId: null }, angaben, { tag: L.heute(), angelegt: zeit, geaendert: zeit });
        zustand.daten.vision.push(e);
        neue.push(e);
        speichern();
      } catch (fehler) {
        if (window.console) console.error(fehler);
      }
      zustand.bilderWarten -= 1;
      zeichne();
    }
    const fehlt = liste.length - neue.length;
    if (fehlt) { B.melde(fehlt === 1 ? "Ein Bild ließ sich nicht öffnen" : fehlt + " Bilder ließen sich nicht öffnen"); return; }
    if (neue.length === 1 && seiteAusAdresse() === "vision" && !B.blattOffen()) { B.visionBlattAuf(neue[0].id, true); return; }
    B.melde(neue.length === 1 ? "Bild hinzugefügt" : neue.length + " Bilder hinzugefügt", () => {
      neue.forEach((e) => { e.geloescht = true; beruehre(e); });
      speichern();
      zeichne();
    });
  }

  function visionAendern(id, aenderung) {
    const e = visionBild(id);
    if (!e) return;
    const vorher = { satz: e.satz || "", zielId: e.zielId || null };
    const neu = Object.assign({}, vorher, aenderung);
    if (neu.satz === vorher.satz && neu.zielId === vorher.zielId) return;
    const setze = (wert) => { e.satz = wert.satz; e.zielId = wert.zielId; beruehre(e); speichern(); zeichne(); };
    setze(neu);
    B.melde("Gespeichert", () => setze(vorher));
  }

  function visionLoeschen(id) {
    const e = visionBild(id);
    if (!e) return;
    e.geloescht = true;
    beruehre(e);
    speichern();
    zeichne();
    B.melde("Bild gelöscht", () => { delete e.geloescht; beruehre(e); speichern(); zeichne(); });
  }

  /* ---------- Wissen ---------- */
  const wissen = (id) => zustand.daten.bibliothek.find((e) => e.id === id && !e.geloescht) || null;
  function wissenInfo(id) {
    const e = wissen(id);
    return e ? Object.assign(L.wissenEintrag(e, zustand.daten, L.heute()), { kategorien: L.wissenKategorien(zustand.daten) }) : null;
  }
  const WISSEN_FELDER = ["titel", "titelOffen", "art", "von", "kategorie", "link", "stand", "sterne", "satz", "fertigAm"];

  /* Setzt die Felder und liefert, wie es vorher war. undefined heißt: Das Feld gab es nicht. */
  function wissenSetzen(e, felder) {
    const vorher = {};
    for (const feld of WISSEN_FELDER) {
      if (!hat(felder, feld) || felder[feld] === e[feld]) continue;
      vorher[feld] = e[feld];
      if (felder[feld] === undefined) delete e[feld]; else e[feld] = felder[feld];
    }
    if (Object.keys(vorher).length) { beruehre(e); speichern(); }
    return vorher;
  }

  function wissenAnlegen(w) {
    if (!w || !w.titel) return;
    const gleich = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
    const da = zustand.daten.bibliothek.find((e) => !e.geloescht && (w.link ? gleich(e.link, w.link) : gleich(e.titel, w.titel) && e.art === w.art));
    if (da) { B.melde("Steht schon in deiner Bibliothek"); return; }
    const zeit = stempel(), fertig = w.stand === "fertig";
    const e = {
      id: L.neueId(), titel: w.titel, art: w.art, von: w.von || "", kategorie: "", link: w.link || "", stand: w.stand || "will",
      sterne: w.sterne || 0, satz: "", fertigAm: fertig ? L.heute() : null, angelegt: zeit, geaendert: zeit
    };
    /* Nur ein Link: Den richtigen Titel trägt der Abgleich im Daten-Repository nach, die App ruft keine fremden Seiten auf */
    if (w.nurLink) e.titelOffen = true;
    zustand.daten.bibliothek.push(e);
    if (zustand.wissenArt && zustand.wissenArt !== e.art) zustand.wissenArt = null;
    speichern();
    zeichne();
    B.melde(e.art + " gespeichert", () => { e.geloescht = true; beruehre(e); speichern(); zeichne(); });
  }

  /* Ein Tipp auf den Kreis. Der Eintrag bleibt stehen und fragt nach den Sternen. */
  function wissenFertig(id) {
    const e = wissen(id);
    if (!e) return;
    if (e.stand === "fertig") {
      wissenSetzen(e, { stand: zustand.wissenHier.get(id) || "will", fertigAm: null });
      zustand.wissenHier.delete(id);
      zeichne();
      B.meldungWeg();
      return;
    }
    zustand.wissenHier.set(id, e.stand === "laeuft" ? "laeuft" : "will");
    const vorher = wissenSetzen(e, { stand: "fertig", fertigAm: L.heute() });
    zustand.frisch = id;
    zeichne();
    B.melde(e.titel + " fertig", () => { wissenSetzen(e, vorher); zustand.wissenHier.delete(id); zeichne(); });
  }

  function wissenSterne(id, wert) {
    const e = wissen(id);
    if (!e) return;
    const vorher = wissenSetzen(e, { sterne: e.sterne === wert ? 0 : wert });
    /* Im Regal soll die Zeile beim Bewerten nicht zusammenfallen, deshalb gibt es auch hier "Rückgängig" */
    zeichne();
    B.melde(e.sterne ? C.wissen.sterneWort(e.sterne) : "Bewertung entfernt", () => { wissenSetzen(e, vorher); zeichne(); });
  }

  function wissenAendern(id, aenderung) {
    const e = wissen(id);
    if (!e) return;
    const neu = Object.assign({}, aenderung), war = e.stand;
    if (hat(neu, "stand")) {
      if (neu.stand === "fertig" && war !== "fertig") { neu.fertigAm = L.heute(); zustand.wissenHier.set(id, war === "laeuft" ? "laeuft" : "will"); }
      if (neu.stand !== "fertig") { neu.fertigAm = null; zustand.wissenHier.delete(id); }
    }
    if (hat(neu, "titel")) neu.titelOffen = undefined;
    const vorher = wissenSetzen(e, neu);
    if (!Object.keys(vorher).length) return;
    zeichne();
    const wort = hat(vorher, "stand") ? { will: "Steht wieder auf der Liste", laeuft: "Läuft gerade", fertig: "Fertig" }[e.stand] : "Gespeichert";
    B.melde(wort, () => { wissenSetzen(e, vorher); zustand.wissenHier.delete(id); zeichne(); });
  }

  function wissenLoeschen(id) {
    const e = wissen(id);
    if (!e) return;
    e.geloescht = true;
    beruehre(e);
    speichern();
    zeichne();
    B.melde("Gelöscht", () => { delete e.geloescht; beruehre(e); speichern(); zeichne(); });
  }

  /* ---------- Einstellungen ---------- */
  function nameAendern(text) {
    const vorher = zustand.daten.name || "";
    const neu = String(text || "").trim();
    if (neu === vorher) return;
    const setze = (wert) => { zustand.daten.name = wert; beruehre(zustand.daten, "nameZeit"); speichern(); zeichne(); };
    setze(neu);
    B.melde("Name gespeichert", () => setze(vorher));
  }

  function trennen() {
    const zurueck = A.trennen();
    zeichne();
    B.melde("Gerät getrennt", zurueck);
  }

  function jetztAbgleichen() {
    A.vonHand().then(() => { if (A.stand().art === "gut") B.melde("Alles abgeglichen"); });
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
    else if (aktion === "vision") V.schauAuf(id, visionKontext());
    else if (aktion === "bild-neu") V.waehlen();
    else if (aktion === "wissen") B.wissenBlattAuf(id);
    else if (aktion === "wissen-fertig") wissenFertig(id);
    else if (aktion === "sterne") wissenSterne(id, Number(a.getAttribute("data-wert")));
    else if (aktion === "wissen-filter") { zustand.wissenArt = id || null; zeichne(); }
    else if (aktion === "eingabe") B.eingabeAuf();
    else if (aktion === "abgleichen") jetztAbgleichen();
    else if (aktion === "trennen") trennen();
    else if (aktion === "sichern") C.einstellungen.sichern();
    else if (aktion === "aufklappen") { zustand.offen[id] = !zustand.offen[id]; zeichne(); }
  }

  /* ---------- Laden ---------- */
  /* Sorgt dafür, dass alle Listen da sind, auch wenn noch nie etwas gespeichert wurde */
  function vorbereiten(d) {
    for (const feld of ["routinen", "erledigt", "todos", "ziele", "vision", "bibliothek"]) if (!Array.isArray(d[feld])) d[feld] = [];
    if (typeof d.leitsatz !== "string") d.leitsatz = "";
    if (typeof d.name !== "string") d.name = "";
    for (const z of d.ziele) {
      if (!Array.isArray(z.verlauf)) z.verlauf = [];
      z.start = zahl(z.start, 0);
    }
    return d;
  }

  function ladeBeispiel(neu) {
    if (neu) { S.loescheDaten(); S.loescheBilder().catch(() => {}); }
    C.beispieldaten.bilder().forEach(([id, url]) => BI.vorgeben(id, url));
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
    /* Die Routinen kommen aus Notion. Was dort aktiv ist, gilt. Der Verlauf bleibt, auch wenn eine Routine pausiert.
       Ist das Gerät verbunden, kommen sie beim Abgleich mit. */
    const r = A.stand().verbunden ? null : S.ladeRoutinen();
    if (r && JSON.stringify(r.routinen) !== JSON.stringify(d.routinen)) { d.routinen = r.routinen; anders = true; }
    if (r && d.routinenStand !== r.stand) { d.routinenStand = r.stand; anders = true; }
    if (!d.name && window.COCKPIT_LOKAL && window.COCKPIT_LOKAL.name) {
      d.name = window.COCKPIT_LOKAL.name;
      beruehre(d, "nameZeit");
      anders = true;
    }
    /* Die Startwerte der Ziele werden nur einmal übernommen. Die Kennung ist überall dieselbe,
       damit aus zwei Browsern beim Abgleich nicht doppelte Ziele werden. */
    const start = S.ladeZieleStart();
    if (start) {
      start.forEach((vorgabe, i) => {
        const id = "start-" + (i + 1);
        if (d.ziele.some((z) => z.id === id)) return;
        if (!d.zieleStart) d.ziele.push(Object.assign(neuesZiel(vorgabe, L.heute()), { id }));
        else {
          const z = d.ziele.find((x) => x.name === vorgabe.name && !/^start-/.test(x.id));
          if (!z) return;
          z.id = id;
        }
        anders = true;
      });
      if (!d.zieleStart) { d.zieleStart = true; anders = true; }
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
    window.addEventListener("hashchange", () => { B.eingabeZu(); zustand.wissenHier.clear(); zustand.routinenTag = null; zeichne(); window.scrollTo(0, 0); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) zeichne(); });

    B.start();
    C.einstellungen.start();
    V.start();
    zeichne();
    BI.lade(zustand.daten.vision).then(zeichne);
    if (!zustand.beispiel) {
      A.start({
        daten: () => zustand.daten,
        uebernommen: () => { vorbereiten(zustand.daten); S.speichereDaten(zustand.daten); zeichne(); },
        stand: zeichne,
        fertig: (zugang, gilt) => BI.abgleiche(zugang, () => zustand.daten.vision, gilt, zeichne)
      });
    }
    C.offline.start((version) => { zustand.version = version; if (seiteAusAdresse() === "einstellungen") zeichne(); });
  }

  C.app = {
    todo, todoAnlegen, todoAendern, todoLoeschen,
    ziel, zielAnlegen, zielAendern, zielLoeschen,
    zieleListe: () => L.zieleSeite(zustand.daten, L.heute()).ziele.map((x) => x.z),
    visionBild, bilderAufnehmen, visionAendern, visionLoeschen,
    wissenInfo, wissenAnlegen, wissenAendern, wissenLoeschen,
    leitsatz: () => zustand.daten.leitsatz || "", leitsatzAendern, nameAendern,
    zeichne, zustand
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
