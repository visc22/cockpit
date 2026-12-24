/* Variante 2 "Fokus": unten liegt fest, was jetzt dran ist, mit einem großen Knopf für den Daumen.
   Darüber die Liste für danach und der Überblick. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;

  /* Reihenfolge für heute: aktueller Block, To-dos, fällige Routinen, abends die Reste vom Morgen.
     Was in der Liste abgehakt wurde, bleibt bis zum nächsten Schritt stehen, damit nichts springt. */
  function schlange(ctx) {
    const liste = [];
    const rein = (e, erledigt) => {
      if (erledigt && !ctx.haelt.includes(e.id)) return;
      e.erledigt = erledigt;
      liste.push(e);
    };
    const ausBlock = (block) => block.schritte.forEach((x, i) => rein({ typ: "routine", id: x.r.id, x, block, nr: i + 1 }, x.st.erledigtHeute));
    ausBlock(ctx.phase === "Morgen" ? ctx.morgen : ctx.abend);
    ctx.todosHeute.forEach((t) => rein({ typ: "todo", id: t.id, t }, !!t.erledigtAm));
    ctx.intervall.filter((x) => x.st.faellig || x.st.erledigtHeute).forEach((x) => rein({ typ: "routine", id: x.r.id, x }, x.st.erledigtHeute));
    if (ctx.phase === "Abend") ausBlock(ctx.morgen);
    const vorn = liste.filter((e) => !ctx.zurueck.includes(e.id));
    const hinten = ctx.zurueck.map((id) => liste.find((e) => e.id === id)).filter(Boolean);
    return vorn.concat(hinten);
  }

  function beschreibung(e, ctx) {
    if (e.typ === "todo") {
      const ueber = e.t.faellig < ctx.heute;
      return { wo: ueber ? "To-do · " + L.seitText(L.abstand(e.t.faellig, ctx.heute)) : "To-do · heute", faellig: ueber, titel: e.t.text, neben: "" };
    }
    const r = e.x.r, st = e.x.st;
    if (e.block) return { wo: e.block.name + " · Schritt " + e.nr + " von " + e.block.gesamt, titel: r.name, neben: r.schritte || "" };
    return { wo: r.bereich + " · " + L.intervallText(r, st), faellig: st.faellig, titel: r.name, neben: L.rhythmusText(r) };
  }

  function titel(name, neben, link) {
    const rechts = !neben ? "" : link
      ? '<a class="titel-neben" href="' + link + '">' + T.esc(neben) + "</a>"
      : '<span class="titel-neben">' + T.esc(neben) + "</span>";
    return '<div class="titel-zeile"><h2 class="titel">' + T.esc(name) + "</h2>" + rechts + "</div>";
  }

  function zielZeile(z) {
    const wert = z.soll ? z.ist / z.soll : 0;
    return '<a class="fziel" href="#/ziele" data-key="z-' + z.id + '"><span class="fziel-kopf"><span class="fziel-name">' + T.esc(z.name) +
      '</span><span class="fziel-zahl">' + T.prozent(wert) + " %</span></span>" + T.balken(wert, "ziel") +
      '<span class="fziel-stand">' + z.ist + " von " + z.soll + " " + T.esc(z.einheit) + "</span></a>";
  }

  function bereichZeile(b) {
    return '<a class="fbereich' + (b.spaeter ? " spaeter" : "") + '" href="#/' + b.id + '" data-key="b-' + b.id + '">' + T.icon(b.id) +
      '<span class="fbereich-name">' + T.esc(b.name) + '</span><span class="fbereich-wert">' +
      (b.spaeter ? "Kommt später" : T.esc(b.zahl + " " + b.wort)) + "</span>" + T.icon("pfeil", "klein") + "</a>";
  }

  function zeichne(ctx) {
    const tag = ctx.ring.tag, woche = ctx.ring.woche;
    const liste = schlange(ctx);
    const jetzt = liste.find((e) => !e.erledigt) || null;
    const danach = liste.filter((e) => e !== jetzt);
    const anderer = ctx.phase === "Morgen" ? ctx.abend : null;
    const andererOffen = anderer && !!ctx.offen[anderer.name];

    const kopf = '<header class="kopf fkopf"><div><p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">' + T.esc(ctx.gruss) + "</h1></div>" +
      '<div class="fkopf-ring">' + T.ring([{ wert: L.anteil(tag), farbe: "tag", r: 42, staerke: 11 }], { label: "Heute " + tag.ist + " von " + tag.soll }) +
      "<span><b>" + tag.ist + "</b>/" + tag.soll + "</span></div></header>" +
      '<div class="fstand"><span class="fstand-wort">Woche</span>' + T.balken(L.anteil(woche), "woche") + '<span class="fstand-zahl">' + T.prozent(L.anteil(woche)) + " %</span></div>";

    /* Danach */
    const zeigeAlle = !!ctx.offen.danach || danach.length <= 4;
    const sichtbar = zeigeAlle ? danach : danach.slice(0, 4);
    const zeilen = sichtbar.map((e) => (e.typ === "todo" ? T.todoZeile(e.t, ctx) : T.routineZeile(e.x, ctx))).join("");
    const danachTeil = '<section class="abschnitt">' + titel("Danach", danach.filter((e) => !e.erledigt).length ? danach.filter((e) => !e.erledigt).length + " offen" : "") +
      '<div class="karte"' + ' data-haelt="1">' +
      (danach.length ? '<div class="zeilen">' + zeilen + "</div>" : '<p class="leer-hinweis">Danach steht für heute nichts mehr an.</p>') +
      (zeigeAlle ? "" : '<button class="mehr-zeigen" type="button" data-aktion="aufklappen" data-id="danach">' + (danach.length - 4) + " weitere zeigen</button>") +
      (anderer && !andererOffen ? T.blockZu(anderer, "heute Abend") : "") + "</div>" +
      (andererOffen ? T.blockKarte(anderer, ctx, { schritte: true }) : "") + "</section>";

    const ausserdem = ctx.zaehler.concat(ctx.intervall.filter((x) => x.st.nie || (x.st.erledigtHeute && !liste.some((e) => e.id === x.r.id))));
    const wocheTeil = '<section class="abschnitt">' + titel("Diese Woche") +
      '<div class="karte">' + T.wochenStreifen(ctx) +
      '<div class="zeilen woche-liste">' + ausserdem.map((x) => T.routineZeile(x, ctx)).join("") +
      ctx.todosWoche.map((t) => T.todoZeile(t, ctx, { wann: true })).join("") + "</div></div></section>";

    const ziele = '<section class="abschnitt">' + titel("Ziele", "Alle", "#/ziele") +
      '<div class="karte fziele">' + ctx.ziele.slice(0, 3).map(zielZeile).join("") + "</div></section>";

    const seiten = '<section class="abschnitt">' + titel("Bereiche") +
      '<div class="karte">' + T.bereiche(ctx).map(bereichZeile).join("") + "</div></section>";

    const haupt = '<div class="v-fokus">' + kopf + '<div class="fokus-spalten"><div>' + danachTeil + wocheTeil + "</div><div>" + ziele + seiten + "</div></div></div>";

    /* Unten: was jetzt dran ist */
    let pult;
    if (jetzt) {
      const b = beschreibung(jetzt, ctx);
      const blockOffen = jetzt.block ? jetzt.block.gesamt - jetzt.block.erledigt : 0;
      pult = '<div class="pult-oben"><span class="pult-wo' + (b.faellig ? " faellig" : "") + '">' + T.esc(b.wo) + "</span>" +
        (blockOffen >= 2 ? '<button class="pult-alle" type="button" data-aktion="block" data-id="' + T.esc(jetzt.block.name) + '">Alle ' + blockOffen + " abschließen</button>" : "") + "</div>" +
        (jetzt.block ? T.segmente(jetzt.block.gesamt, jetzt.block.erledigt) : "") +
        '<div class="pult-text" data-key="pult-' + T.esc(jetzt.id) + '"><h2 class="pult-titel">' + T.esc(b.titel) + "</h2>" +
        (b.neben ? '<p class="pult-neben">' + T.esc(b.neben) + "</p>" : "") + "</div>" +
        '<div class="pult-knoepfe">' +
        '<button class="pult-leise" type="button" data-aktion="fokus-spaeter" data-id="' + T.esc(jetzt.id) + '">Später</button>' +
        '<button class="pult-haupt" type="button" data-aktion="fokus-erledigt" data-typ="' + jetzt.typ + '" data-id="' + T.esc(jetzt.id) + '">' + T.icon("haken") + "Erledigt</button>" +
        '<button class="pult-rund" type="button" data-aktion="eingabe" aria-label="Neues To-do">' + T.icon("plus") + "</button></div>";
    } else {
      const abendOffen = anderer ? anderer.gesamt - anderer.erledigt : 0;
      pult = '<div class="pult-oben"><span class="pult-wo">Für jetzt erledigt</span></div>' +
        '<div class="pult-text" data-key="pult-leer"><h2 class="pult-titel">Alles geschafft</h2><p class="pult-neben">' +
        (abendOffen ? "Heute Abend warten noch " + abendOffen + " Schritte." : "Für heute steht nichts mehr an.") + "</p></div>" +
        '<div class="pult-knoepfe"><button class="pult-haupt" type="button" data-aktion="eingabe">' + T.icon("plus") + "Neues To-do</button></div>";
    }
    const leiste = '<div class="pult' + (jetzt ? "" : " leer") + '"><div class="pult-innen">' + pult + "</div></div>";

    return { haupt, leiste, leisteSeite: "" };
  }

  C.varianten = C.varianten || {};
  C.varianten.fokus = { name: "Fokus", zeichne };
})();
