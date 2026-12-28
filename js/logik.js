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

  /* Die App rechnet immer in deutscher Zeit (Europe/Berlin), egal wo das Gerät gerade steht.
     Zum Prüfen lässt sich mit ?zeit=morgen oder ?zeit=abend eine Uhrzeit vorgeben. Die Tests geben die ganze Uhr vor. */
  let simulation = null;
  let uhr = () => new Date();
  let berlinFormat = null;
  function berlinZeit(d) {
    try {
      if (!berlinFormat) {
        berlinFormat = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Europe/Berlin", hourCycle: "h23",
          year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
        });
      }
      const t = {};
      for (const teil of berlinFormat.formatToParts(d)) t[teil.type] = +teil.value;
      return new Date(t.year, t.month - 1, t.day, t.hour % 24, t.minute, t.second);
    } catch (fehler) {
      return new Date(d.getTime()); /* ohne Zeitzonen-Daten gilt die Zeit des Geräts */
    }
  }
  function jetzt() {
    const d = berlinZeit(uhr());
    if (simulation === "morgen") d.setHours(8, 0, 0, 0);
    if (simulation === "abend") d.setHours(21, 0, 0, 0);
    return d;
  }
  /* Der Tag wechselt erst um 3 Uhr nachts, damit die Abendroutine noch zum Vortag zählt. */
  function heute() {
    const d = jetzt();
    if (d.getHours() < 3) d.setDate(d.getDate() - 1);
    return zuTag(d);
  }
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

  /* Was an einem Tag an Routinen dran war und was davon erledigt ist.
     Tägliche zählen immer, Intervall-Routinen nur, wenn sie an dem Tag fällig waren oder erledigt wurden. */
  function routinenTag(routinen, tageVon, tagS) {
    const s = { ist: 0, soll: 0 };
    for (const r of routinen) {
      const tage = tageVon(r);
      const an = tage.includes(tagS);
      if (r.rhythmus === "täglich") { s.soll += 1; if (an) s.ist += 1; }
      else if (r.rhythmus === "X-mal pro Woche") { if (an) { s.soll += 1; s.ist += 1; } }
      else if (an || routineStatus(r, tage.filter((t) => t <= tagS), tagS).faellig) { s.soll += 1; if (an) s.ist += 1; }
    }
    return s;
  }

  /* Wochenring der Routinen: geplante Einheiten von Montag bis Sonntag */
  function routinenWoche(routinen, tageVon, montag) {
    const sonntag = plusTage(montag, 6);
    const w = { ist: 0, soll: 0 };
    for (const r of routinen) {
      const tage = tageVon(r);
      const inWoche = tage.filter((t) => t >= montag && t <= sonntag).length;
      let soll;
      if (r.rhythmus === "täglich") soll = 7;
      else if (r.rhythmus === "X-mal pro Woche") soll = r.anzahl;
      else if (r.anzahl <= 7) soll = Math.max(1, Math.round(7 / r.anzahl));
      else {
        const vorher = tage.filter((t) => t < montag);
        const letzte = vorher.length ? vorher[vorher.length - 1] : null;
        soll = inWoche || (letzte && plusTage(letzte, r.anzahl) <= sonntag) ? 1 : 0;
      }
      w.soll += soll;
      w.ist += Math.min(inWoche, soll);
    }
    return w;
  }

  /* "X-mal pro Woche": tatsächlicher Schnitt über die vollen Wochen seit dem ersten Eintrag, höchstens acht */
  function wochenSchnitt(tage, montag) {
    if (tage.length < 3) return null;
    const wochen = Math.min(8, Math.round(abstand(wochenStart(tage[0]), montag) / 7));
    if (wochen < 1) return null;
    const ab = plusTage(montag, -7 * wochen);
    return tage.filter((t) => t >= ab && t < montag).length / wochen;
  }

  /* "Heute", "Gestern", "Vorgestern", sonst das kurze Datum */
  function tagWort(s, heuteS) {
    const n = abstand(s, heuteS);
    return n === 0 ? "Heute" : n === 1 ? "Gestern" : n === 2 ? "Vorgestern" : datumKurz(s);
  }

  /* ---------- Alles, was die Routinen-Seite braucht ----------
     tagS ist der gewählte Tag (heute oder einer der sechs Tage davor, zum Nachtragen).
     Abgehakt wird für den gewählten Tag. Fälligkeit, Zuletzt und Schnitt zeigen immer den Stand von heute. */
  function routinenSeite(daten, tagS, heuteS) {
    const index = erledigtIndex(daten);
    const tageVon = (r) => index.get(r.id) || [];
    const sortiert = daten.routinen.slice().sort((a, b) => a.reihenfolge - b.reihenfolge);
    const montag = wochenStart(heuteS);
    const sieben = [];
    for (let i = 6; i >= 0; i--) sieben.push(plusTage(heuteS, -i));

    const eintraege = sortiert.map((r) => {
      const tage = tageVon(r);
      const st = routineStatus(r, tage, heuteS);
      const x = { r, st, an: tage.includes(tagS), zuletzt: tage.length ? abstand(tage[tage.length - 1], heuteS) : null };
      if (st.art === "taeglich") x.punkte = sieben.map((t) => tage.includes(t));
      if (st.art === "woche") x.schnitt = wochenSchnitt(tage, montag);
      return x;
    });

    const block = (name) => {
      const schritte = eintraege.filter((x) => x.r.block === name && x.st.art === "taeglich");
      return { name, schritte, erledigt: schritte.filter((x) => x.an).length, gesamt: schritte.length };
    };
    const morgen = block("Morgen"), abend = block("Abend");
    const imBlock = new Set(morgen.schritte.concat(abend.schritte));
    /* Alles andere nach Block, Unbekanntes landet bei "Woche", damit nichts verschwindet */
    const gruppen = ["Woche", "Monat", "Seltener"].map((name) => {
      const liste = eintraege.filter((x) => !imBlock.has(x) && (x.r.block === name || (name === "Woche" && x.r.block !== "Monat" && x.r.block !== "Seltener")));
      return { name, eintraege: liste, faellig: liste.filter((x) => x.st.art === "intervall" && x.st.faellig).length };
    }).filter((g) => g.eintraege.length);

    const tage7 = sieben.map((t) => ({
      tag: t, kurz: KURZ[wochentag(t)], nr: vonTag(t).getDate(), name: datumLang(t),
      istHeute: t === heuteS, gewaehlt: t === tagS, stand: routinenTag(sortiert, tageVon, t)
    }));

    /* Verlauf der täglichen Routinen über vier Wochen, Montag bis Sonntag */
    const taeglich = eintraege.filter((x) => x.st.art === "taeglich");
    const anteilAm = (t) => taeglich.length ? taeglich.filter((x) => tageVon(x.r).includes(t)).length / taeglich.length : 0;
    const wochen = [];
    for (let w = -3; w <= 0; w++) {
      const start = plusTage(montag, w * 7), tage = [];
      for (let i = 0; i < 7; i++) {
        const t = plusTage(start, i);
        tage.push({ tag: t, istHeute: t === heuteS, zukunft: t > heuteS, anteil: t > heuteS ? null : anteilAm(t) });
      }
      wochen.push({ start, tage });
    }
    let summe = 0;
    for (let i = 1; i <= 7; i++) summe += anteilAm(plusTage(heuteS, -i));

    return {
      heute: heuteS, tag: tagS, istHeute: tagS === heuteS, tagWort: tagWort(tagS, heuteS),
      morgen, abend, gruppen, tage7, wochen, schnitt7: summe / 7, hatTaegliche: taeglich.length > 0,
      ring: { tag: routinenTag(sortiert, tageVon, tagS), woche: routinenWoche(sortiert, tageVon, montag) }
    };
  }

  /* ---------- Zahlen ---------- */
  function zahlText(n) {
    if (n === null || n === undefined || !isFinite(n)) return "–";
    const rund = Math.round(n * 100) / 100;
    try { return rund.toLocaleString("de-DE", { maximumFractionDigits: 2 }); } catch (fehler) { return String(rund).replace(".", ","); }
  }
  /* Liest "72,5", "72.5" oder "10.000" als Zahl. Ohne Zahl im Text kommt null zurück. */
  function leseZahl(text) {
    const m = /-?\d[\d.,]*/.exec(String(text === null || text === undefined ? "" : text).replace(/\s/g, ""));
    if (!m) return null;
    let z = m[0].replace(/[.,]+$/, "");
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(z)) z = z.replace(/\./g, "");
    const n = parseFloat(z.replace(",", "."));
    return isFinite(n) ? n : null;
  }

  /* ---------- To-dos ---------- */
  const todoOrdnung = (a, b) => (a.faellig || "9") < (b.faellig || "9") ? -1 : (a.faellig || "9") > (b.faellig || "9") ? 1 : a.angelegt < b.angelegt ? -1 : 1;

  /* Wochenring der To-dos: was bis Sonntag fällig ist oder in dieser Woche erledigt wurde */
  function todoWoche(todos, montag, sonntag) {
    const w = { ist: 0, soll: 0 };
    for (const t of todos) {
      if (t.geloescht) continue;
      const erledigtInWoche = t.erledigtAm && t.erledigtAm >= montag && t.erledigtAm <= sonntag;
      const faelligInWoche = t.faellig && t.faellig <= sonntag && (t.faellig >= montag || !t.erledigtAm);
      if (erledigtInWoche || (faelligInWoche && !t.erledigtAm)) w.soll += 1;
      if (erledigtInWoche) w.ist += 1;
    }
    return w;
  }

  /* Alles, was die To-dos-Seite braucht. Heute Erledigtes bleibt an seinem Platz, Älteres wandert nach "Erledigt". */
  function todoSeite(daten, heuteS) {
    const montag = wochenStart(heuteS), sonntag = plusTage(montag, 6);
    const alle = daten.todos.filter((t) => !t.geloescht);
    const sichtbar = alle.filter((t) => !t.erledigtAm || t.erledigtAm === heuteS).sort(todoOrdnung);
    const heute = sichtbar.filter((t) => t.faellig && t.faellig <= heuteS);
    const woche = sichtbar.filter((t) => t.faellig && t.faellig > heuteS && t.faellig <= sonntag);
    const spaeter = sichtbar.filter((t) => t.faellig && t.faellig > sonntag);
    const ohne = sichtbar.filter((t) => !t.faellig);
    const erledigt = alle.filter((t) => t.erledigtAm && t.erledigtAm < heuteS && abstand(t.erledigtAm, heuteS) <= 14)
      .sort((a, b) => (a.erledigtAm < b.erledigtAm ? 1 : a.erledigtAm > b.erledigtAm ? -1 : 0));
    const tage = [];
    for (let i = 0; i < 7; i++) {
      const t = plusTage(montag, i);
      tage.push({
        tag: t, kurz: KURZ[i], nr: vonTag(t).getDate(), name: datumLang(t), istHeute: t === heuteS, vorbei: t < heuteS,
        /* Was liegen geblieben ist, zählt bei heute mit und nicht noch einmal am alten Tag */
        offen: alle.filter((x) => !x.erledigtAm && x.faellig && (t === heuteS ? x.faellig <= t : t > heuteS && x.faellig === t)).length,
        erledigt: alle.filter((x) => x.erledigtAm === t).length
      });
    }
    return {
      heute: heuteS, listen: { heute, woche, spaeter, ohne, erledigt }, tage,
      offen: alle.filter((t) => !t.erledigtAm).length,
      ueberfaellig: heute.filter((t) => t.faellig < heuteS && !t.erledigtAm).length,
      ring: { tag: { ist: heute.filter((t) => t.erledigtAm).length, soll: heute.length }, woche: todoWoche(alle, montag, sonntag) }
    };
  }

  /* ---------- Ziele ---------- */
  /* Fortschritt vom Startwert zum Zielwert. Funktioniert in beide Richtungen: mehr werden oder weniger werden. */
  function zielStand(z) {
    const start = Number(z.start) || 0, soll = Number(z.soll), ist = Number(z.ist);
    const weg = soll - start;
    let anteil = weg === 0 ? (ist === soll ? 1 : 0) : (ist - start) / weg;
    if (!isFinite(anteil)) anteil = 0;
    anteil = Math.max(0, Math.min(1, anteil));
    return { anteil, erreicht: anteil >= 1, sinkt: weg < 0 };
  }

  function datumOhneTag(s, heuteS) {
    const d = vonTag(s);
    return d.getDate() + "." + (d.getMonth() + 1) + "." + (s.slice(0, 4) !== heuteS.slice(0, 4) ? d.getFullYear() : "");
  }
  function terminText(termin, heuteS) {
    if (!termin) return { text: "ohne Termin", vorbei: false };
    const n = abstand(heuteS, termin), am = datumOhneTag(termin, heuteS);
    if (n < 0) return { text: "Termin war am " + am, vorbei: true };
    if (n === 0) return { text: "Termin ist heute", vorbei: false };
    let noch;
    if (n < 14) noch = n + (n === 1 ? " Tag" : " Tage");
    else if (n < 70) noch = Math.round(n / 7) + " Wochen";
    else noch = Math.round(n / 30.4) + " Monate";
    return { text: "bis " + am + " · noch " + noch, vorbei: false };
  }
  /* Die eingetragenen Stände nach Tag. Zurückgenommene bleiben gespeichert, zählen aber nicht. */
  const zielVerlauf = (z) => (z.verlauf || []).filter((p) => !p.geloescht).sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  /* "heute", "gestern", sonst das Datum: von wann der letzte eingetragene Stand ist */
  function standVom(z, heuteS) {
    const liste = zielVerlauf(z);
    if (!liste.length) return "";
    const v = liste[liste.length - 1].tag;
    const n = abstand(v, heuteS);
    return n <= 0 ? "heute" : n === 1 ? "gestern" : "vom " + datumOhneTag(v, heuteS);
  }
  const zielInfo = (z, heuteS) => ({ z, st: zielStand(z), termin: terminText(z.termin, heuteS), standVom: standVom(z, heuteS) });
  function zielListe(daten, heuteS) {
    return (daten.ziele || []).filter((z) => !z.geloescht)
      .sort((a, b) => (a.startseite === false) - (b.startseite === false) || (a.angelegt < b.angelegt ? -1 : a.angelegt > b.angelegt ? 1 : 0))
      .map((z) => zielInfo(z, heuteS));
  }
  function zieleSeite(daten, heuteS) {
    const ziele = zielListe(daten, heuteS);
    const schnitt = ziele.length ? ziele.reduce((s, x) => s + x.st.anteil, 0) / ziele.length : 0;
    return { heute: heuteS, ziele, schnitt, erreicht: ziele.filter((x) => x.st.erreicht).length, leitsatz: daten.leitsatz || "" };
  }

  /* Vision Board: das neueste Bild zuerst. Groß oben steht das Bild des Tages: ein heute hinzugefügtes,
     sonst jeden Tag das nächste. Alle Geräte rechnen gleich und zeigen dasselbe. */
  function visionSeite(daten, heuteS) {
    const ziele = zielListe(daten, heuteS), zuId = new Map(ziele.map((x) => [x.z.id, x]));
    const bilder = (daten.vision || []).filter((e) => !e.geloescht)
      .sort((a, b) => (a.angelegt > b.angelegt ? -1 : a.angelegt < b.angelegt ? 1 : a.id < b.id ? -1 : 1))
      .map((e) => ({ e, ziel: zuId.get(e.zielId) || null }));
    const n = bilder.length, tagNr = abstand("2026-01-01", heuteS);
    const oben = !n ? null : bilder[0].e.tag === heuteS ? bilder[0] : bilder[((tagNr % n) + n) % n];
    return { heute: heuteS, bilder, oben, ziele, leitsatz: daten.leitsatz || "" };
  }

  /* ---------- Wissen: die Bibliothek ---------- */
  const ARTEN = { Buch: "Bücher", Artikel: "Artikel", Video: "Videos", Podcast: "Podcasts" };
  const KATEGORIEN = ["Persönlichkeit", "Kommunikation", "Gesundheit", "Geld", "Beruf", "KI & Technik", "Gesellschaft", "Sonstiges"];
  const seiteVon = (link) => { const t = /^(?:https?:\/\/)?(?:www\.)?([^/?#\s:]+)/i.exec(link || ""); return t ? t[1].toLowerCase() : ""; };

  /* Dieselbe Regel steht im Abgleich mit Notion (cockpit-daten, notion/abgleich.mjs) */
  function artAusLink(link) {
    const wo = seiteVon(link);
    if (!wo) return "Buch";
    if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(wo)) return "Video";
    if (/(^|\.)spotify\.com$|podcast/.test(wo)) return "Podcast";
    if (/(^|\.)(amazon\.[a-z.]+|thalia\.de|hugendubel\.de|goodreads\.com)$/.test(wo)) return "Buch";
    return "Artikel";
  }
  /* Nur echte Internetadressen werden zum Antippen, alles andere bleibt Text */
  function linkAdresse(link) {
    const t = String(link || "").trim();
    if (/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(t)) return t;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t) ? "https://" + t : "";
  }
  /* Bis der richtige Titel da ist: aus "/wissen/ruhig-schlafen-lernen-123456" wird "Ruhig schlafen lernen" */
  function titelAusLink(link) {
    const wo = seiteVon(link), art = artAusLink(link);
    if (art === "Video") return "Video von " + (/vimeo/.test(wo) ? "Vimeo" : "YouTube");
    if (/spotify/.test(wo)) return "Podcast auf Spotify";
    const teile = String(link).replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0].split("/").filter(Boolean);
    for (const roh of teile.reverse()) {
      let t = roh;
      try { t = decodeURIComponent(roh); } catch (fehler) { /* bleibt, wie es ist */ }
      const worte = t.replace(/\.[a-z]{2,5}$/i, "").split(/[-_+\s]+/).filter((w) => w && !/\d{4,}/.test(w) && !/^[a-f0-9]{8,}$/i.test(w));
      if (worte.length >= 2 && worte.join("").length >= 6) return gross(worte.join(" "));
    }
    return art + " von " + wo;
  }
  const gross = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  /* Eine Zeile Text oder ein Link: "Die Kunst der Ruhe von Mara Lindholm", "https://…", "Podcast: Abendrunde, fertig, 4 Sterne".
     Erkannt werden Link, Art, Autor, Stand und Sterne. Alles Weitere bleibt der Titel. */
  function erkenneWissen(text) {
    let t = String(text || "").trim().replace(/\s+/g, " "), link = "", art = "", von = "", stand = "will", sterne = 0;
    const nimm = (muster) => { const m = muster.exec(t); if (!m) return null; const rest = (t.slice(0, m.index) + " " + t.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim(); return { m, rest }; };
    const l = nimm(/(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)+[a-z]{2,6}\/\S*/i);
    if (l) { link = l.m[0].replace(/[),.;!]+$/, ""); t = l.rest; }
    /* Stand und Sterne stehen am Ende der Zeile oder mit Doppelpunkt am Anfang. "Vier Sterne deluxe" bleibt ein Titel. */
    const STERNE = "(?:([1-5]|ein(?:en)?|zwei|drei|vier|fünf)(?:\\s*(?:von|\\/)\\s*(?:5|fünf))?\\s+sterne?n?|(★{1,5})☆*)";
    const FERTIG = "(?:fertig(?:\\s+(?:gelesen|gehört|geschaut))?|(?:durch)?gelesen|gehört|gesehen|geschaut)", LESE = "(?:ich\\s+)?(?:lese|höre|schaue)\\s+(?:ich\\s+)?gerade";
    const LAEUFT = "(?:läuft(?:\\s+gerade)?|" + LESE + "|(?:gerade\\s+)?angefangen)";
    const rand = (worte) => nimm(new RegExp("^" + worte + "\\s*[:,–-]\\s*|(?:^|[\\s,;:(–-]+)" + worte + "[).!]*$", "i"));
    for (let i = 0; i < 2; i++) {
      const s = rand(STERNE);
      if (s && (s.rest || link)) {
        const zahl = s.m[1] || s.m[3], strich = s.m[2] || s.m[4], wort = (zahl || "").toLowerCase();
        sterne = strich ? strich.length : /^\d$/.test(wort) ? Number(wort) : wort.startsWith("ein") ? 1 : ZAHLEN[wort];
        stand = "fertig";
        t = s.rest;
      }
      const f = rand(FERTIG), g = f ? null : rand(LAEUFT) || nimm(new RegExp("^" + LESE + "\\s+", "i"));
      if (f && (f.rest || link)) { stand = "fertig"; t = f.rest; }
      else if (g && (g.rest || link)) { stand = "laeuft"; t = g.rest; }
    }
    /* "Podcast: Abendrunde" oder gesprochen "Podcast Abendrunde". "Buch der Unruhe" bleibt ein Titel. */
    const a = /^(buch|hörbuch|artikel|video|podcast)(\s*[:,–-]\s*|\s+)(?=\S)/i.exec(t);
    if (a && (/\S/.test(a[2]) || /^[A-ZÄÖÜ0-9„"]/.test(t.slice(a[0].length)))) { art = { buch: "Buch", "hörbuch": "Buch", artikel: "Artikel", video: "Video", podcast: "Podcast" }[a[1].toLowerCase()]; t = t.slice(a[0].length); }
    /* "… von Vorname Nachname" am Ende: mindestens zwei Wörter, damit "Das Ende von allem" ganz bleibt */
    const v = /^(.*\S)\s+von\s+(\S.*)$/i.exec(t), namen = v ? v[2].split(" ") : [];
    const NAME = /^[A-ZÄÖÜ][A-Za-zÀ-ž.'’-]*$/, ZWISCHEN = /^(?:von|van|de|der|den|di|da|la|le|und|&)$/;
    if (namen.length >= 2 && namen.length <= 6 && NAME.test(namen[0]) && NAME.test(namen[namen.length - 1]) && namen.every((n) => NAME.test(n) || ZWISCHEN.test(n))) { von = v[2]; t = v[1]; }
    t = t.replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "").replace(/^[„“"»](.+)[“”"«]$/, "$1");
    const nurLink = !t && !!link;
    return { titel: nurLink ? titelAusLink(link) : gross(t), nurLink, art: art || artAusLink(link), artErkannt: !!(art || link), von, link, stand, sterne };
  }

  /* hier: gerade Fertiges mit der Liste, in der es bis zum Verlassen der Seite stehen bleibt */
  function wissenEintrag(e, daten, heuteS, hier) {
    const fertig = e.stand === "fertig", bleibt = !!hier && hier.has(e.id);
    return {
      e, fertig, art: e.art || artAusLink(e.link), von: e.von || seiteVon(e.link), adresse: linkAdresse(e.link), lang: (daten.wissenTexte || {})[e.id] || {},
      wo: fertig ? (bleibt ? hier.get(e.id) : "regal") : e.stand === "laeuft" ? "laeuft" : "will",
      wann: fertig && e.fertigAm ? "fertig " + (e.fertigAm === heuteS ? "heute" : "am " + datumOhneTag(e.fertigAm, heuteS)) : "",
      bewerten: fertig && !bleibt && !e.sterne && !!e.fertigAm && abstand(e.fertigAm, heuteS) <= 30
    };
  }
  function wissenSeite(daten, heuteS, filter, hier) {
    const jahr = heuteS.slice(0, 4), zahlen = new Map(), monate = new Array(12).fill(0);
    const alle = (daten.bibliothek || []).filter((e) => !e.geloescht && e.titel).map((e) => wissenEintrag(e, daten, heuteS, hier));
    for (const x of alle) zahlen.set(x.art, (zahlen.get(x.art) || 0) + 1);
    const arten = Object.keys(ARTEN).filter((a) => zahlen.has(a)).concat(Array.from(zahlen.keys()).filter((a) => !ARTEN[a]).sort()).map((art) => ({ art, name: ARTEN[art] || art, anzahl: zahlen.get(art) }));
    const gewaehlt = filter && zahlen.has(filter) ? filter : null, liste = alle.filter((x) => !gewaehlt || x.art === gewaehlt);
    const neueste = (a, b) => ((a.e.angelegt || "") > (b.e.angelegt || "") ? -1 : (a.e.angelegt || "") < (b.e.angelegt || "") ? 1 : a.e.id < b.e.id ? -1 : 1);
    const zuletzt = (a, b) => ((a.e.fertigAm || "") > (b.e.fertigAm || "") ? -1 : (a.e.fertigAm || "") < (b.e.fertigAm || "") ? 1 : neueste(a, b));
    const fertig = liste.filter((x) => x.fertig), bewertet = fertig.filter((x) => x.e.sterne);
    for (const x of fertig) if ((x.e.fertigAm || "").slice(0, 4) === jahr) monate[Number(x.e.fertigAm.slice(5, 7)) - 1] += 1;
    const in_ = (wo) => liste.filter((x) => x.wo === wo).sort(wo === "regal" ? zuletzt : neueste);
    return {
      heute: heuteS, jahr, gesamt: alle.length, arten, filter: gewaehlt, monate, imJahr: monate.reduce((a, b) => a + b, 0),
      laeuft: in_("laeuft"), will: in_("will"), regal: in_("regal"), fertigGesamt: fertig.length,
      schnitt: bewertet.length > 1 ? Math.round((bewertet.reduce((a, x) => a + x.e.sterne, 0) / bewertet.length) * 10) / 10 : 0,
      links: (daten.wissenLinks || []).filter((l) => l && l.name && linkAdresse(l.adresse))
    };
  }
  /* Auswahl im Blatt: die festen Vorschläge und alles, was in der Bibliothek schon vorkommt */
  const wissenKategorien = (daten) => KATEGORIEN.concat(Array.from(new Set((daten.bibliothek || []).filter((e) => !e.geloescht).map((e) => e.kategorie).filter((k) => k && !KATEGORIEN.includes(k)))).sort());
  const wissenArten = (dazu) => Object.keys(ARTEN).concat(dazu && !ARTEN[dazu] ? [dazu] : []);

  /* Ein Ziel ist eine Zeile Text: "Gewicht von 82,5 auf 78 kg bis 30.6." oder "12 Bücher lesen".
     Erkannt werden Startwert, Zielwert, Einheit und Termin. Ohne Zahl zählt das Ziel in Prozent. */
  function erkenneZiel(text, heuteS) {
    let roh = String(text || "").trim().replace(/\s+/g, " ");
    let termin = null;
    const stelle = roh.toLowerCase().lastIndexOf(" bis ");
    if (stelle > 0) {
      const d = erkenneDatum(roh.slice(stelle + 5), heuteS);
      if (d.faellig && !d.text) { termin = d.faellig; roh = roh.slice(0, stelle).trim(); }
    }
    const ZAHL = "(-?\\d+(?:[.,]\\d+)?)";
    const vonAuf = new RegExp("\\bvon\\s+" + ZAHL + "(?:\\s*([^\\s\\d]\\S*))?\\s+auf\\s+" + ZAHL + "(?:\\s*(.+))?$", "i").exec(roh);
    if (vonAuf) {
      const name = roh.slice(0, vonAuf.index).trim().replace(/[,:;]+$/, "");
      return {
        name: gross(name || roh), start: leseZahl(vonAuf[1]), soll: leseZahl(vonAuf[3]),
        einheit: (vonAuf[4] || vonAuf[2] || "").trim(), termin, erkannt: "von-auf"
      };
    }
    const zahl = new RegExp(ZAHL + "(?:\\s*([^\\s\\d]\\S*))?").exec(roh);
    if (zahl) {
      const wort = (zahl[2] || "").trim().replace(/[.,;:!?]+$/, "");
      const keineEinheit = ["bis", "auf", "von", "und", "oder", "pro", "mal", "in", "im", "am"].includes(wort.toLowerCase());
      return { name: gross(roh), start: 0, soll: leseZahl(zahl[1]), einheit: keineEinheit ? "" : wort, termin, erkannt: "zahl" };
    }
    return { name: gross(roh), start: 0, soll: 100, einheit: "%", termin, erkannt: "ohne" };
  }

  /* ---------- Alles, was die Sport-Seite braucht ----------
     Einheiten: Alle Routinen aus dem Bereich "Sport", dazu freie Einheiten, die nur hier stehen. Beide liegen in "erledigt",
     deshalb gibt es für Gym nur einen Haken, egal auf welcher Seite. Freie Einheiten zählen nie zum Wochenziel und werden nie fällig.
     Schlaf, Bewegung und Gewicht kommen aus gesundheit.json im Daten-Repository, die App liest sie nur. */
  const FREIE_EINHEITEN = [{ id: "sport-fussball", name: "Fußball" }];
  const freieEinheit = (id) => FREIE_EINHEITEN.find((x) => x.id === id) || null;
  const SPORT_WOCHEN = 8, NAECHTE = 14, SCHLAF_ZIEL = 8;
  const schnittVon = (liste) => liste.reduce((a, b) => a + b, 0) / liste.length;
  const eineStelle = (n) => Math.round(n * 10) / 10;

  /* Das Schlafziel kommt aus dem Ziel zum Schlaf, wenn es eins in Stunden gibt, sonst gelten acht Stunden */
  function schlafZiel(daten) {
    const z = (daten.ziele || []).find((x) => !x.geloescht && /schlaf/i.test(x.name) && /^(std|stunde|h\b)/i.test(x.einheit || "") && x.soll >= 4 && x.soll <= 12);
    return z ? z.soll : SCHLAF_ZIEL;
  }

  function schlafStand(daten, heuteS) {
    const alle = (daten.gesundheit && daten.gesundheit.naechte) || {};
    const nacht = (t) => (alle[t] && alle[t].schlaf > 0 ? alle[t] : null);
    const tage = Object.keys(alle).filter((t) => t <= heuteS && nacht(t)).sort(), letzterTag = tage[tage.length - 1] || null;
    const naechte = [];
    for (let i = NAECHTE - 1; i >= 0; i--) {
      const t = plusTage(heuteS, -i), n = nacht(t);
      naechte.push({ tag: t, kurz: KURZ[wochentag(t)], istHeute: t === heuteS, minuten: n ? n.schlaf : null });
    }
    const sieben = naechte.slice(-7).filter((n) => n.minuten !== null).map((n) => n.minuten);
    /* Puls und Atmung im Schlaf: der Wert der letzten Nacht und der Schnitt, ohne jede Wertung */
    const nebenbei = (feld) => {
      const w = (daten.gesundheit && daten.gesundheit[feld]) || {}, liste = naechte.slice(-7).map((n) => w[n.tag]).filter((x) => x > 0);
      return { wert: letzterTag && w[letzterTag] > 0 ? w[letzterTag] : null, schnitt: liste.length >= 3 ? eineStelle(schnittVon(liste)) : null };
    };
    return {
      puls: nebenbei("puls"), atem: nebenbei("atem"),
      da: tage.length > 0, ziel: schlafZiel(daten) * 60, naechte, anzahl7: sieben.length,
      schnitt: sieben.length >= 3 ? Math.round(schnittVon(sieben)) : null,
      letzte: letzterTag ? Object.assign({ tag: letzterTag, vorTagen: abstand(letzterTag, heuteS) }, nacht(letzterTag)) : null
    };
  }

  /* Wann wurde geschlafen? Gerechnet wird in Minuten seit 12 Uhr mittags am Vortag. So liegt 23 Uhr vor 1 Uhr und der Schnitt stimmt. */
  const uhrMinuten = (u) => { const m = /^(\d{1,2}):(\d{2})$/.exec(u || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  function uhrText(seitMittag) {
    const m = (Math.round(seitMittag) + 720) % 1440;
    return Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
  }
  function schlafZeiten(daten, heuteS) {
    const alle = (daten.gesundheit && daten.gesundheit.naechte) || {}, tage = [];
    for (let i = NAECHTE - 1; i >= 0; i--) {
      const t = plusTage(heuteS, -i), n = alle[t] || {}, von = uhrMinuten(n.von), bis = uhrMinuten(n.bis), da = von !== null && bis !== null && von !== bis;
      const lage = da ? (von + 720) % 1440 : null;
      tage.push({ tag: t, kurz: KURZ[wochentag(t)], istHeute: t === heuteS, von: lage, bis: da ? lage + ((bis - von + 1440) % 1440) : null });
    }
    const da = tage.filter((t) => t.von !== null), sieben = tage.slice(-7).filter((t) => t.von !== null);
    if (sieben.length < 3) return { da: false, tage };
    const spanne = (feld) => { const w = sieben.map((t) => t[feld]); return { schnitt: schnittVon(w), frueh: Math.min(...w), spaet: Math.max(...w) }; };
    /* Die Achse beginnt und endet auf geraden Stunden */
    const oben = Math.floor(Math.min(...da.map((t) => t.von)) / 120) * 120, unten = Math.ceil(Math.max(...da.map((t) => t.bis)) / 120) * 120, schritt = unten - oben > 600 ? 240 : 120, linien = [];
    for (let m = oben; m <= unten; m += schritt) linien.push(m);
    return { da: true, tage, oben, unten, linien, von: spanne("von"), bis: spanne("bis") };
  }

  /* Die letzten sieben Tage gegen die sieben davor. Beide müssen genug Werte haben, sonst wäre der Vergleich Zufall.
     Nächte zählen bis heute früh, alles andere bis gestern: Der heutige Tag ist noch nicht vorbei. */
  function wochenVergleich(daten, heuteS, arten, ersteEinheit) {
    const g = daten.gesundheit || {}, GENUG = 4, zeilen = [];
    const werte = (lies, ende) => [0, 1, 2, 3, 4, 5, 6].map((i) => lies(plusTage(ende, -i))).filter((x) => x > 0);
    const schnitte = (art, lies, ende) => {
      const a = werte(lies, ende), b = werte(lies, plusTage(ende, -7));
      if (a.length >= GENUG && b.length >= GENUG) zeilen.push({ art, jetzt: Math.round(schnittVon(a)), davor: Math.round(schnittVon(b)) });
    };
    const gestern = plusTage(heuteS, -1), bis = g.bewegungBis || heuteS;
    schnitte("schlaf", (t) => g.naechte && g.naechte[t] && g.naechte[t].schlaf, heuteS);
    schnitte("schritte", (t) => (t < bis ? g.schritte && g.schritte[t] : 0), gestern);
    if (ersteEinheit && ersteEinheit <= plusTage(gestern, -13)) {
      const anzahl = (a, ende) => a.tage.filter((t) => t <= ende && t > plusTage(ende, -7)).length;
      for (const a of arten) {
        const z = { art: "einheit", name: a.name, jetzt: anzahl(a, gestern), davor: anzahl(a, plusTage(gestern, -7)) };
        if (a.ziel || z.jetzt || z.davor) zeilen.push(z);
      }
    }
    return zeilen;
  }

  /* Schritte und Kalorien. Der Tag der letzten Lieferung lief noch, er zählt deshalb nicht zum Schnitt.
     Groß steht der letzte vollständige Tag, morgens also gestern. */
  function bewegungStand(daten, heuteS) {
    const g = daten.gesundheit || {}, bis = g.bewegungBis || heuteS;
    const wert = (feld, t) => (g[feld] && g[feld][t] > 0 ? g[feld][t] : null);
    const alle = [...new Set(["schritte", "kalorien"].flatMap((feld) => Object.keys(g[feld] || {}).filter((t) => wert(feld, t))))].filter((t) => t <= heuteS).sort();
    const tag = alle.filter((t) => t < bis).pop() || alle[alle.length - 1] || null, tage = [];
    for (let i = NAECHTE - 1; i >= 0; i--) {
      const t = plusTage(heuteS, -i);
      tage.push({ tag: t, kurz: KURZ[wochentag(t)], istHeute: t === heuteS, gross: t === tag, laeuft: t >= bis, schritte: wert("schritte", t) });
    }
    const schnitt = (feld) => {
      const liste = tage.slice(-8).filter((t) => !t.laeuft).slice(-7).map((t) => wert(feld, t.tag)).filter((x) => x !== null);
      return liste.length >= 3 ? Math.round(schnittVon(liste)) : null;
    };
    return {
      da: !!tag, tage, schnitt: schnitt("schritte"), schnittKalorien: schnitt("kalorien"),
      letzter: tag ? { tag, vorTagen: abstand(tag, heuteS), laeuft: tag >= bis, schritte: wert("schritte", tag), kalorien: wert("kalorien", tag) } : null
    };
  }

  function gewichtStand(daten, heuteS) {
    const g = daten.gesundheit || {};
    const werte = (feld) => Object.keys(g[feld] || {}).filter((t) => t <= heuteS && g[feld][t] > 0).sort().map((t) => ({ tag: t, wert: g[feld][t] }));
    const alle = werte("gewicht"), fett = werte("fett"), letzter = alle[alle.length - 1];
    if (!letzter) return { da: false };
    const verlauf = alle.filter((x) => abstand(x.tag, heuteS) <= 90), start = verlauf.length ? verlauf[0].tag : letzter.tag, spanne = abstand(start, letzter.tag);
    /* Vergleich mit dem Stand vor vier Wochen, oder mit dem nächstälteren, solange er nicht älter als sechs Wochen ist */
    const damals = alle.filter((x) => abstand(x.tag, letzter.tag) >= 28 && abstand(x.tag, letzter.tag) <= 42).pop() || null;
    return {
      da: true, wert: letzter.wert, tag: letzter.tag, vorTagen: abstand(letzter.tag, heuteS),
      bmi: g.groesse > 0 ? eineStelle(letzter.wert / Math.pow(g.groesse / 100, 2)) : null,
      fett: fett.length ? fett[fett.length - 1].wert : null,
      unterschied: damals ? eineStelle(letzter.wert - damals.wert) : null, damalsVor: damals ? Math.round(abstand(damals.tag, letzter.tag) / 7) : null,
      werte: verlauf.map((x) => x.wert), lagen: verlauf.map((x) => (spanne ? abstand(start, x.tag) / spanne : 0)), start
    };
  }

  /* Wann kam zuletzt etwas Neues vom iPhone? */
  function lieferung(daten, heuteS) {
    const stand = (daten.gesundheit && daten.gesundheit.stand) || null, d = new Date(stand);
    return stand && !isNaN(d) ? { stand, vorTagen: Math.max(0, abstand(zuTag(berlinZeit(d)), heuteS)) } : null;
  }

  function sportSeite(daten, tagS, heuteS) {
    const index = erledigtIndex(daten), montag = wochenStart(heuteS);
    const arten = daten.routinen.filter((r) => r.bereich === "Sport").sort((a, b) => a.reihenfolge - b.reihenfolge)
      .map((r) => ({ id: r.id, name: r.name, ziel: r.rhythmus === "X-mal pro Woche" ? r.anzahl || 0 : 0 }))
      .concat(FREIE_EINHEITEN.map((f) => ({ id: f.id, name: f.name, ziel: 0 })))
      .map((a) => Object.assign(a, { tage: (index.get(a.id) || []).filter((t) => t <= heuteS) }));
    const mitZiel = arten.filter((a) => a.ziel > 0), extra = arten.filter((a) => !a.ziel);
    /* Ohne Routine mit Wochenziel zählt der Ring einfach alle Einheiten der Woche */
    const zaehlt = mitZiel.length ? mitZiel : arten, soll = mitZiel.reduce((s, a) => s + a.ziel, 0);
    const inWoche = (liste, start) => liste.reduce((s, a) => s + a.tage.filter((t) => t >= start && t <= plusTage(start, 6)).length, 0);

    const ersteEinheit = arten.flatMap((a) => a.tage).sort()[0] || null, wochen = [], ersteWoche = ersteEinheit ? wochenStart(ersteEinheit) : null;
    for (let w = SPORT_WOCHEN - 1; w >= 0; w--) {
      const start = plusTage(montag, -7 * w);
      wochen.push({ start, jetzt: w === 0, davor: !ersteWoche || start < ersteWoche, ist: inWoche(zaehlt, start), extra: mitZiel.length ? inWoche(extra, start) : 0 });
    }
    const tage7 = [];
    for (let i = 6; i >= 0; i--) {
      const t = plusTage(heuteS, -i), dran = arten.filter((a) => a.tage.includes(t));
      tage7.push({
        tag: t, kurz: KURZ[wochentag(t)], nr: vonTag(t).getDate(), name: datumLang(t), istHeute: t === heuteS, gewaehlt: t === tagS,
        ziel: dran.filter((a) => zaehlt.includes(a)).map((a) => a.name), extra: dran.filter((a) => !zaehlt.includes(a)).map((a) => a.name)
      });
    }
    return {
      heute: heuteS, tag: tagS, istHeute: tagS === heuteS, tagWort: tagWort(tagS, heuteS),
      wahl: arten.map((a) => ({ id: a.id, name: a.name, an: a.tage.includes(tagS), extra: !zaehlt.includes(a) })),
      woche: { ist: inWoche(zaehlt, montag), soll, name: mitZiel.length === 1 ? mitZiel[0].name : "Einheiten" },
      extra: mitZiel.length ? extra.map((a) => ({ name: a.name, anzahl: inWoche([a], montag) })).filter((x) => x.anzahl) : [],
      extraName: mitZiel.length ? extra.map((a) => a.name).join(", ") : "",
      tage7, wochen, eingetragen: !!ersteWoche, schnitt: mitZiel.length === 1 ? wochenSchnitt(mitZiel[0].tage, montag) : null,
      schlaf: schlafStand(daten, heuteS), zeiten: schlafZeiten(daten, heuteS), vergleich: wochenVergleich(daten, heuteS, arten, ersteEinheit), lieferung: lieferung(daten, heuteS),
      bewegung: bewegungStand(daten, heuteS), gewicht: gewichtStand(daten, heuteS),
      fehler: (daten.gesundheit && daten.gesundheit.fehler) || null, unklar: (daten.gesundheit && daten.gesundheit.unklar) || {}
    };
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
    const ordnung = todoOrdnung;
    const todosHeute = sichtbar.filter((t) => t.faellig && t.faellig <= heuteS).sort(ordnung);
    const todosWoche = sichtbar.filter((t) => t.faellig && t.faellig > heuteS && t.faellig <= sonntag).sort(ordnung);
    const todosSpaeter = sichtbar.filter((t) => !t.faellig || t.faellig > sonntag).sort(ordnung);
    const todosOffen = daten.todos.filter((t) => !t.geloescht && !t.erledigtAm).length;

    /* Tagesring: alles, was heute dran ist, Routinen und To-dos */
    const tag = routinenTag(daten.routinen, tageVon, heuteS);
    for (const t of todosHeute) { tag.soll += 1; if (t.erledigtAm) tag.ist += 1; }

    /* Wochenring: geplante Einheiten von Montag bis Sonntag, dazu die To-dos der Woche */
    const woche = routinenWoche(daten.routinen, tageVon, montag);
    const wocheTodos = todoWoche(daten.todos, montag, sonntag);
    woche.soll += wocheTodos.soll;
    woche.ist += wocheTodos.ist;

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
    const ziele = zielListe(daten, heuteS);

    return {
      heute: heuteS, montag, sonntag, routinen, morgen, abend, intervall, intervallHeute, zaehler,
      todosHeute, todosWoche, todosSpaeter, todosOffen, ziele, zieleStart: ziele.filter((x) => x.z.startseite !== false).slice(0, 3),
      ring: { tag, woche }, wochentage, verlauf28, schnitt7, routinenOffen: offenJetzt
    };
  }

  const anteil = (x) => (x.soll ? Math.min(1, x.ist / x.soll) : 0);

  function gruss(name) {
    const wort = { morgen: "Guten Morgen", tag: "Guten Tag", abend: "Guten Abend" }[tageszeit()];
    return name ? wort + ", " + name : wort;
  }

  /* Wie lange ein Zeitpunkt her ist, für die Anzeige des letzten Abgleichs */
  function vorWann(iso) {
    const damals = new Date(iso);
    if (!iso || isNaN(damals)) return "";
    const minuten = Math.floor((uhr() - damals) / 60000);
    if (minuten < 1) return "gerade eben";
    if (minuten < 60) return "vor " + minuten + " Min.";
    const d = berlinZeit(damals), tage = abstand(zuTag(d), zuTag(berlinZeit(uhr())));
    const um = "um " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + " Uhr";
    if (tage <= 0) return um;
    return tage === 1 ? "gestern " + um : "am " + d.getDate() + "." + (d.getMonth() + 1) + ". " + um;
  }

  function neueId() {
    if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  C.logik = {
    zuTag, vonTag, plusTage, abstand, wochentag, wochenStart, jetzt, heute, tageszeit, phase,
    datumLang, datumKurz, wann, tagWort, seitText, erkenneDatum, routineStatus, intervallText, rhythmusText,
    uebersicht, routinenSeite, todoSeite, zieleSeite, visionSeite, wissenSeite, sportSeite, freieEinheit, wissenEintrag, wissenKategorien, wissenArten, erkenneWissen, linkAdresse, artAusLink, zielStand, zielVerlauf, terminText, erkenneZiel, zahlText, leseZahl,
    anteil, gruss, vorWann, uhrText, neueId,
    monatName: (i) => MONATE[i],
    setzeSimulation: (wert) => { simulation = wert === "morgen" || wert === "abend" ? wert : null; },
    simulation: () => simulation,
    setzeUhr: (fn) => { uhr = typeof fn === "function" ? fn : () => new Date(); }
  };
})();
