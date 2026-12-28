/* Sport: oben der Ring mit den Einheiten der Woche, darunter die Auswahl zum Eintragen. Ein Tipp auf "Gym" oder "Fußball" reicht,
   über die Tagesreihe lässt sich für die letzten Tage nachtragen. Gym ist dieselbe Routine wie überall, Fußball zählt nur extra.
   Schlaf, Bewegung und Gewicht kommen vom iPhone über das Daten-Repository. Ohne Daten steht dort "Kommt später". */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;

  const stunden = (min) => Math.floor(min / 60) + ":" + String(Math.round(min) % 60).padStart(2, "0");
  const dauer = (min) => Math.floor(min / 60) + " Std. " + (Math.round(min) % 60) + " Min.";
  const symbol = (name) => (/fu(ß|ss)ball/i.test(name) ? "ball" : /gym|kraft|fitness/i.test(name) ? "hantel" : "sport");
  const mal = (n, wort) => n + "-mal " + wort;

  /* ---------- Auswahl und Tagesreihe ---------- */
  function auswahl(ctx) {
    return '<div class="sp-wahl" role="group" aria-label="' + T.esc("Einheit eintragen, " + ctx.tagWort) + '">' + ctx.wahl.map((w) =>
      '<button type="button" class="sp-knopf' + (w.an ? " an" : "") + (w.extra ? " extra" : "") + (ctx.frisch === w.id ? " frisch" : "") + '" data-aktion="routine" data-id="' + T.esc(w.id) +
      '" data-key="sw-' + T.esc(w.id) + '" aria-pressed="' + w.an + '">' + T.icon(symbol(w.name)) +
      '<span class="sp-worte"><b>' + T.esc(w.name) + "</b><span>" + (w.an ? "eingetragen" : ctx.istHeute ? "heute" : T.esc(/^[GV]/.test(ctx.tagWort) ? ctx.tagWort.toLowerCase() : ctx.tagWort)) + "</span></span>" + T.haken() + "</button>").join("") + "</div>";
  }

  function tagesReihe(ctx) {
    return '<div class="tage" role="group" aria-label="Tag wählen">' + ctx.tage7.map((t) =>
      '<button type="button" class="tag sp-tag' + (t.gewaehlt ? " gew" : "") + (t.istHeute ? " heute" : "") + '" data-aktion="tag-waehlen" data-id="' + t.tag + '" data-key="tag-' + t.tag +
      '" aria-pressed="' + t.gewaehlt + '" aria-label="' + T.esc(t.name + ": " + (t.ziel.concat(t.extra).join(", ") || "nichts eingetragen")) + '">' +
      '<span class="tag-kurz">' + t.kurz + '</span><span class="tag-ring">' + T.ring([{ wert: t.ziel.length ? 1 : 0, farbe: "tag", r: 43, staerke: 11 }], { klasse: "klein" }) + "<span>" + t.nr + "</span></span>" +
      '<span class="sp-extra">' + t.extra.map(() => "<i></i>").join("") + "</span></button>").join("") + "</div>";
  }

  /* ---------- Schlaf ---------- */
  const FEHLER = {
    leer: "Die letzte Lieferung vom iPhone enthielt keinen Schlaf. Meist darf der Kurzbefehl den Schlaf noch nicht lesen.",
    zeiten: "Die letzte Lieferung vom iPhone kam ohne Uhrzeiten an. Im Kurzbefehl fehlt die Uhrzeit bei Start und Ende.",
    laengen: "Die letzte Lieferung vom iPhone passt nicht zusammen. Im Kurzbefehl fehlt eine der Angaben.",
    unlesbar: "Die letzte Lieferung vom iPhone war nicht lesbar."
  };
  const fehlerText = (ctx) => (ctx.fehler ? '<p class="sp-hinweis warn">' + T.esc(FEHLER[ctx.fehler] || FEHLER.unlesbar) + "</p>" : "");

  /* Was neben dem Schlaf in der Lieferung stand, aber nicht zu gebrauchen war */
  const TEILE = { puls: "Puls", atem: "Atmung", schritte: "Schritte", kalorien: "Kalorien" };
  const GRUND = {
    leer: "In der letzten Lieferung stand nichts dazu. Meist darf der Kurzbefehl das noch nicht lesen.",
    stunde: "Es kam nur ein Wert für den ganzen Tag. Im Kurzbefehl muss hier nach Stunde gruppiert werden.",
    unlesbar: "Die letzte Lieferung war nicht lesbar."
  };
  const unklarText = (ctx, felder) => felder.filter((f) => ctx.unklar[f]).map((f) => '<p class="sp-hinweis warn">' + TEILE[f] + ": " + T.esc(GRUND[ctx.unklar[f]] || GRUND.unlesbar) + "</p>").join("");

  /* Vierzehn Tage als Säulen. tage: { tag, kurz, wert, wort, voll, blass }, ziel: { wert, wort } zeichnet eine gestrichelte Linie */
  function saeulenBild(name, tage, klasse, ziel) {
    const oben = Math.max(ziel ? ziel.wert * 1.12 : 1, ...tage.map((t) => t.wert || 0)), hoch = (n) => ((n / oben) * 100).toFixed(1) + "%";
    const worte = tage.filter((t) => t.wert).map((t) => L.datumKurz(t.tag) + " " + t.wort);
    return '<div class="sn-bild' + (ziel ? "" : " ohne-ziel") + (klasse ? " " + klasse : "") + '" role="img" aria-label="' + T.esc(name + " " + worte.join("; ")) + '"><div class="sn-feld">' +
      tage.map((t) => '<span class="sn' + (t.voll ? " voll" : "") + (t.blass ? " blass" : "") + '"' + (t.wert ? ' title="' + T.esc(L.datumKurz(t.tag) + " " + t.wort) + '"' : "") + '><i style="height:' + (t.wert ? hoch(t.wert) : 0) + '"></i></span>').join("") +
      (ziel ? '<span class="sn-ziel" style="bottom:' + hoch(ziel.wert) + '"></span>' : "") + "</div>" +
      (ziel ? '<div class="sn-rand"><span style="bottom:' + hoch(ziel.wert) + '">Ziel<br>' + T.esc(ziel.wort) + "</span></div>" : "") +
      '<div class="sn-tage">' + tage.map((t) => '<span class="' + (t.voll ? "heute" : "") + '">' + t.kurz + "</span>").join("") + "</div></div>";
  }

  /* Kleine Angaben unter einem Bild: Wort, Zahl, darunter meist der Schnitt */
  const schnittText = (n) => (n === null ? "" : "Ø " + L.zahlText(n) + " in 7 Tagen");
  function angaben(liste) {
    const da = liste.filter((x) => x.zahl !== null);
    return da.length ? '<div class="rz-werte sp-werte">' + da.map((x) => '<span class="rz-wert"><span class="rz-wort">' + T.esc(x.wort) + '</span><span class="sp-angabe"><b>' + T.esc(x.zahl) + "</b> " + T.esc(x.einheit) + "</span>" +
      (x.unten ? '<span class="sp-schnitt">' + T.esc(x.unten) + "</span>" : "") + "</span>").join("") + "</div>" : "";
  }
  const zahlOderNichts = (n) => (n === null ? null : L.zahlText(n));

  function phasen(n) {
    const teile = [["tief", "Tief"], ["rem", "REM"], ["leicht", "Leicht"]].filter(([feld]) => n[feld] > 0);
    if (teile.length < 2) return "";
    return '<div class="sp-phasen"><div class="sp-streifen" aria-hidden="true">' + teile.map(([feld]) => '<i class="p-' + feld + '" style="flex-grow:' + n[feld] + '"></i>').join("") + "</div>" +
      '<div class="sp-legende">' + teile.map(([feld, wort]) => '<span class="p-' + feld + '"><i></i>' + wort + " <b>" + stunden(n[feld]) + "</b></span>").join("") + "</div></div>";
  }

  function schlafKarte(ctx) {
    const s = ctx.schlaf;
    if (!s.da) return '<section class="abschnitt" data-key="sp-schlaf">' + T.titel("Schlaf", "Kommt später") + '<div class="karte"><p class="leer-hinweis">Deine Nächte erscheinen hier von selbst, sobald dein iPhone sie schickt.</p>' + fehlerText(ctx) + "</div></section>";
    const n = s.letzte, wann = n.vorTagen === 0 ? "Letzte Nacht" : "Nacht auf " + L.datumKurz(n.tag);
    const kopf = '<div class="verlauf-kopf sp-kopf"><span class="verlauf-zahl">' + Math.floor(n.schlaf / 60) + "<small> Std.</small> " + (n.schlaf % 60) + "<small> Min.</small></span>" +
      '<span class="verlauf-wort"><b>' + T.esc(wann) + "</b>" + (n.von && n.bis ? "<br>" + T.esc(n.von + " bis " + n.bis) : "") + "</span></div>";
    const schnitt = s.schnitt === null ? "Schnitt ab 3 Nächten" : "Ø " + stunden(s.schnitt) + " Std. in 7 Tagen";
    return '<section class="abschnitt" data-key="sp-schlaf">' + T.titel("Schlaf", schnitt) + '<div class="karte sp-karte">' + kopf + phasen(n) +
      saeulenBild("Schlaf der letzten 14 Nächte.", s.naechte.map((x) => ({ tag: x.tag, kurz: x.kurz, wert: x.minuten, wort: x.minuten ? dauer(x.minuten) : "", voll: x.istHeute })), "", { wert: s.ziel, wort: L.zahlText(s.ziel / 60) + " Std." }) +
      angaben([{ wort: "Puls im Schlaf", zahl: zahlOderNichts(s.puls.wert), einheit: "pro Minute", unten: schnittText(s.puls.schnitt === null ? null : Math.round(s.puls.schnitt)) },
        { wort: "Atemzüge", zahl: zahlOderNichts(s.atem.wert), einheit: "pro Minute", unten: schnittText(s.atem.schnitt) }]) +
      (stockt(ctx) || (n.vorTagen > 0 && !ctx.fehler ? '<p class="sp-hinweis">Neuere Nächte kommen, sobald du die Oura-App öffnest und wieder schließt.</p>' : "")) + fehlerText(ctx) + unklarText(ctx, ["puls", "atem"]) + "</div></section>";
  }

  /* Kommt zwei Tage lang nichts Neues, steht das oben beim Schlaf, sonst reicht die leise Zeile am Ende der Seite */
  function stockt(ctx) {
    const l = ctx.lieferung;
    return l && l.vorTagen >= 2 ? '<p class="sp-hinweis warn">Seit ' + l.vorTagen + " Tagen kam nichts Neues vom iPhone. Öffne die Oura-App und schließe sie wieder. Hilft das nicht, starte den Kurzbefehl von Hand.</p>" : "";
  }
  function standZeile(ctx) {
    const wann = ctx.lieferung ? L.vorWann(ctx.lieferung.stand) : "";
    return wann ? '<p class="sp-stand">Zuletzt Neues vom iPhone: ' + T.esc((wann.startsWith("um ") ? "heute " : "") + wann) + "</p>" : "";
  }

  /* ---------- Schlafzeiten: Jeder Balken reicht vom Einschlafen bis zum Aufwachen ---------- */
  function zeitenKarte(ctx) {
    const z = ctx.zeiten;
    if (!z.da) return "";
    const hoch = (m) => (((m - z.oben) / (z.unten - z.oben)) * 100).toFixed(1) + "%", hoehe = (t) => (((t.bis - t.von) / (z.unten - z.oben)) * 100).toFixed(1) + "%";
    const worte = (t) => L.datumKurz(t.tag) + " " + L.uhrText(t.von) + " bis " + L.uhrText(t.bis);
    const bild = '<div class="sn-bild sz-bild" role="img" aria-label="' + T.esc("Schlafzeiten der letzten 14 Nächte. " + z.tage.filter((t) => t.von !== null).map(worte).join("; ")) + '"><div class="sn-feld">' +
      z.linien.map((m) => '<span class="sz-linie" style="top:' + hoch(m) + '"></span>').join("") +
      z.tage.map((t) => '<span class="sz' + (t.istHeute ? " voll" : "") + '"' + (t.von === null ? ">" : ' title="' + T.esc(worte(t)) + '"><i style="top:' + hoch(t.von) + ";height:" + hoehe(t) + '"></i>') + "</span>").join("") + "</div>" +
      '<div class="sn-rand">' + z.linien.map((m) => '<span style="top:' + hoch(m) + '">' + L.uhrText(m).replace(":00", "") + " Uhr</span>").join("") + "</div>" +
      '<div class="sn-tage">' + z.tage.map((t) => '<span class="' + (t.istHeute ? "heute" : "") + '">' + t.kurz + "</span>").join("") + "</div></div>";
    const angabe = (wort, x) => ({ wort, zahl: "Ø " + L.uhrText(x.schnitt), einheit: "Uhr", unten: L.uhrText(x.frueh) + " bis " + L.uhrText(x.spaet) });
    return '<section class="abschnitt" data-key="sp-zeiten">' + T.titel("Schlafzeiten", "7 Tage im Schnitt") + '<div class="karte sp-karte">' + bild + angaben([angabe("Eingeschlafen", z.von), angabe("Aufgewacht", z.bis)]) + "</div></section>";
  }

  /* ---------- Wochenvergleich: nur Zahlen, keine Wertung ---------- */
  function vergleichKarte(ctx) {
    if (!ctx.vergleich.length) return "";
    const zeile = (z) => {
      const d = z.jetzt - z.davor, wie = d > 0 ? "mehr" : "weniger", n = Math.abs(d);
      const [wort, zahl, einheit, davor, diff] = z.art === "schlaf" ? ["Schlaf", "Ø " + stunden(z.jetzt), "Std.", stunden(z.davor), (n >= 60 ? dauer(n) : n + " Min.")]
        : z.art === "schritte" ? ["Schritte", "Ø " + L.zahlText(z.jetzt), "", L.zahlText(z.davor), L.zahlText(n)] : [z.name, z.jetzt + "-mal", "", z.davor + "-mal", n + "-mal"];
      return '<div class="vg"><span class="vg-wort">' + T.esc(wort) + '</span><span class="vg-zahl">' + T.esc(zahl) + (einheit ? " <small>" + einheit + "</small>" : "") + '</span><span class="vg-diff"><b>' + T.esc(d ? diff + " " + wie : "gleich viel") + "</b><br>davor " + T.esc(davor) + "</span></div>";
    };
    return '<section class="abschnitt" data-key="sp-vergleich">' + T.titel("Letzte 7 Tage", "und die 7 davor") + '<div class="karte sp-karte vg-karte">' + ctx.vergleich.map(zeile).join("") + "</div></section>";
  }

  /* ---------- Bewegung: Schritte und Kalorien ---------- */
  function bewegungKarte(ctx) {
    const b = ctx.bewegung, hinweise = unklarText(ctx, ["schritte", "kalorien"]);
    if (!b.da) return '<section class="abschnitt" data-key="sp-bewegung">' + T.titel("Bewegung", "Kommt später") + '<div class="karte"><p class="leer-hinweis">Schritte und Kalorien erscheinen hier, sobald dein Kurzbefehl sie mitschickt.</p>' + hinweise + "</div></section>";
    const l = b.letzter, mitSchritten = l.schritte !== null, wort = (n) => L.zahlText(n) + " Schritte";
    const kopf = '<div class="verlauf-kopf sp-kopf"><span class="verlauf-zahl">' + L.zahlText(mitSchritten ? l.schritte : l.kalorien) + "<small> " + (mitSchritten ? "Schritte" : "kcal") + '</small></span><span class="verlauf-wort"><b>' + T.esc(L.tagWort(l.tag, ctx.heute)) + "</b>" + (l.laeuft ? "<br>bis zur letzten Lieferung" : "") + "</span></div>";
    const bild = b.tage.some((t) => t.schritte) ? saeulenBild("Schritte der letzten 14 Tage.", b.tage.map((t) => ({ tag: t.tag, kurz: t.kurz, wert: t.schritte, wort: t.schritte ? wort(t.schritte) + (t.laeuft ? ", Tag läuft noch" : "") : "", voll: t.gross, blass: t.laeuft })), "b-schritte") : "";
    return '<section class="abschnitt" data-key="sp-bewegung">' + T.titel("Bewegung", b.schnitt === null ? "" : "Ø " + L.zahlText(b.schnitt) + " in 7 Tagen") + '<div class="karte sp-karte">' + kopf + bild +
      (mitSchritten ? angaben([{ wort: "Durch Bewegung verbrannt", zahl: zahlOderNichts(l.kalorien), einheit: "kcal", unten: schnittText(b.schnittKalorien) }]) : "") +
      (l.vorTagen > 1 && !stockt(ctx) ? '<p class="sp-hinweis">Neuere Tage kommen, sobald du die Oura-App öffnest und wieder schließt.</p>' : "") + hinweise + "</div></section>";
  }

  /* ---------- Training: acht Wochen ---------- */
  function trainingKarte(ctx) {
    const w = ctx.woche;
    if (!ctx.eingetragen) return '<section class="abschnitt" data-key="sp-training">' + T.titel("Training") + '<div class="karte"><p class="leer-hinweis">Noch keine Einheit eingetragen. Ein Tipp auf „' + T.esc(ctx.wahl[0].name) + "“ reicht.</p></div></section>";
    const hoch = Math.max(w.soll, ...ctx.wochen.map((x) => x.ist)), mitExtra = ctx.wochen.some((x) => x.extra);
    const saeulen = ctx.wochen.map((x) => {
      let kloetze = "";
      for (let i = hoch; i >= 1; i--) kloetze += '<i class="' + (x.davor ? "leer" : i <= x.ist ? "an" : i <= w.soll ? "offen" : "leer") + '"></i>';
      const d = L.vonTag(x.start), worte = "Woche ab " + d.getDate() + "." + (d.getMonth() + 1) + ".: " + (x.davor ? "keine Angabe" : mal(x.ist, w.name) + (x.extra ? ", " + mal(x.extra, ctx.extraName) : ""));
      return '<div class="sw' + (x.jetzt ? " jetzt" : "") + '" title="' + T.esc(worte) + '">' + (mitExtra ? '<span class="sw-extra">' + "<i></i>".repeat(Math.min(3, x.extra)) + "</span>" : "") +
        '<span class="sw-turm">' + kloetze + '</span><span class="sw-name">' + d.getDate() + "." + (d.getMonth() + 1) + ".</span></div>";
    }).join("");
    const worte = ctx.wochen.filter((x) => !x.davor).map((x) => { const d = L.vonTag(x.start); return "ab " + d.getDate() + "." + (d.getMonth() + 1) + ". " + mal(x.ist, w.name) + (x.extra ? " und " + mal(x.extra, ctx.extraName) : ""); }).join("; ");
    const legende = '<div class="sp-legende"><span class="l-gym"><i></i>' + T.esc(w.name) + "</span>" + (mitExtra ? '<span class="l-extra"><i></i>' + T.esc(ctx.extraName) + ", zählt extra</span>" : "") + "</div>";
    return '<section class="abschnitt" data-key="sp-training">' + T.titel("Training", ctx.schnitt === null ? "8 Wochen" : "Ø " + L.zahlText(Math.round(ctx.schnitt * 10) / 10) + " pro Woche") +
      '<div class="karte sp-karte"><div class="sw-bild" role="img" aria-label="' + T.esc("Einheiten pro Woche: " + worte) + '">' + saeulen + "</div>" + legende + "</div></section>";
  }

  /* ---------- Gewicht ---------- */
  function gewichtKarte(ctx) {
    const g = ctx.gewicht;
    if (!g.da) return '<section class="abschnitt" data-key="sp-gewicht">' + T.titel("Gewicht", "Kommt später") + '<div class="karte"><p class="leer-hinweis">Erscheint, sobald in Apple Health ein Gewicht steht und dein iPhone es schickt.</p></div></section>';
    const wort = g.unterschied === null ? "" : (g.unterschied === 0 ? "gleich wie" : L.zahlText(Math.abs(g.unterschied)) + " kg " + (g.unterschied < 0 ? "weniger" : "mehr") + " als") + " vor " + g.damalsVor + " Wochen";
    const werte = [["BMI", g.bmi === null ? null : L.zahlText(g.bmi)], ["Körperfett", g.fett === null ? null : L.zahlText(Math.round(g.fett * 10) / 10) + " %"]].filter((x) => x[1] !== null);
    return '<section class="abschnitt" data-key="sp-gewicht">' + T.titel("Gewicht", g.werte.length > 1 ? "seit " + L.datumKurz(g.start).split(", ")[1] : "") + '<div class="karte sp-karte zk f-ziel">' +
      '<div class="verlauf-kopf"><span class="verlauf-zahl">' + L.zahlText(Math.round(g.wert * 10) / 10) + '<small> kg</small></span><span class="verlauf-wort"><b>' + T.esc(L.tagWort(g.tag, ctx.heute)) + "</b>" + (wort ? "<br>" + T.esc(wort) : "") + "</span></div>" +
      (g.werte.length > 1 ? '<span class="zk-kurve">' + T.kurve(g.werte, undefined, g.lagen) + "</span>" : "") +
      (werte.length ? '<span class="rz-werte sp-werte">' + werte.map(([w, t]) => '<span class="rz-wert"><span class="rz-wort">' + w + '</span><span class="rz-zahl">' + T.esc(t) + "</span></span>").join("") + "</span>" : "") + "</div></section>";
  }

  /* ---------- Seite ---------- */
  function zeichne(ctx) {
    const w = ctx.woche, s = ctx.schlaf, nachtrag = !ctx.istHeute, mitSchlaf = s.schnitt !== null;
    const kopf = '<header class="kopf rkopf"><a class="rund-knopf rkopf-zurueck" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a>" +
      '<p class="kopf-datum' + (nachtrag ? " nachtrag" : "") + '">' + (nachtrag ? "Nachtragen für " : "") + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">Sport</h1></header>';

    const ringe = [{ wert: w.soll ? w.ist / w.soll : w.ist ? 1 : 0, farbe: "tag", r: 41.5, staerke: 8 }];
    if (mitSchlaf) ringe.push({ wert: s.schnitt / s.ziel, farbe: "woche", r: 31, staerke: 4.5 });
    /* Fußball steht bewusst nicht in der Legende: Eine neue Zeile würde die Knöpfe unter dem Finger verschieben */
    const held = '<section class="held"><div class="held-ring">' +
      T.ring(ringe, { skala: true, label: "Diese Woche " + (w.soll ? w.ist + " von " + w.soll + " " + w.name : w.ist + " Einheiten") + ctx.extra.map((x) => ", dazu " + mal(x.anzahl, x.name)).join("") + (mitSchlaf ? ", Schlaf im Schnitt " + dauer(s.schnitt) : "") }) +
      '<div class="held-mitte"><span class="held-zahl">' + w.ist + '</span><span class="held-von">' + (w.soll ? "von " + w.soll : "diese Woche") + "</span></div></div>" +
      (w.soll || mitSchlaf ? '<div class="held-legende">' + (w.soll ? '<span class="legende f-tag"><i></i>' + T.esc(w.name) + " <b>" + w.ist + " von " + w.soll + "</b></span>" : "") + (mitSchlaf ? '<span class="legende f-woche"><i></i>Schlaf Ø <b>' + stunden(s.schnitt) + " Std.</b></span>" : "") + "</div>" : "") +
      tagesReihe(ctx) + auswahl(ctx) + "</section>";

    /* Was schon Daten hat, steht oben */
    const karten = [[schlafKarte(ctx), s.da], [vergleichKarte(ctx), true], [zeitenKarte(ctx), true], [bewegungKarte(ctx), ctx.bewegung.da], [trainingKarte(ctx), true], [gewichtKarte(ctx), ctx.gewicht.da]].sort((a, b) => b[1] - a[1]).map((k) => k[0]);
    const haupt = '<div class="v-ring s-sport" data-key="seite-sport"><div class="ring-links">' + kopf + held + '</div><div class="ring-rechts">' + karten.join("") + standZeile(ctx) + "</div></div>";
    return { haupt, leiste: '<a class="zurueck-unten" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>" };
  }

  C.sport = { zeichne };
})();
