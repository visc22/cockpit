/* Gleicht die Daten zwischen den Geräten ab. Der gemeinsame Stand liegt im privaten Repository:
   daten.json (Erledigtes, To-dos, Ziele, Vision Board, Bibliothek, wird gelesen und geschrieben), routinen.json und
   wissen.json (beide aus Notion, werden nur gelesen: die Routinen und die langen Texte zu den Büchern) und
   gesundheit.json (Schlaf, Bewegung und Gewicht vom iPhone, wird nur gelesen).
   Die Bilder selbst überträgt bilder.js, sobald daten.json abgeglichen ist.

   Regeln:
   - Zusammengeführt wird pro Eintrag, der jüngere Zeitstempel gilt. Gelöschtes ist nur markiert, deshalb geht nichts verloren.
   - Was auf dem Gerät geändert wird, ist sofort gespeichert. GitHub kommt gesammelt hinterher.
   - Ohne Verbindung läuft alles weiter und wird später nachgeholt.
   - Mit Notion spricht die App nie selbst. Sie stößt nur den Abgleich an, der im Daten-Repository läuft,
     und holt sich das Ergebnis dort ab. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const S = C.speicher, G = C.github;

  /* ---------- Zusammenführen (ohne Netz, mit Tests abgesichert) ---------- */
  const VERSION = 2;
  /* Bleibt auf dem Gerät und kommt nicht in daten.json */
  const NUR_HIER = ["routinen", "routinenStand", "beispiel", "beispielStand", "geaendert", "wissenTexte", "wissenLinks", "gesundheit"];
  /* Woran zwei Einträge als derselbe erkannt werden. Bei Erledigtem zählt Routine und Tag:
     Wer dieselbe Routine auf zwei Geräten abhakt, hat sie trotzdem nur einmal gemacht. */
  const LISTEN = {
    erledigt: (e) => e.routineId + "|" + e.tag,
    todos: (e) => e.id,
    ziele: (e) => e.id,
    vision: (e) => e.id,
    bibliothek: (e) => e.id
  };
  /* Einzelne Texte mit eigenem Zeitstempel */
  const TEXTE = { leitsatz: "leitsatzZeit", name: "nameZeit" };

  const hat = (o, feld) => Object.prototype.hasOwnProperty.call(o, feld);
  const kopie = (x) => JSON.parse(JSON.stringify(x));
  const istListe = (x) => Array.isArray(x);
  const zeitVon = (e) => e.geaendert || e.zeit || "";

  /* Immer gleicher Text für gleichen Inhalt, egal in welcher Reihenfolge die Felder stehen */
  function fest(x) {
    if (istListe(x)) return "[" + x.map(fest).join(",") + "]";
    if (x && typeof x === "object") return "{" + Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + fest(x[k])).join(",") + "}";
    return JSON.stringify(x === undefined ? null : x);
  }
  const gleich = (a, b) => fest(a) === fest(b);

  function juenger(a, b) {
    const za = zeitVon(a), zb = zeitVon(b);
    if (za !== zb) return za > zb ? a : b;
    /* Gleicher Zeitstempel: Hauptsache, beide Geräte entscheiden gleich */
    return fest(a) >= fest(b) ? a : b;
  }

  function mischeListe(hier, dort, schluessel, mische) {
    const aus = new Map();
    for (const e of dort) aus.set(schluessel(e), aus.has(schluessel(e)) ? mische(aus.get(schluessel(e)), e) : e);
    for (const e of hier) aus.set(schluessel(e), aus.has(schluessel(e)) ? mische(aus.get(schluessel(e)), e) : e);
    return Array.from(aus.values());
  }

  /* Beim Ziel gilt das jüngere, der Verlauf wird aber Tag für Tag zusammengelegt */
  function mischeZiel(a, b) {
    const z = Object.assign({}, juenger(a, b));
    z.verlauf = mischeListe(a.verlauf || [], b.verlauf || [], (p) => p.tag, juenger).sort((p, q) => (p.tag < q.tag ? -1 : 1));
    return z;
  }

  /* Alles, was in daten.json gehört */
  function nutzdaten(d) {
    const aus = {};
    for (const feld of Object.keys(d)) if (!NUR_HIER.includes(feld)) aus[feld] = d[feld];
    return aus;
  }

  function zusammenfuehren(hier, dort) {
    const aus = {};
    for (const feld of new Set(Object.keys(dort).concat(Object.keys(hier)))) {
      if (NUR_HIER.includes(feld) || Object.values(TEXTE).includes(feld)) continue;
      if (LISTEN[feld]) {
        aus[feld] = mischeListe(hier[feld] || [], dort[feld] || [], LISTEN[feld], feld === "ziele" ? mischeZiel : juenger);
      } else if (TEXTE[feld]) {
        const zeit = TEXTE[feld], zh = hier[zeit] || "", zd = dort[zeit] || "";
        const quelle = zh !== zd ? (zh > zd ? hier : dort) : (dort[feld] ? dort : hier);
        aus[feld] = quelle[feld] || "";
        if (quelle[zeit]) aus[zeit] = quelle[zeit];
      } else if (feld === "version") aus.version = Math.max(hier.version || 0, dort.version || 0);
      else if (feld === "zieleStart") aus.zieleStart = !!(hier.zieleStart || dort.zieleStart);
      /* Felder, die diese Version der App nicht kennt, bleiben so, wie sie im gemeinsamen Stand stehen */
      else aus[feld] = hat(dort, feld) ? dort[feld] : hier[feld];
    }
    return kopie(aus);
  }

  /* Übernimmt den gemeinsamen Stand in die laufenden Daten. Vorhandene Einträge bleiben dieselben Objekte,
     damit ein offenes "Rückgängig" weiter das Richtige trifft. */
  function einspielen(daten, gemischt) {
    for (const feld of Object.keys(gemischt)) {
      if (!LISTEN[feld]) { daten[feld] = gemischt[feld]; continue; }
      const da = new Map((daten[feld] || []).map((e) => [LISTEN[feld](e), e]));
      daten[feld] = gemischt[feld].map((neu) => {
        const alt = da.get(LISTEN[feld](neu));
        if (!alt) return neu;
        for (const k of Object.keys(alt)) if (!hat(neu, k)) delete alt[k];
        return Object.assign(alt, neu);
      });
    }
    return daten;
  }

  /* ---------- Ablauf ---------- */
  const RUHE = 2500;        /* so lange nach dem letzten Tipp wird gewartet, damit nicht jeder Haken einzeln gespeichert wird */
  const SPAETESTENS = 15000;
  const TAKT = 60000;       /* solange die App offen ist, einmal pro Minute nachsehen */
  const GRENZE_VERLASSEN = 60000; /* mehr nimmt der Browser beim Verlassen der Seite nicht mehr mit */
  const NOTION_PAUSE = 10 * 60000;  /* beim Öffnen höchstens so oft bei Notion nachsehen lassen */
  const NOTION_KURZ = 2 * 60000;    /* nach eigenen Änderungen an To-dos oder der Bibliothek darf es früher sein */
  const NOTION_KNOPF = 20000;       /* "Jetzt abgleichen" */
  const NOTION_FERTIG = [25000, 50000]; /* dann ist das Ergebnis meistens da */

  let app = null;           /* { daten(), uebernommen(), stand(), fertig() }, kommt aus app.js */
  let laeuft = null, nochmal = false, uhr = null, wartetSeit = 0, zuletztVersucht = 0;
  let sha = null;           /* Stand von daten.json, der hier schon eingearbeitet ist */
  let zustand = { art: "aus", fehler: null };
  let notionBekannt = "";   /* To-dos und Bibliothek, wie sie der gemeinsame Stand zuletzt hatte */

  const zugang = () => S.ladeEinstellung("zugang", null);
  const merker = () => S.ladeEinstellung("abgleich", {}) || {};
  const merke = (aenderung) => S.speichereEinstellung("abgleich", Object.assign(merker(), aenderung));
  const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

  function setze(art, fehler) {
    const neu = { art, fehler: fehler || null };
    if (neu.art === zustand.art && neu.fehler === zustand.fehler) return;
    zustand = neu;
    if (app) app.stand();
  }

  /* Was auch in Notion steht */
  const fuerNotion = (d) => fest([d.todos || [], d.bibliothek || []]);

  function kaputt(art) { const f = new Error(art); f.art = art; return f; }

  function auspacken(datei, art) {
    if (!datei) return null;
    let d;
    try { d = JSON.parse(datei.text); } catch (f) { throw kaputt("kaputt"); }
    /* Eine beschädigte Datei wird nie überschrieben */
    if (!d || typeof d !== "object" || istListe(d)) throw kaputt("kaputt");
    if (art === "daten") {
      if ((d.version || 0) > VERSION) throw kaputt("version");
      for (const feld of Object.keys(LISTEN)) if (hat(d, feld) && !istListe(d[feld])) throw kaputt("kaputt");
    } else if (!istListe(d.routinen)) throw kaputt("kaputt");
    return d;
  }

  /* Die langen Texte sind eine Zugabe: Ist die Datei nicht lesbar, bleibt der letzte Stand und alles andere läuft weiter */
  function wissenAuspacken(datei) {
    try { const d = JSON.parse(datei.text); return d && d.texte && typeof d.texte === "object" && !istListe(d.texte) ? { texte: d.texte, links: istListe(d.links) ? d.links : [] } : null; } catch (f) { return null; }
  }

  /* Schlaf, Bewegung und Gewicht vom iPhone: Auch hier bleibt bei einer unlesbaren Datei der letzte Stand */
  function gesundheitAuspacken(datei) {
    const objekt = (x) => !!x && typeof x === "object" && !istListe(x);
    try {
      const d = JSON.parse(datei.text);
      if (!objekt(d) || !objekt(d.naechte)) return null;
      const aus = { stand: d.stand || null, naechte: d.naechte, bewegungBis: d.bewegungBis || null, groesse: Number(d.groesse) || null, fehler: d.fehler || null };
      for (const feld of ["puls", "atem", "schritte", "kalorien", "gewicht", "fett", "unklar"]) aus[feld] = objekt(d[feld]) ? d[feld] : {};
      return aus;
    } catch (f) { return null; }
  }

  async function durchlauf(z) {
    for (let versuch = 0; ; versuch++) {
      const [rDatei, dDatei, wDatei, gDatei] = await Promise.all(["routinen.json", "daten.json", "wissen.json", "gesundheit.json"].map((name) => G.lese(z, name)));
      if (!gilt(z)) return;
      const w = wissenAuspacken(wDatei), g = gesundheitAuspacken(gDatei), r = auspacken(rDatei, "routinen"), dort = auspacken(dDatei, "daten") || {};
      sha = dDatei ? dDatei.sha : null;

      /* Ab hier ohne Pause bis zum Speichern: Was zwischendurch angetippt wurde, ist schon in den Daten */
      const d = app.daten();
      const vorher = fest([nutzdaten(d), d.routinen, d.wissenTexte, d.wissenLinks, d.gesundheit]);
      einspielen(d, zusammenfuehren(d, dort));
      if (r) { d.routinen = r.routinen; d.routinenStand = r.stand || null; }
      if (w) { d.wissenTexte = w.texte; d.wissenLinks = w.links; }
      if (g) d.gesundheit = g;
      const voll = nutzdaten(d);
      notionBekannt = fuerNotion(voll);
      if (fest([voll, d.routinen, d.wissenTexte, d.wissenLinks, d.gesundheit]) !== vorher) app.uebernommen();
      if (dDatei && gleich(voll, dort)) return;

      try {
        sha = await G.schreibe(z, "daten.json", JSON.stringify(voll), sha);
        return;
      } catch (f) {
        /* Ein anderes Gerät war schneller: neu lesen, zusammenführen, noch einmal */
        if (f.art !== "konflikt" || versuch >= 4) throw f;
        await warte(400 * Math.pow(2, versuch) * (0.7 + Math.random() * 0.6));
        if (!gilt(z)) return;
      }
    }
  }

  /* Wurde das Gerät inzwischen getrennt oder neu verbunden, zählt der alte Durchlauf nicht mehr */
  function gilt(z) { const j = zugang(); return !!j && j.token === z.token && j.besitzer === z.besitzer; }

  function abgleichen() {
    const z = zugang();
    if (!app || !z) return Promise.resolve();
    if (laeuft) { nochmal = true; return laeuft; }
    clearTimeout(uhr);
    uhr = null;
    wartetSeit = 0;
    zuletztVersucht = Date.now();
    merke({ offen: false });
    setze("laeuft");
    laeuft = durchlauf(z).then(() => {
      if (!gilt(z)) return;
      merke({ zuletzt: new Date().toISOString() });
      setze("gut");
      if (app.fertig) app.fertig(z, () => gilt(z));
    }, (f) => {
      if (!gilt(z)) return;
      merke({ offen: true });
      if (!f.art && window.console) console.error(f);
      setze("fehler", f.art || "stoerung");
    }).then(() => {
      laeuft = null;
      if (nochmal) { nochmal = false; planen(); }
    });
    return laeuft;
  }

  function planen() {
    if (!wartetSeit) wartetSeit = Date.now();
    clearTimeout(uhr);
    uhr = setTimeout(abgleichen, Math.max(0, Math.min(RUHE, wartetSeit + SPAETESTENS - Date.now())));
  }

  /* Nach jeder Änderung in der App */
  function geaendert() {
    if (!zugang()) return;
    merke(fuerNotion(app.daten()) !== notionBekannt ? { offen: true, notionOffen: true } : { offen: true });
    if (laeuft) nochmal = true;
    else planen();
  }

  /* ---------- Notion ---------- */
  /* Klappt das Anstoßen nicht, ist das kein Fehler für die App: Der Abgleich mit Notion läuft auch alle zwei Stunden von allein. */
  function notion(abstand, beimVerlassen) {
    const z = zugang(), seit = Date.now() - (merker().notionZeit || 0);
    if (!app || !z || (seit >= 0 && seit < abstand)) return;
    const vorher = { notionZeit: merker().notionZeit || 0, notionOffen: !!merker().notionOffen };
    merke({ notionZeit: Date.now(), notionOffen: false });
    G.stosseAn(z, { beimVerlassen }).then(() => {
      if (!beimVerlassen) NOTION_FERTIG.forEach((ms) => setTimeout(nachsehen, ms));
    }, (f) => {
      /* Ohne Netz beim nächsten Mal nachholen, bei allem anderen erst nach der normalen Pause wieder */
      if (gilt(z)) merke(f.art === "netz" ? vorher : { notionOffen: vorher.notionOffen });
    });
  }
  const notionBeimOeffnen = () => { if (!document.hidden) notion(merker().notionOffen ? NOTION_KURZ : NOTION_PAUSE); };

  /* Die App geht in den Hintergrund: Offenes sofort wegschicken, für den normalen Weg bleibt vielleicht keine Zeit */
  function verlassen() {
    if (app && zugang() && merker().notionOffen) notion(NOTION_KURZ, true);
    const z = zugang();
    if (!app || !z || !uhr || laeuft) return;
    const text = JSON.stringify(nutzdaten(app.daten()));
    if (!sha || text.length > GRENZE_VERLASSEN / 1.5) { abgleichen(); return; }
    clearTimeout(uhr);
    uhr = null;
    wartetSeit = 0;
    const basis = sha;
    laeuft = G.schreibe(z, "daten.json", text, basis, { beimVerlassen: true }).then((neu) => {
      sha = neu;
      if (gilt(z)) merke({ offen: nochmal, zuletzt: new Date().toISOString() });
    }, () => { nochmal = true; }).then(() => {
      laeuft = null;
      if (nochmal) { nochmal = false; planen(); }
    });
  }

  function nachsehen() {
    if (zugang() && !document.hidden && Date.now() - zuletztVersucht > 4000) abgleichen();
  }

  /* ---------- Verbinden und Trennen ---------- */
  async function verbinden(besitzer, token) {
    const z = { besitzer: String(besitzer || "").trim().replace(/^@/, ""), token: String(token || "").trim() };
    if (!z.besitzer || !z.token) throw kaputt("leer");
    if (!/^[\x21-\x7e]+$/.test(z.token)) throw kaputt("schluessel");
    await G.pruefe(z);
    S.speichereEinstellung("zugang", z);
    sha = null;
    await abgleichen();
    notion(NOTION_KNOPF);
  }

  /* Der Knopf in den Einstellungen: erst mit GitHub, dann auch Notion anstoßen */
  function vonHand() {
    return abgleichen().then(() => { if (!zustand.fehler) notion(NOTION_KNOPF); });
  }

  function trennen() {
    const z = zugang(), m = merker();
    S.loescheEinstellung("zugang");
    S.loescheEinstellung("abgleich");
    clearTimeout(uhr);
    uhr = null;
    sha = null;
    setze("aus");
    return () => {
      S.speichereEinstellung("zugang", z);
      S.speichereEinstellung("abgleich", m);
      abgleichen();
    };
  }

  /* Bei GitHub Pages steht der GitHub-Name schon in der Adresse */
  function besitzerAusAdresse() {
    const treffer = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
    return treffer ? treffer[1] : "";
  }

  function start(anbindung) {
    app = anbindung;
    notionBekannt = fuerNotion(app.daten());
    document.addEventListener("visibilitychange", () => { if (document.hidden) verlassen(); else { nachsehen(); notionBeimOeffnen(); } });
    window.addEventListener("pagehide", verlassen);
    window.addEventListener("focus", nachsehen);
    window.addEventListener("online", () => { if (zugang()) abgleichen(); });
    setInterval(nachsehen, TAKT);
    if (zugang()) { abgleichen(); notionBeimOeffnen(); }
  }

  C.abgleich = {
    zusammenfuehren, einspielen, nutzdaten, gleich,
    start, abgleichen, vonHand, geaendert, verlassen, verbinden, trennen, besitzerAusAdresse,
    stand: () => ({ verbunden: !!zugang(), besitzer: (zugang() || {}).besitzer || "", art: zustand.art, fehler: zustand.fehler, zuletzt: merker().zuletzt || null, offen: !!merker().offen })
  };
})();
