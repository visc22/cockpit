/* To-dos-Seite: großer Ring für heute, darunter alle To-dos nach Zeit: heute, diese Woche, später, ohne Datum.
   Abgehakt wird mit einem Tipp, die drei Punkte ändern oder verschieben. Neues kommt unten in die Zeile. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;

  /* Die Woche von Montag bis Sonntag: Ring für den Anteil des Erledigten, darunter ein Punkt je offenem To-do */
  function wochenReihe(ctx) {
    const worte = ctx.tage.filter((t) => t.offen).map((t) => t.kurz + " " + t.offen).join(", ");
    return '<div class="tage" role="img" aria-label="Offene To-dos in dieser Woche: ' + (worte || "keine") + '">' + ctx.tage.map((t) => {
      const gesamt = t.offen + t.erledigt;
      let punkte = "";
      for (let i = 0; i < Math.min(3, t.offen); i++) punkte += "<i></i>";
      return '<span class="tag fest' + (t.istHeute ? " gew heute" : "") + (t.vorbei ? " vorbei" : "") + '" data-key="tag-' + t.tag + '">' +
        '<span class="tag-kurz">' + t.kurz + "</span>" +
        '<span class="tag-ring">' + T.ring([{ wert: gesamt ? t.erledigt / gesamt : 0, farbe: "tag", r: 43, staerke: 11 }], { klasse: "klein" }) + "<span>" + t.nr + "</span></span>" +
        '<span class="tag-punkte">' + punkte + (t.offen > 3 ? "<b>+</b>" : "") + "</span></span>";
    }).join("") + "</div>";
  }

  function abschnitt(name, neben, zeilen) {
    return '<section class="abschnitt">' + T.titel(name, neben) + '<div class="karte"><div class="zeilen">' + zeilen + "</div></div></section>";
  }

  /* Erledigtes der letzten zwei Wochen: Ein Tipp macht es wieder offen */
  function erledigtZeile(t, ctx) {
    const n = L.abstand(t.erledigtAm, ctx.heute);
    return T.zeile({
      key: "t-" + t.id, id: t.id, aktion: "todo", an: true, titel: t.text,
      neben: n === 1 ? "gestern erledigt" : "am " + L.datumKurz(t.erledigtAm) + " erledigt"
    });
  }

  function zeichne(ctx) {
    const tag = ctx.ring.tag, woche = ctx.ring.woche, l = ctx.listen;
    const offenIn = (liste) => { const n = liste.filter((t) => !t.erledigtAm).length; return n ? n + " offen" : "erledigt"; };

    const kopf = '<header class="kopf rkopf"><a class="rund-knopf rkopf-zurueck" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a>" +
      '<p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">To-dos</h1></header>';

    const held = '<section class="held">' +
      '<div class="held-ring">' +
      T.ring([
        { wert: L.anteil(tag), farbe: "tag", r: 41.5, staerke: 8 },
        { wert: L.anteil(woche), farbe: "woche", r: 31, staerke: 4.5 }
      ], { skala: true, label: "Heute " + tag.ist + " von " + tag.soll + " To-dos erledigt, Woche " + woche.ist + " von " + woche.soll }) +
      '<div class="held-mitte"><span class="held-zahl">' + tag.ist + '</span><span class="held-von">' + (tag.soll ? "von " + tag.soll : "heute fällig") + "</span></div></div>" +
      '<div class="held-legende">' +
      '<span class="legende f-tag"><i></i>Heute <b>' + (tag.soll ? tag.ist + " von " + tag.soll : "nichts fällig") + "</b></span>" +
      '<span class="legende f-woche"><i></i>Woche <b>' + (woche.soll ? woche.ist + " von " + woche.soll : "nichts fällig") + "</b></span></div>" +
      wochenReihe(ctx) + "</section>";

    const gesamt = l.heute.length + l.woche.length + l.spaeter.length + l.ohne.length;
    let listen = "";
    if (!gesamt) {
      listen += '<section class="abschnitt">' + T.titel("Heute") + '<div class="karte"><p class="leer-hinweis">' +
        (l.erledigt.length ? "Alles erledigt. Neues kommt unten in die Zeile." : "Noch kein To-do. Tippe unten eine Zeile ein, zum Beispiel: Freitag Reifen wechseln.") + "</p></div></section>";
    } else {
      listen += '<section class="abschnitt">' + T.titel("Heute", l.heute.length ? (ctx.ueberfaellig ? ctx.ueberfaellig + " überfällig" : offenIn(l.heute)) : "") +
        '<div class="karte">' + (l.heute.length
          ? '<div class="zeilen">' + l.heute.map((t) => T.todoZeile(t, ctx)).join("") + "</div>"
          : '<p class="leer-hinweis">Für heute steht nichts an.</p>') + "</div></section>";
      if (l.woche.length) listen += abschnitt("Diese Woche", offenIn(l.woche), l.woche.map((t) => T.todoZeile(t, ctx, { wann: true })).join(""));
      if (l.spaeter.length) listen += abschnitt("Später", offenIn(l.spaeter), l.spaeter.map((t) => T.todoZeile(t, ctx, { wann: true })).join(""));
      if (l.ohne.length) listen += abschnitt("Ohne Datum", offenIn(l.ohne), l.ohne.map((t) => T.todoZeile(t, ctx)).join(""));
    }

    /* Erledigtes ist zugeklappt, damit die Seite kurz bleibt */
    let erledigt = "";
    if (l.erledigt.length) {
      const offen = !!ctx.offen.erledigt;
      erledigt = '<section class="abschnitt">' + T.titel("Erledigt", "letzte 14 Tage") + '<div class="karte">' +
        '<button class="aufklapper' + (offen ? " offen" : "") + '" type="button" data-aktion="aufklappen" data-id="erledigt" aria-expanded="' + (offen ? "true" : "false") + '">' +
        '<span class="aufklapper-text"><span class="aufklapper-titel">' + l.erledigt.length + (l.erledigt.length === 1 ? " To-do erledigt" : " To-dos erledigt") + "</span>" +
        '<span class="aufklapper-neben">' + (offen ? "Ein Tipp macht es wieder offen" : "Antippen zum Ansehen") + "</span></span>" + T.icon("runter") + "</button>" +
        (offen ? '<div class="zeilen erledigt-liste">' + l.erledigt.map((t) => erledigtZeile(t, ctx)).join("") + "</div>" : "") +
        "</div></section>";
    }

    const haupt = '<div class="v-ring s-todos" data-key="seite-todos">' +
      '<div class="ring-links">' + kopf + held + "</div>" +
      '<div class="ring-rechts">' + listen + erledigt + "</div></div>";

    /* Unten für den Daumen: links zurück zur Startseite, daneben die Zeile für ein neues To-do */
    const leiste = '<a class="zurueck-unten" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>";

    return { haupt, leiste };
  }

  C.todos = { zeichne };
})();
