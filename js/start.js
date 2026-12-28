/* Startseite: ein großer Tagesring als Mittelpunkt, darunter der fällige Block. Ruhig, viel Luft. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;
  const titel = T.titel;

  /* Ein Ziel als Zeile. Ein Tipp öffnet das Blatt, in dem der neue Stand eingetragen wird. */
  function zielZeile(x) {
    const z = x.z;
    return '<button type="button" class="ziel" data-aktion="ziel" data-id="' + T.esc(z.id) + '" data-key="z-' + T.esc(z.id) + '">' +
      T.prozentRing(x.st.anteil) +
      '<span class="ziel-text"><span class="ziel-name">' + T.esc(z.name) + "</span>" +
      '<span class="ziel-stand">' + T.esc(T.zielStandText(z, x.st.sinkt)) + (x.st.erreicht ? " · erreicht" : "") + "</span>" +
      (z.schritt ? '<span class="ziel-schritt">Nächster Schritt: ' + T.esc(z.schritt) + "</span>" : "") + "</span>" + T.icon("mehr") + "</button>";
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
    const heute = '<section class="abschnitt">' + titel("Heute", "Alle", "#/todos") +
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

    /* Routinen: was fällig ist oder pro Woche gezählt wird, dazu der Block der anderen Tageszeit zum Aufklappen */
    const routinenZeilen = ctx.intervallHeute.concat(ctx.zaehler).map((x) => T.routineZeile(x, ctx)).join("");
    const zeigeAnderen = anderer.gesamt > 0;
    const routinen = '<section class="abschnitt">' + titel("Routinen", "Alle", "#/routinen") +
      (routinenZeilen || (zeigeAnderen && !andererOffen)
        ? '<div class="karte">' + (routinenZeilen ? '<div class="zeilen">' + routinenZeilen + "</div>" : "") +
          (zeigeAnderen && !andererOffen ? T.blockZu(anderer, ctx.phase === "Morgen" ? "heute Abend" : "") : "") + "</div>"
        : "") +
      (zeigeAnderen && andererOffen ? T.blockKarte(anderer, ctx, { schritte: true }) : "") +
      (!routinenZeilen && !zeigeAnderen ? '<div class="karte"><p class="leer-hinweis">' + (ctx.routinen.length ? "Gerade ist keine Routine fällig." : "Noch keine aktive Routine.") + "</p></div>" : "") +
      "</section>";

    const ziele = '<section class="abschnitt">' + titel("Ziele", "Alle", "#/ziele") +
      '<div class="karte">' + (ctx.zieleStart.length
        ? ctx.zieleStart.map(zielZeile).join("")
        : '<p class="leer-hinweis">' + (ctx.ziele.length ? "Kein Ziel für die Startseite gewählt." : "Noch kein Ziel angelegt.") + "</p>") +
      "</div></section>";

    /* Das Bild des Tages, sobald es das erste gibt */
    const vision = ctx.vision.oben
      ? '<section class="abschnitt">' + titel("Vision Board", "Alle", "#/vision") + C.vision.startKarte(ctx.vision) + "</section>" : "";

    const seiten = '<section class="abschnitt">' + titel("Bereiche") +
      '<div class="kacheln">' + T.bereiche(ctx).map(T.kachel).join("") + "</div></section>";

    const jetztDran = aktiv.gesamt > 0
      ? '<section class="abschnitt jetzt-dran">' + titel("Jetzt dran") + T.blockKarte(aktiv, ctx, { schritte: true }) + "</section>" : "";

    const haupt = '<div class="v-ring" data-key="seite-start">' +
      '<div class="ring-links"><header class="kopf"><p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">' + T.esc(ctx.gruss) + '</h1><a class="rund-knopf kopf-einst" href="#/einstellungen" aria-label="Einstellungen">' + T.icon("einstellungen") + "</a></header>" + C.einstellungen.hinweisKarte(ctx.abgleich) + held + "</div>" +
      '<div class="ring-rechts">' + jetztDran + heute + wocheTeil + routinen + C.wissen.startTeil(ctx.wissen) + vision + ziele + seiten +
      "</div></div>" + C.einstellungen.statusZeile(ctx.abgleich);

    return { haupt, leiste: "" };
  }

  C.start = { zeichne };
})();
