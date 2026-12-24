/* Variante 1 "Ring": ein großer Tagesring als Mittelpunkt, darunter der fällige Block. Ruhig, viel Luft. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;

  function titel(name, neben, link) {
    const rechts = !neben ? "" : link
      ? '<a class="titel-neben" href="' + link + '">' + T.esc(neben) + "</a>"
      : '<span class="titel-neben">' + T.esc(neben) + "</span>";
    return '<div class="titel-zeile"><h2 class="titel">' + T.esc(name) + "</h2>" + rechts + "</div>";
  }

  function zielZeile(z) {
    const wert = z.soll ? z.ist / z.soll : 0;
    return '<a class="ziel" href="#/ziele" data-key="z-' + z.id + '">' +
      '<span class="ziel-ring">' + T.ring([{ wert, farbe: "ziel", r: 43, staerke: 10 }], { label: T.prozent(wert) + " Prozent" }) + "<span>" + T.prozent(wert) + "</span></span>" +
      '<span class="ziel-text"><span class="ziel-name">' + T.esc(z.name) + "</span>" +
      '<span class="ziel-stand">' + z.ist + " von " + z.soll + " " + T.esc(z.einheit) + "</span>" +
      '<span class="ziel-schritt">Nächster Schritt: ' + T.esc(z.schritt) + "</span></span>" + T.icon("pfeil") + "</a>";
  }

  function zeichne(ctx) {
    const tag = ctx.ring.tag, woche = ctx.ring.woche;
    const aktiv = ctx.phase === "Morgen" ? ctx.morgen : ctx.abend;
    const anderer = ctx.phase === "Morgen" ? ctx.abend : ctx.morgen;
    const andererOffen = !!ctx.offen[anderer.name];

    const held = '<section class="held">' +
      '<div class="held-ring">' +
      T.ring([
        { wert: L.anteil(tag), farbe: "tag", r: 41.5, staerke: 8 },
        { wert: L.anteil(woche), farbe: "woche", r: 31, staerke: 4.5 }
      ], { skala: true, label: "Heute " + tag.ist + " von " + tag.soll + " erledigt, Woche " + T.prozent(L.anteil(woche)) + " Prozent" }) +
      '<div class="held-mitte"><span class="held-zahl">' + tag.ist + '</span><span class="held-von">von ' + tag.soll + "</span></div></div>" +
      '<div class="held-legende">' +
      '<span class="legende f-tag"><i></i>Heute <b>' + tag.ist + " von " + tag.soll + "</b></span>" +
      '<span class="legende f-woche"><i></i>Woche <b>' + T.prozent(L.anteil(woche)) + " %</b></span></div></section>";

    /* Heute: höchstens drei, der Rest einen Tipp entfernt */
    const alleHeute = ctx.todosHeute;
    const zeigeAlle = !!ctx.offen.heute || alleHeute.length <= 3;
    const heuteListe = zeigeAlle ? alleHeute : alleHeute.slice(0, 3);
    const offenHeute = alleHeute.filter((t) => !t.erledigtAm).length;
    const heute = '<section class="abschnitt">' + titel("Heute", offenHeute ? offenHeute + " offen" : "") +
      '<div class="karte">' +
      (alleHeute.length
        ? '<div class="zeilen">' + heuteListe.map((t) => T.todoZeile(t, ctx)).join("") + "</div>" +
          (zeigeAlle ? "" : '<button class="mehr-zeigen" type="button" data-aktion="aufklappen" data-id="heute">' + (alleHeute.length - 3) + " weitere zeigen</button>")
        : '<p class="leer-hinweis">Für heute steht kein To-do an.</p>') +
      "</div></section>";

    const wocheTeil = '<section class="abschnitt">' + titel("Diese Woche") +
      '<div class="karte">' + T.wochenStreifen(ctx) +
      (ctx.todosWoche.length ? '<div class="zeilen woche-liste">' + ctx.todosWoche.map((t) => T.todoZeile(t, ctx, { wann: true })).join("") + "</div>" : "") +
      "</div></section>";

    const routinenZeilen = ctx.intervallHeute.concat(ctx.zaehler).map((x) => T.routineZeile(x, ctx)).join("");
    const routinen = '<section class="abschnitt">' + titel("Routinen", "Alle", "#/routinen") +
      '<div class="karte"><div class="zeilen">' + routinenZeilen + "</div>" +
      (andererOffen ? "" : T.blockZu(anderer, ctx.phase === "Morgen" ? "heute Abend" : "")) + "</div>" +
      (andererOffen ? T.blockKarte(anderer, ctx, { schritte: true }) : "") + "</section>";

    const ziele = '<section class="abschnitt">' + titel("Ziele", "Alle", "#/ziele") +
      '<div class="karte">' + ctx.ziele.slice(0, 3).map(zielZeile).join("") + "</div></section>";

    const seiten = '<section class="abschnitt">' + titel("Bereiche") +
      '<div class="kacheln">' + T.bereiche(ctx).map(T.kachel).join("") + "</div></section>";

    const haupt = '<div class="v-ring">' +
      '<div class="ring-links"><header class="kopf"><p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">' + T.esc(ctx.gruss) + "</h1></header>" + held + "</div>" +
      '<div class="ring-rechts">' +
      '<section class="abschnitt jetzt-dran">' + titel("Jetzt dran") + T.blockKarte(aktiv, ctx, { schritte: true }) + "</section>" +
      heute + wocheTeil + routinen + ziele + seiten +
      "</div></div>";

    return { haupt, leiste: "", leisteSeite: "" };
  }

  C.varianten = C.varianten || {};
  C.varianten.ring = { name: "Ring", zeichne };
})();
