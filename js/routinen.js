/* Routinen-Seite: großer Ring für den gewählten Tag, darunter alle Routinen nach Block.
   Abgehakt wird mit einem Tipp. Über die Tagesreihe lässt sich für die letzten Tage nachtragen. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;

  const komma = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  const vor = (n) => (n === null ? "–" : n <= 0 ? "heute" : n === 1 ? "gestern" : "vor " + n + " Tagen");

  /* Die letzten sieben Tage als Punkte, der gewählte Tag ist umrandet */
  function punkte(x, ctx) {
    const an = x.punkte.filter(Boolean).length;
    return '<span class="punkte" role="img" aria-label="' + an + ' von 7 Tagen">' +
      x.punkte.map((p, i) => '<i class="' + (p ? "an" : "") + (ctx.tage7[i].gewaehlt ? " gew" : "") + '"></i>').join("") + "</span>";
  }

  /* Tägliche Routine: Haken, Name, rechts die sieben Punkte */
  function tagesZeile(x, ctx) {
    return T.zeile({
      key: "r-" + x.r.id, id: x.r.id, aktion: "routine", an: x.an, frisch: ctx.frisch === x.r.id,
      titel: x.r.name, neben: x.r.schritte, rechts: punkte(x, ctx)
    });
  }

  /* Drei kleine Angaben nebeneinander: Zuletzt, Ziel, Schnitt */
  function werte(liste) {
    return '<span class="rz-werte">' + liste.map((w) =>
      '<span class="rz-wert"><span class="rz-wort">' + w.wort + '</span><span class="rz-zahl' + (w.leise ? " leise" : "") + '">' + T.esc(w.text) + "</span></span>").join("") + "</span>";
  }

  /* Routine mit Rhythmus "alle X Tage" oder "X-mal pro Woche": dazu Stand, Ziel und tatsächlicher Schnitt */
  function grosseZeile(x, ctx) {
    const r = x.r, st = x.st;
    let neben, rechts = "", mitte = "", angaben;

    if (st.art === "woche") {
      neben = st.anzahl + " von " + st.ziel + " diese Woche";
      rechts = '<span class="rz-ring">' +
        T.ring([{ wert: st.ziel ? st.anzahl / st.ziel : 0, farbe: "woche", r: 42, staerke: 11 }], { klasse: "klein", label: neben }) +
        "<span>" + st.anzahl + "/" + st.ziel + "</span></span>";
      angaben = [
        { wort: "Zuletzt", text: vor(x.zuletzt) },
        { wort: "Ziel", text: st.ziel + " pro Woche" },
        { wort: "Schnitt", text: x.schnitt === null ? "ab 3 Einträgen" : komma(x.schnitt) + " pro Woche", leise: x.schnitt === null }
      ];
    } else {
      neben = !ctx.istHeute && x.an ? "am " + L.datumKurz(ctx.tag) + " erledigt" : L.intervallText(r, st);
      const anteil = st.erledigtHeute || st.tageSeit === null ? 0 : Math.min(1, st.tageSeit / r.anzahl);
      mitte = '<span class="rz-balken' + (st.faellig ? " faellig" : "") + '"><i style="width:' + (anteil * 100).toFixed(1) + '%"></i></span>';
      angaben = [
        { wort: "Zuletzt", text: vor(x.zuletzt) },
        { wort: "Ziel", text: "alle " + r.anzahl + " Tage" },
        { wort: "Schnitt", text: st.schnitt === null ? "ab 3 Einträgen" : "alle " + komma(st.schnitt) + " Tage", leise: st.schnitt === null }
      ];
    }

    return '<div class="zeile rz' + (x.an ? " an" : "") + (ctx.frisch === r.id ? " frisch" : "") + '" data-key="r-' + T.esc(r.id) + '">' +
      '<button class="zeile-haupt" type="button" data-aktion="routine" data-id="' + T.esc(r.id) + '" aria-pressed="' + (x.an ? "true" : "false") + '">' +
      '<span class="rz-oben">' + T.haken() + '<span class="zeile-text"><span class="zeile-titel">' + T.esc(r.name) + "</span>" +
      '<span class="zeile-neben' + (st.faellig ? " faellig" : "") + '">' + T.esc(neben) + "</span></span>" + rechts + "</span>" +
      mitte + werte(angaben) + "</button></div>";
  }

  const zeileVon = (ctx) => (x) => (x.st.art === "taeglich" ? tagesZeile(x, ctx) : grosseZeile(x, ctx));

  /* Tagesreihe: die letzten sieben Tage, jeder mit kleinem Ring. Ein Tipp wählt den Tag zum Nachtragen. */
  function tagesReihe(ctx) {
    return '<div class="tage" role="group" aria-label="Tag wählen">' + ctx.tage7.map((t) =>
      '<button type="button" class="tag' + (t.gewaehlt ? " gew" : "") + (t.istHeute ? " heute" : "") + '" data-aktion="tag-waehlen" data-id="' + t.tag +
      '" data-key="tag-' + t.tag + '" aria-pressed="' + (t.gewaehlt ? "true" : "false") + '" aria-label="' + T.esc(t.name + ", " + t.stand.ist + " von " + t.stand.soll + " erledigt") + '">' +
      '<span class="tag-kurz">' + t.kurz + "</span>" +
      '<span class="tag-ring">' + T.ring([{ wert: L.anteil(t.stand), farbe: "tag", r: 43, staerke: 11 }], { klasse: "klein" }) + "<span>" + t.nr + "</span></span>" +
      "</button>").join("") + "</div>";
  }

  /* Verlauf: vier Wochen tägliche Routinen als Säulen */
  function verlauf(ctx) {
    const wochen = ctx.wochen.map((w, i) => {
      const saeulen = w.tage.map((t) => {
        const hoehe = t.anteil === null ? 0 : Math.max(5, Math.round(t.anteil * 100));
        return '<span class="vs' + (t.istHeute ? " heute" : "") + (t.zukunft ? " zukunft" : "") + '"><i style="height:' + hoehe + '%"></i></span>';
      }).join("");
      const d = L.vonTag(w.start);
      const name = i === ctx.wochen.length - 1 ? "diese Woche" : "ab " + d.getDate() + "." + (d.getMonth() + 1) + ".";
      return '<div class="verlauf-woche"><div class="verlauf-saeulen">' + saeulen + '</div><span class="verlauf-name">' + name + "</span></div>";
    }).join("");
    return '<section class="abschnitt">' + T.titel("Verlauf", "4 Wochen") +
      '<div class="karte verlauf"><div class="verlauf-kopf"><span class="verlauf-zahl">' + T.prozent(ctx.schnitt7) + "<small> %</small></span>" +
      '<span class="verlauf-wort">der täglichen Routinen erledigt, im Schnitt der letzten 7 Tage</span></div>' +
      '<div class="verlauf-bild" role="img" aria-label="Anteil erledigter täglicher Routinen pro Tag, vier Wochen">' + wochen + "</div></div></section>";
  }

  function zeichne(ctx) {
    const tag = ctx.ring.tag, woche = ctx.ring.woche;
    const zeile = zeileVon(ctx);
    const erster = ctx.phase === "Morgen" ? ctx.morgen : ctx.abend;
    const zweiter = ctx.phase === "Morgen" ? ctx.abend : ctx.morgen;
    const nachtrag = !ctx.istHeute;

    const kopf = '<header class="kopf rkopf"><a class="rund-knopf rkopf-zurueck" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a>" +
      '<p class="kopf-datum' + (nachtrag ? " nachtrag" : "") + '">' + (nachtrag ? "Nachtragen für " : "") + T.esc(ctx.datum) + "</p>" +
      '<h1 class="kopf-gruss">Routinen</h1></header>';

    const held = '<section class="held">' +
      '<div class="held-ring">' +
      T.ring([
        { wert: L.anteil(tag), farbe: "tag", r: 41.5, staerke: 8 },
        { wert: L.anteil(woche), farbe: "woche", r: 31, staerke: 4.5 }
      ], { skala: true, label: ctx.tagWort + " " + tag.ist + " von " + tag.soll + " Routinen erledigt, Woche " + T.prozent(L.anteil(woche)) + " Prozent" }) +
      '<div class="held-mitte"><span class="held-zahl">' + tag.ist + '</span><span class="held-von">von ' + tag.soll + "</span></div></div>" +
      '<div class="held-legende">' +
      '<span class="legende f-tag"><i></i>' + T.esc(ctx.tagWort) + " <b>" + tag.ist + " von " + tag.soll + "</b></span>" +
      '<span class="legende f-woche"><i></i>Woche <b>' + T.prozent(L.anteil(woche)) + " %</b></span></div>" +
      tagesReihe(ctx) + "</section>";

    const bloecke = [erster, zweiter].filter((b) => b.gesamt > 0);
    const erledigtTaeglich = bloecke.reduce((s, b) => s + b.erledigt, 0), gesamtTaeglich = bloecke.reduce((s, b) => s + b.gesamt, 0);
    const taeglich = !bloecke.length ? "" : '<section class="abschnitt">' + T.titel("Täglich", erledigtTaeglich + " von " + gesamtTaeglich) +
      bloecke.map((b) => T.blockKarte(b, ctx, { zeile })).join("") + "</section>";

    const gruppen = ctx.gruppen.map((g) =>
      '<section class="abschnitt">' + T.titel(g.name, g.faellig ? g.faellig + " fällig" : "") +
      '<div class="karte"><div class="zeilen">' + g.eintraege.map(zeile).join("") + "</div></div></section>").join("");

    const leer = bloecke.length || ctx.gruppen.length ? "" :
      '<section class="abschnitt"><div class="karte"><p class="leer-hinweis">Noch keine aktive Routine.</p></div></section>';

    const haupt = '<div class="v-ring s-routinen" data-key="seite-routinen">' +
      '<div class="ring-links">' + kopf + held + "</div>" +
      '<div class="ring-rechts">' + taeglich + gruppen + leer + (ctx.hatTaegliche ? verlauf(ctx) : "") + "</div></div>";

    /* Unten für den Daumen: zurück zur Startseite, daneben der Stand des gewählten Tages */
    const leiste = '<nav class="rleiste' + (nachtrag ? " nachtrag" : "") + '" aria-label="Routinen">' +
      '<a class="rleiste-zurueck" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>" +
      '<span class="rleiste-stand"><span class="rleiste-ring">' + T.ring([{ wert: L.anteil(tag), farbe: "tag", r: 42, staerke: 12 }], { klasse: "klein" }) + "</span>" +
      '<span class="rleiste-text"><b>' + tag.ist + " von " + tag.soll + "</b><span>" + T.esc(ctx.tagWort) + "</span></span></span>" +
      (nachtrag ? '<button type="button" class="rleiste-heute" data-aktion="tag-waehlen" data-id="' + ctx.heute + '">Zu heute</button>' : "") +
      "</nav>";

    return { haupt, leiste };
  }

  C.routinen = { zeichne };
})();
