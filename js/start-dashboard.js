/* Variante 3 "Dashboard": dichtes Raster aus Kacheln mit Diagrammen, unten eine Leiste zu den Seiten. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;
  const HAKEN = '<span class="haken" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.8 12.7l3.5 3.5 7-7.7"/></svg></span>';

  const kopfzeile = (name, rechts) => '<div class="dk-kopf"><h2 class="dk-titel">' + T.esc(name) + "</h2>" + (rechts || "") + "</div>";

  function gruppe(name, ist, soll, farbe) {
    return '<div class="dgruppe"><span class="dgruppe-kopf"><span>' + T.esc(name) + "</span><b>" + (soll ? ist + "/" + soll : "–") + "</b></span>" +
      T.balken(soll ? ist / soll : 0, farbe) + "</div>";
  }

  function pille(x, ctx) {
    const an = x.st.erledigtHeute;
    return '<button class="pille' + (an ? " an" : "") + (ctx.frisch === x.r.id ? " frisch" : "") + '" type="button" data-aktion="routine" data-id="' + T.esc(x.r.id) +
      '" data-key="p-' + T.esc(x.r.id) + '" aria-pressed="' + (an ? "true" : "false") + '">' + HAKEN + "<span>" + T.esc(x.r.name) + "</span></button>";
  }

  function blockKachel(block, ctx) {
    const fertig = block.erledigt >= block.gesamt;
    return '<section class="dk breit dblock' + (fertig ? " fertig" : "") + '" data-key="db-' + T.esc(block.name) + '">' +
      kopfzeile(block.name + " · " + (fertig ? "abgeschlossen" : block.erledigt + " von " + block.gesamt),
        fertig ? "" : '<button class="knopf leise klein" type="button" data-aktion="block" data-id="' + T.esc(block.name) + '">Alle abschließen</button>') +
      T.segmente(block.gesamt, block.erledigt) +
      '<div class="pillen">' + block.schritte.map((x) => pille(x, ctx)).join("") + "</div></section>";
  }

  function intervallZeile(x, ctx) {
    const r = x.r, st = x.st;
    const seit = st.erledigtHeute ? 0 : st.tageSeit;
    const wert = seit === null ? 0 : Math.min(1, seit / r.anzahl);
    return '<div class="zeile dint' + (st.erledigtHeute ? " an" : "") + (ctx.frisch === r.id ? " frisch" : "") + '" data-key="i-' + T.esc(r.id) + '">' +
      '<button class="zeile-haupt" type="button" data-aktion="routine" data-id="' + T.esc(r.id) + '" aria-pressed="' + (st.erledigtHeute ? "true" : "false") + '">' + HAKEN +
      '<span class="zeile-text"><span class="zeile-titel">' + T.esc(r.name) + "</span>" +
      '<span class="dint-balken' + (st.faellig ? " faellig" : "") + '"><i style="width:' + (wert * 100).toFixed(1) + '%"></i></span>' +
      '<span class="zeile-neben' + (st.faellig ? " faellig" : "") + '">' + T.esc(L.intervallText(r, st)) + "</span></span>" +
      '<span class="dint-tage"><b>' + (seit === null ? "–" : seit) + "</b>/" + r.anzahl + " T.</span></button></div>";
  }

  function zaehlerKachel(x, ctx) {
    const r = x.r, st = x.st;
    return '<button class="dk dzaehler' + (st.erledigtHeute ? " an" : "") + (ctx.frisch === r.id ? " frisch" : "") + '" type="button" data-aktion="routine" data-id="' + T.esc(r.id) +
      '" data-key="dz-' + T.esc(r.id) + '" aria-pressed="' + (st.erledigtHeute ? "true" : "false") + '">' +
      '<span class="dk-titel">' + T.esc(r.name) + "</span>" +
      '<span class="dzahl"><b>' + st.anzahl + "</b><span>von " + st.ziel + "</span></span>" + T.segmente(st.ziel, st.anzahl, "woche") +
      '<span class="dzaehler-fuss"><span class="haken eigen" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.8 12.7l3.5 3.5 7-7.7"/></svg></span>' +
      (st.erledigtHeute ? "Heute eingetragen" : "Heute eintragen") + "</span></button>";
  }

  function saeulen(ctx) {
    const buchstaben = ["M", "D", "M", "D", "F", "S", "S"];
    return '<div class="dsaeulen" role="img" aria-label="Erledigte Routinen pro Tag in dieser Woche">' + ctx.wochentage.map((t, i) => {
      const hoehe = t.anteil === null ? 0 : Math.max(6, Math.round(t.anteil * 100));
      return '<span class="dsaeule' + (t.istHeute ? " heute" : "") + (t.zukunft ? " zukunft" : "") + '"><span><i style="height:' + hoehe + '%"></i></span><em>' + buchstaben[i] + "</em></span>";
    }).join("") + "</div>";
  }

  function waerme(ctx) {
    return '<div class="dwaerme" role="img" aria-label="Erledigte Routinen pro Tag in den letzten vier Wochen">' + ctx.verlauf28.map((t) => {
      const stufe = t.anteil === null ? "zukunft" : "s" + Math.min(4, Math.floor(t.anteil * 4.999));
      return '<i class="' + stufe + (t.istHeute ? " heute" : "") + '"></i>';
    }).join("") + "</div>";
  }

  function zielZeile(z) {
    const wert = z.soll ? z.ist / z.soll : 0;
    return '<a class="dziel" href="#/ziele" data-key="z-' + z.id + '"><span class="dziel-text"><span class="dziel-name">' + T.esc(z.name) + "</span>" +
      '<span class="dziel-stand">' + z.ist + " von " + z.soll + " " + T.esc(z.einheit) + "</span></span>" +
      '<span class="dziel-kurve">' + T.kurve(z.verlauf || [z.ist], z.soll) + '</span><span class="dziel-zahl">' + T.prozent(wert) + " %</span></a>";
  }

  function tabs(aktiv) {
    const tab = (id, name, ziel) => '<a class="tab' + (aktiv === id ? " an" : "") + '" href="' + ziel + '"' + (aktiv === id ? ' aria-current="page"' : "") + ">" + T.icon(id) + "<span>" + name + "</span></a>";
    return '<nav class="tabs" aria-label="Seiten"><div class="tabs-innen">' + tab("start", "Start", "#/") + tab("routinen", "Routinen", "#/routinen") +
      '<button class="tab-plus" type="button" data-aktion="eingabe" aria-label="Neues To-do">' + T.icon("plus") + "</button>" +
      tab("todos", "To-dos", "#/todos") + tab("ziele", "Ziele", "#/ziele") + "</div></nav>";
  }

  function zeichne(ctx, seite) {
    const tag = ctx.ring.tag, woche = ctx.ring.woche;
    const aktiv = ctx.phase === "Morgen" ? ctx.morgen : ctx.abend;
    const anderer = ctx.phase === "Morgen" ? ctx.abend : ctx.morgen;
    const andererOffen = !!ctx.offen[anderer.name];
    const faellige = ctx.intervall.filter((x) => x.st.faellig || x.st.erledigtHeute);
    const todosErledigt = ctx.todosHeute.filter((t) => t.erledigtAm).length;

    const heute = '<section class="dk breit dheute">' +
      '<div class="dheute-ring">' + T.ring([{ wert: L.anteil(tag), farbe: "tag", r: 43, staerke: 9 }], { label: "Heute " + tag.ist + " von " + tag.soll + " erledigt" }) +
      '<span class="dheute-zahl"><b>' + tag.ist + "</b><span>von " + tag.soll + "</span></span></div>" +
      '<div class="dheute-gruppen">' +
      gruppe("Morgen", ctx.morgen.erledigt, ctx.morgen.gesamt, "tag") +
      gruppe("To-dos", todosErledigt, ctx.todosHeute.length, "tag") +
      gruppe("Fällig", faellige.filter((x) => x.st.erledigtHeute).length, faellige.length, "tag") +
      gruppe("Abend", ctx.abend.erledigt, ctx.abend.gesamt, "tag") + "</div></section>";

    const wocheKachel = '<section class="dk">' + kopfzeile("Woche") + saeulen(ctx) +
      '<p class="dk-fuss">Ø ' + T.prozent(ctx.schnitt7) + " % in 7 Tagen</p></section>";

    const ringKachel = '<section class="dk dring">' + kopfzeile("Wochenring") +
      '<div class="dring-ring">' + T.ring([{ wert: L.anteil(woche), farbe: "woche", r: 42, staerke: 10 }], { label: "Woche " + T.prozent(L.anteil(woche)) + " Prozent" }) +
      "<span><b>" + T.prozent(L.anteil(woche)) + "</b> %</span></div>" +
      '<p class="dk-fuss">' + woche.ist + " von " + woche.soll + " Einheiten</p></section>";

    const todoListe = ctx.todosHeute.concat(ctx.todosWoche);
    const zeigeAlle = !!ctx.offen.dtodos || todoListe.length <= 4;
    const todos = '<section class="dk breit dliste">' +
      kopfzeile("To-dos", '<a class="dk-link" href="#/todos">Alle ' + ctx.todosOffen + "</a>") +
      (todoListe.length
        ? '<div class="zeilen">' + (zeigeAlle ? todoListe : todoListe.slice(0, 4)).map((t) => T.todoZeile(t, ctx, { wann: true })).join("") + "</div>" +
          (zeigeAlle ? "" : '<button class="mehr-zeigen" type="button" data-aktion="aufklappen" data-id="dtodos">' + (todoListe.length - 4) + " weitere zeigen</button>")
        : '<p class="leer-hinweis">Für diese Woche steht kein To-do an.</p>') + "</section>";

    const bald = ctx.intervall.filter((x) => x.st.faellig || x.st.nie || x.st.erledigtHeute || (x.st.inTagen !== null && x.st.inTagen <= 7));
    const faellig = '<section class="dk breit dliste">' +
      kopfzeile("Fällig und bald fällig", '<a class="dk-link" href="#/routinen">Alle</a>') +
      '<div class="zeilen">' + bald.map((x) => intervallZeile(x, ctx)).join("") + "</div></section>";

    const waermeKachel = '<section class="dk">' + kopfzeile("4 Wochen") + waerme(ctx) + '<p class="dk-fuss">Routinen pro Tag</p></section>';

    const ziele = '<section class="dk breit dliste">' + kopfzeile("Ziele", '<a class="dk-link" href="#/ziele">Alle</a>') +
      '<div class="dziele">' + ctx.ziele.slice(0, 3).map(zielZeile).join("") + "</div></section>";

    const spaeter = T.bereiche(ctx).filter((b) => b.spaeter).map((b) =>
      '<a class="dspaeter" href="#/' + b.id + '" data-key="s-' + b.id + '">' + T.icon(b.id) + "<span>" + T.esc(b.name) + "</span><small>Kommt später</small></a>").join("");

    const haupt = '<div class="v-dash">' +
      '<header class="kopf dkopf"><h1 class="kopf-gruss">' + T.esc(ctx.gruss) + '</h1><p class="kopf-datum">' + T.esc(L.datumKurz(ctx.heute)) + "</p></header>" +
      '<div class="dgitter">' + heute + blockKachel(aktiv, ctx) + wocheKachel + ringKachel + todos + faellig +
      ctx.zaehler.map((x) => zaehlerKachel(x, ctx)).join("") + waermeKachel + ziele +
      (andererOffen ? blockKachel(anderer, ctx)
        : '<section class="dk breit dliste dzu" data-key="dzu">' + T.blockZu(anderer, ctx.phase === "Morgen" ? "heute Abend" : "") + "</section>") +
      '<div class="dspaeter-reihe breit">' + spaeter + "</div></div></div>";

    return { haupt, leiste: tabs("start"), leisteSeite: tabs(seite) };
  }

  C.varianten = C.varianten || {};
  C.varianten.dashboard = { name: "Dashboard", zeichne };
})();
