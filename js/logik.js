/* Rechnen ohne Oberfläche: Datum, Fälligkeiten, Ringe, Datumserkennung im Text. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const TAG_MS = 86400000;
  const KURZ = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const LANG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

  /* ---------- Datum ---------- */
  const zwei = (n) => String(n).padStart(2, "0");
  const zuTag = (d) => d.getFullYear() + "-" + zwei(d.getMonth() + 1) + "-" + zwei(d.getDate());
  const vonTag = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  function plusTage(s, n) {
    const d = vonTag(s);
    d.setDate(d.getDate() + n);
    return zuTag(d);
  }
  const abstand = (von, bis) => Math.round((vonTag(bis) - vonTag(von)) / TAG_MS);
  const wochentag = (s) => (vonTag(s).getDay() + 6) % 7; /* 0 = Montag */
  const wochenStart = (s) => plusTage(s, -wochentag(s));

  /* Die Vorschau kann die Uhrzeit vorgeben, um Morgen und Abend zu zeigen. */
  let simulation = null;
  function jetzt() {
    const d = new Date();
    if (simulation === "morgen") d.setHours(8, 0, 0, 0);
    if (simulation === "abend") d.setHours(21, 0, 0, 0);
    return d;
  }
  /* Der Tag wechselt erst um 3 Uhr nachts, damit die Abendroutine noch zum Vortag zählt. */
  const heute = () => zuTag(new Date(jetzt().getTime() - 3 * 3600000));
  function tageszeit() {
    const h = jetzt().getHours();
    if (h >= 3 && h < 11) return "morgen";
    if (h >= 11 && h < 17) return "tag";
    return "abend";
  }
  /* Welcher Block steht oben: bis 15 Uhr der Morgen, danach der Abend. */
  function phase() {
    const h = jetzt().getHours();
    return h >= 3 && h < 15 ? "Morgen" : "Abend";
  }

  function datumLang(s) {
    const d = vonTag(s);
    return LANG[wochentag(s)] + ", " + d.getDate() + ". " + MONATE[d.getMonth()];
  }
  function datumKurz(s) {
    const d = vonTag(s);
    return KURZ[wochentag(s)] + ", " + d.getDate() + "." + (d.getMonth() + 1) + ".";
  }
  /* Kurze Angabe relativ zu heute: "heute", "morgen", "Fr", "Fr, 25.12." */
  function wann(s, heuteS) {
    if (!s) return "später";
    const n = abstand(heuteS, s);
    if (n === 0) return "heute";
    if (n === 1) return "morgen";
    if (n === -1) return "gestern";
    if (n > 1 && n < 7) return LANG[wochentag(s)];
    return datumKurz(s);
  }
  function seitText(n) {
    if (n <= 0) return "heute fällig";
    if (n === 1) return "seit gestern fällig";
    return "seit " + n + " Tagen fällig";
  }

  /* ---------- Datum im Text erkennen ---------- */
  const TAGE = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonnabend: 5, sonntag: 6 };
  const ZAHLEN = { ein: 1, einem: 1, einer: 1, eine: 1, zwei: 2, drei: 3, vier: 4, "fünf": 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10 };
  const VORWORT = ["am", "bis", "ab", "für", "zum", "an"];
  const TAGESZEITEN = ["früh", "vormittag", "vormittags", "mittag", "mittags", "nachmittag", "nachmittags", "abend", "abends", "nacht", "nachts"];
  const NAECHST = ["nächsten", "nächster", "nächste", "nächstem", "kommenden", "kommender", "diesen", "dieser"];

  function erkenneDatum(text, heuteS) {
    const teile = String(text || "").trim().split(/\s+/).filter(Boolean);
    const klein = teile.map((t) => t.toLowerCase().replace(/[,;:!?]+$/, ""));
    let von = -1, bis = -1, faellig = null;

    for (let i = 0; i < teile.length && von < 0; i++) {
      const w = klein[i].replace(/\.$/, "");
      const roh = klein[i];
      const datum = /^(\d{1,2})\.(\d{1,2})\.?(\d{4}|\d{2})?$/.exec(roh);
      if (datum) {
        const tag = +datum[1], monat = +datum[2];
        let jahr = datum[3] ? +datum[3] : null;
        if (jahr !== null && jahr < 100) jahr += 2000;
        if (monat >= 1 && monat <= 12 && tag >= 1 && tag <= 31) {
          const basis = vonTag(heuteS);
          if (jahr === null) {
            jahr = basis.getFullYear();
            if (new Date(jahr, monat - 1, tag) < basis) jahr += 1;
          }
          const d = new Date(jahr, monat - 1, tag);
          if (d.getMonth() === monat - 1) { faellig = zuTag(d); von = bis = i; }
        }
      } else if (w === "heute") { faellig = heuteS; von = bis = i; }
      else if (w === "morgen") { faellig = plusTage(heuteS, 1); von = bis = i; }
      else if (w === "übermorgen") { faellig = plusTage(heuteS, 2); von = bis = i; }
      else if (w === "wochenende") {
        const bisSamstag = 5 - wochentag(heuteS);
        faellig = plusTage(heuteS, Math.max(0, bisSamstag)); von = bis = i;
      } else if (Object.prototype.hasOwnProperty.call(TAGE, w)) {
        let n = TAGE[w] - wochentag(heuteS);
        if (n <= 0) n += 7;
        faellig = plusTage(heuteS, n); von = bis = i;
      } else if ((w === "nächste" || w === "kommende") && klein[i + 1] && klein[i + 1].replace(/\.$/, "") === "woche") {
        faellig = plusTage(wochenStart(heuteS), 7); von = i; bis = i + 1;
      } else if (w === "in" && klein[i + 2]) {
        const zahl = /^\d{1,3}$/.test(klein[i + 1]) ? +klein[i + 1] : ZAHLEN[klein[i + 1]];
        const einheit = klein[i + 2].replace(/\.$/, "");
        if (zahl && /^tag(en|e)?$/.test(einheit)) { faellig = plusTage(heuteS, zahl); von = i; bis = i + 2; }
        else if (zahl && /^wochen?$/.test(einheit)) { faellig = plusTage(heuteS, zahl * 7); von = i; bis = i + 2; }
      }
    }

    if (von < 0) return { text: teile.join(" "), faellig: null };
    /* Wörter davor wie "am" oder "nächsten" gehören zum Datum */
    while (von > 0 && (VORWORT.includes(klein[von - 1]) || NAECHST.includes(klein[von - 1]))) von -= 1;
    /* "heute Abend": die Tageszeit bleibt erhalten und wandert ans Ende */
    let tageszeitWort = "";
    if (klein[bis + 1] && TAGESZEITEN.includes(klein[bis + 1].replace(/\.$/, ""))) {
      tageszeitWort = teile[bis + 1].replace(/[.,;:!?]+$/, "");
      bis += 1;
    }
    let rest = teile.slice(0, von).concat(teile.slice(bis + 1)).join(" ").replace(/^[,;:\s]+|[,;:\s]+$/g, "");
    if (rest && tageszeitWort) rest += " (" + tageszeitWort + ")";
    return { text: rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : "", faellig };
  }

  /* ---------- Routinen ---------- */
  function erledigtIndex(daten) {
    const index = new Map();
    for (const e of daten.erledigt) {
      if (e.geloescht) continue;
      if (!index.has(e.routineId)) index.set(e.routineId, []);
      index.get(e.routineId).push(e.tag);
    }
    for (const liste of index.values()) liste.sort();
    return index;
  }

  function routineStatus(r, tage, heuteS) {
    const erledigtHeute = tage.includes(heuteS);
    if (r.rhythmus === "täglich") {
      const letzte7 = [];
      for (let i = 6; i >= 0; i--) letzte7.push(tage.includes(plusTage(heuteS, -i)));
      return { art: "taeglich", erledigtHeute, letzte7 };
    }
    if (r.rhythmus === "X-mal pro Woche") {
      const montag = wochenStart(heuteS), sonntag = plusTage(montag, 6);
      const anzahl = tage.filter((t) => t >= montag && t <= sonntag).length;
      return { art: "woche", erledigtHeute, anzahl, ziel: r.anzahl };
    }
    /* alle X Tage: fällig X Tage nach dem letzten Erledigen, Versäumtes staut sich nicht an */
    const frueher = tage.filter((t) => t < heuteS);
    const davor = frueher.length ? frueher[frueher.length - 1] : null;
    const tageSeit = davor ? abstand(davor, heuteS) : null;
    const nie = tage.length === 0;
    const faellig = !erledigtHeute && davor !== null && tageSeit >= r.anzahl;
    let schnitt = null;
    if (tage.length >= 3) schnitt = abstand(tage[0], tage[tage.length - 1]) / (tage.length - 1);
    return {
      art: "intervall", erledigtHeute, nie, faellig, tageSeit, schnitt,
      ueber: faellig ? tageSeit - r.anzahl : 0,
      inTagen: !erledigtHeute && davor !== null ? r.anzahl - tageSeit : erledigtHeute ? r.anzahl : null
    };
  }

  function intervallText(r, st) {
    if (st.erledigtHeute) return "heute erledigt";
    if (st.nie) return "noch nie gemacht";
    if (st.faellig) return seitText(st.ueber);
    if (st.inTagen === 1) return "morgen fällig";
    return "in " + st.inTagen + " Tagen";
  }
  function rhythmusText(r) {
    if (r.rhythmus === "täglich") return "täglich";
    if (r.rhythmus === "X-mal pro Woche") return r.anzahl + "-mal pro Woche";
    return "alle " + r.anzahl + " Tage";
  }

  /* ---------- Alles, was die Startseite braucht ---------- */
  function uebersicht(daten, heuteS) {
    const index = erledigtIndex(daten);
    const tageVon = (r) => index.get(r.id) || [];
    const montag = wochenStart(heuteS), sonntag = plusTage(montag, 6);
    const routinen = daten.routinen.slice().sort((a, b) => a.reihenfolge - b.reihenfolge)
      .map((r) => ({ r, st: routineStatus(r, tageVon(r), heuteS) }));

    const block = (name) => {
      const schritte = routinen.filter((x) => x.r.block === name && x.st.art === "taeglich");
      return { name, schritte, erledigt: schritte.filter((x) => x.st.erledigtHeute).length, gesamt: schritte.length };
    };
    const morgen = block("Morgen"), abend = block("Abend");
    const taeglich = morgen.schritte.concat(abend.schritte);
    const intervall = routinen.filter((x) => x.st.art === "intervall");
    const zaehler = routinen.filter((x) => x.st.art === "woche");
    /* Auf die Startseite kommt, was fällig ist, noch nie gemacht wurde oder heute erledigt wurde.
       Die Reihenfolge bleibt fest, damit beim Abhaken nichts springt. */
    const intervallHeute = intervall.filter((x) => x.st.faellig || x.st.nie || x.st.erledigtHeute);

    /* To-dos */
    const sichtbar = daten.todos.filter((t) => !t.geloescht && (!t.erledigtAm || t.erledigtAm === heuteS));
    const ordnung = (a, b) => (a.faellig || "9") < (b.faellig || "9") ? -1 : (a.faellig || "9") > (b.faellig || "9") ? 1 : a.angelegt < b.angelegt ? -1 : 1;
    const todosHeute = sichtbar.filter((t) => t.faellig && t.faellig <= heuteS).sort(ordnung);
    const todosWoche = sichtbar.filter((t) => t.faellig && t.faellig > heuteS && t.faellig <= sonntag).sort(ordnung);
    const todosSpaeter = sichtbar.filter((t) => !t.faellig || t.faellig > sonntag).sort(ordnung);
    const todosOffen = daten.todos.filter((t) => !t.geloescht && !t.erledigtAm).length;

    /* Tagesring: alles, was heute dran ist */
    const tag = { ist: 0, soll: 0 };
    tag.soll += taeglich.length;
    tag.ist += morgen.erledigt + abend.erledigt;
    for (const x of intervall) if (x.st.faellig || x.st.erledigtHeute) { tag.soll += 1; if (x.st.erledigtHeute) tag.ist += 1; }
    for (const x of zaehler) if (x.st.erledigtHeute) { tag.soll += 1; tag.ist += 1; }
    for (const t of todosHeute) { tag.soll += 1; if (t.erledigtAm) tag.ist += 1; }

    /* Wochenring: geplante Einheiten von Montag bis Sonntag */
    const woche = { ist: 0, soll: 0 };
    for (const { r, st } of routinen) {
      const inWoche = tageVon(r).filter((t) => t >= montag && t <= sonntag).length;
      let soll;
      if (st.art === "taeglich") soll = 7;
      else if (st.art === "woche") soll = r.anzahl;
      else if (r.anzahl <= 7) soll = Math.max(1, Math.round(7 / r.anzahl));
      else {
        const vorher = tageVon(r).filter((t) => t < montag);
        const letzte = vorher.length ? vorher[vorher.length - 1] : null;
        soll = inWoche || (letzte && plusTage(letzte, r.anzahl) <= sonntag) ? 1 : 0;
      }
      woche.soll += soll;
      woche.ist += Math.min(inWoche, soll);
    }
    for (const t of daten.todos) {
      if (t.geloescht) continue;
      const erledigtInWoche = t.erledigtAm && t.erledigtAm >= montag && t.erledigtAm <= sonntag;
      const faelligInWoche = t.faellig && t.faellig <= sonntag && (t.faellig >= montag || !t.erledigtAm);
      if (erledigtInWoche || (faelligInWoche && !t.erledigtAm)) woche.soll += 1;
      if (erledigtInWoche) woche.ist += 1;
    }

    /* Verlauf der täglichen Routinen */
    const anteilAm = (t) => taeglich.length ? taeglich.filter((x) => tageVon(x.r).includes(t)).length / taeglich.length : 0;
    const tagInfo = (t) => ({
      tag: t, kurz: KURZ[wochentag(t)], nr: vonTag(t).getDate(), istHeute: t === heuteS, zukunft: t > heuteS,
      anteil: t > heuteS ? null : anteilAm(t),
      todos: daten.todos.filter((x) => !x.geloescht && !x.erledigtAm && x.faellig === t).length
    });
    const wochentage = [], verlauf28 = [];
    for (let i = 0; i < 7; i++) wochentage.push(tagInfo(plusTage(montag, i)));
    for (let i = -21; i < 7; i++) verlauf28.push(tagInfo(plusTage(montag, i)));
    const vergangen = [];
    for (let i = 7; i >= 1; i--) vergangen.push(anteilAm(plusTage(heuteS, -i)));
    const schnitt7 = vergangen.reduce((a, b) => a + b, 0) / vergangen.length;

    const offenJetzt = taeglich.filter((x) => !x.st.erledigtHeute).length + intervall.filter((x) => x.st.faellig).length;

    return {
      heute: heuteS, montag, sonntag, routinen, morgen, abend, intervall, intervallHeute, zaehler,
      todosHeute, todosWoche, todosSpaeter, todosOffen, ziele: daten.ziele || [],
      ring: { tag, woche }, wochentage, verlauf28, schnitt7, routinenOffen: offenJetzt
    };
  }

  const anteil = (x) => (x.soll ? Math.min(1, x.ist / x.soll) : 0);

  function gruss(name) {
    const wort = { morgen: "Guten Morgen", tag: "Guten Tag", abend: "Guten Abend" }[tageszeit()];
    return name ? wort + ", " + name : wort;
  }

  function neueId() {
    if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  C.logik = {
    zuTag, vonTag, plusTage, abstand, wochentag, wochenStart, jetzt, heute, tageszeit, phase,
    datumLang, datumKurz, wann, seitText, erkenneDatum, routineStatus, intervallText, rhythmusText,
    uebersicht, anteil, gruss, neueId,
    setzeSimulation: (wert) => { simulation = wert === "morgen" || wert === "abend" ? wert : null; },
    simulation: () => simulation
  };
})();
