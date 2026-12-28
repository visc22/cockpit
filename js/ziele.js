/* Ziele-Seite: Die Ringe zeigen den Fortschritt der wichtigsten drei Ziele, darunter jedes Ziel als Karte
   mit Stand, Zielwert, Termin und nächstem Schritt. Ein Tipp auf die Karte trägt den neuen Stand ein. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;

  /* Die ersten drei Ziele bekommen je eine eigene Farbe, im großen Ring wie auf der Karte */
  const FARBEN = ["tag", "woche", "ziel"];
  const RINGE = [{ r: 41.5, staerke: 8 }, { r: 31.5, staerke: 7 }, { r: 22.25, staerke: 6.5 }];
  const farbe = (i) => FARBEN[i] || "ziel";

  function werte(liste) {
    return '<span class="rz-werte">' + liste.map((w) =>
      '<span class="rz-wert"><span class="rz-wort">' + w.wort + '</span><span class="rz-zahl' + (w.faellig ? " faellig" : "") + '">' + T.esc(w.text) + "</span>" +
      (w.klein ? '<span class="rz-klein">' + T.esc(w.klein) + "</span>" : "") + "</span>").join("") + "</span>";
  }

  /* Verlauf der eingetragenen Stände, zeitlich richtig verteilt. Erst ab zwei Einträgen. */
  function verlauf(z) {
    const v = L.zielVerlauf(z);
    if (v.length < 2) return "";
    const dauer = L.abstand(v[0].tag, v[v.length - 1].tag) || 1;
    return '<span class="zk-kurve">' + T.kurve(v.map((p) => p.wert), z.soll, v.map((p) => L.abstand(v[0].tag, p.tag) / dauer)) + "</span>";
  }

  function karte(x, i, ctx) {
    const z = x.z, st = x.st, e = z.einheit ? " " + z.einheit : "";
    /* Unter der Überschrift "Termin" reicht das Datum, darunter klein, wie lange es noch ist */
    const termin = z.termin ? x.termin.text.replace(/^bis /, "").replace(/^Termin war /, "war ").replace(/^Termin ist /, "").split(" · ") : ["ohne"];
    return '<button type="button" class="karte zk f-' + farbe(i) + (st.erreicht ? " erreicht" : "") + (ctx.frisch === z.id ? " frisch" : "") +
      '" data-aktion="ziel" data-id="' + T.esc(z.id) + '" data-key="z-' + T.esc(z.id) + '" aria-label="' + T.esc(z.name + ", " + T.prozent(st.anteil) + " Prozent. Stand eintragen oder ändern") + '">' +
      (ctx.bildZu(z.id) ? C.vision.zielBild(ctx.bildZu(z.id)) : "") +
      '<span class="zk-oben">' + T.prozentRing(st.anteil, farbe(i), "gross") +
      '<span class="zk-text"><span class="zk-name">' + T.esc(z.name) + "</span>" +
      '<span class="zk-schritt' + (z.schritt ? "" : " leer") + '">' + (st.erreicht ? "Erreicht" : z.schritt ? "Nächster Schritt: " + T.esc(z.schritt) : "Noch kein nächster Schritt") + "</span></span>" +
      T.icon("mehr") + "</span>" +
      T.balken(st.anteil, farbe(i)) +
      werte([
        { wort: "Stand", text: L.zahlText(z.ist) + e, klein: x.standVom },
        { wort: "Ziel", text: L.zahlText(z.soll) + e, klein: "Start " + L.zahlText(z.start) },
        { wort: "Termin", text: termin[0], klein: termin[1] || "", faellig: x.termin.vorbei }
      ]) + verlauf(z) + "</button>";
  }

  function zeichne(ctx) {
    const ziele = ctx.ziele, oben = ziele.slice(0, 3);

    const kopf = '<header class="kopf rkopf"><a class="rund-knopf rkopf-zurueck" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a>" +
      '<p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">Ziele</h1></header>';

    const ringe = oben.length
      ? oben.map((x, i) => ({ wert: x.st.anteil, farbe: farbe(i), r: RINGE[i].r, staerke: RINGE[i].staerke }))
      : [{ wert: 0, farbe: "ziel", r: 41.5, staerke: 8 }];
    const held = '<section class="held">' +
      '<div class="held-ring">' +
      T.ring(ringe, { skala: true, label: "Fortschritt der Ziele, im Schnitt " + T.prozent(ctx.schnitt) + " Prozent" }) +
      '<div class="held-mitte' + (oben.length > 2 ? " eng" : "") + '"><span class="held-zahl">' + T.prozent(ctx.schnitt) + '<small>%</small></span><span class="held-von">im Schnitt</span></div></div>' +
      (oben.length ? '<div class="held-legende spalte">' + oben.map((x, i) =>
        '<span class="legende f-' + farbe(i) + '"><i></i><span class="legende-name">' + T.esc(x.z.name) + "</span><b>" + T.prozent(x.st.anteil) + " %</b></span>").join("") + "</div>" : "") +
      "</section>";

    const leitsatz = '<section class="abschnitt">' + T.titel("Wer will ich sein?") +
      '<button type="button" class="karte leitsatz' + (ctx.leitsatz ? "" : " leer") + '" data-aktion="leitsatz">' +
      '<span class="leitsatz-text">' + (ctx.leitsatz ? T.esc(ctx.leitsatz) : "Tippe hier und schreib in ein, zwei Sätzen, wer du sein willst.") + "</span>" +
      T.icon("mehr") + "</button></section>";

    const liste = '<section class="abschnitt">' + T.titel("Ziele", ziele.length ? (ctx.erreicht ? ctx.erreicht + " von " + ziele.length + " erreicht" : ziele.length + " aktiv") : "") +
      (ziele.length
        ? '<div class="ziel-karten">' + ziele.map((x, i) => karte(x, i, ctx)).join("") + "</div>"
        : '<div class="karte"><p class="leer-hinweis">Noch kein Ziel. Tippe unten eine Zeile ein, zum Beispiel: Gewicht von 82 auf 78 kg bis 30.6.</p></div>') +
      "</section>";

    const haupt = '<div class="v-ring s-ziele" data-key="seite-ziele">' +
      '<div class="ring-links">' + kopf + held + "</div>" +
      '<div class="ring-rechts">' + leitsatz + liste + "</div></div>";

    /* Unten für den Daumen: links zurück zur Startseite, daneben die Zeile für ein neues Ziel */
    const leiste = '<a class="zurueck-unten" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>";

    return { haupt, leiste };
  }

  C.ziele = { zeichne };
})();
