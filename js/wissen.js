/* Wissen: die Bibliothek mit Büchern, Artikeln, Videos und Podcasts. Oben der Ring mit den zwölf Monaten des Jahres
   und der Zahl, was dieses Jahr fertig wurde. Darunter "Läuft gerade", "Will ich noch" und "Fertig".
   Ein Tipp auf den Kreis macht fertig, danach reicht ein Tipp auf die Sterne. Ein Tipp auf den Titel öffnet alles Weitere.
   Zusammenfassung und eigener Podcast gibt es nur bei Büchern. Sie kommen aus Notion und werden hier nur gezeigt. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile;
  const KURZ = 6; /* so viele Einträge je Liste, der Rest einen Tipp entfernt */
  const MONATE = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  const symbol = (art) => T.icon({ Buch: "buch", Artikel: "artikel", Video: "video", Podcast: "podcast" }[art] || "wissen");
  const sterneWort = (n) => (n === 1 ? "1 Stern" : n + " Sterne");

  /* ---------- Sterne ---------- */
  const sterne = (n) => '<span class="sterne" role="img" aria-label="' + n + ' von 5 Sternen">' + [1, 2, 3, 4, 5].map((i) => T.icon("stern", i <= n ? "an" : "")).join("") + "</span>";
  const sternWahl = (id, n, aktion, name) => '<span class="stern-wahl" role="group" aria-label="' + T.esc("Bewertung für " + name) + '">' + [1, 2, 3, 4, 5].map((i) =>
    '<button type="button" class="stern' + (i <= n ? " an" : "") + '" data-aktion="' + aktion + '" data-id="' + T.esc(id) + '" data-wert="' + i + '" aria-pressed="' + (i <= n) + '" aria-label="' + sterneWort(i) + '">' + T.icon("stern") + "</button>").join("") + "</span>";

  /* ---------- Ring: zwölf Monate ---------- */
  function jahresRing(ctx) {
    const meiste = Math.max(1, ...ctx.monate), monat = Number(ctx.heute.slice(5, 7)) - 1;
    let innen = "", schrift = "";
    for (let i = 0; i < 12; i++) {
      const n = ctx.monate[i], winkel = "rotate(" + (i * 30 + 6.6) + " 50 50)";
      innen += '<circle class="ring-spur" cx="50" cy="50" r="41.5" stroke-width="8" pathLength="360" stroke-dasharray="16.8 343.2" transform="' + winkel + '"/>';
      innen += '<circle class="jr-monat' + (n ? "" : " leer") + '" cx="50" cy="50" r="41.5" stroke-width="8" stroke="url(#verlauf-tag)" pathLength="360" stroke-dasharray="16.8 343.2" transform="' + winkel + '" style="opacity:' + (n ? (0.6 + 0.4 * (n / meiste)).toFixed(2) : 0) + '"/>';
      const w = ((i * 30 + 15 - 90) * Math.PI) / 180;
      schrift += '<text class="jr-wort' + (i === monat ? " jetzt" : i > monat ? " spaeter" : "") + '" x="' + (50 + 31.5 * Math.cos(w)).toFixed(2) + '" y="' + (50 + 31.5 * Math.sin(w)).toFixed(2) + '">' + MONATE[i] + "</text>";
    }
    const worte = ctx.monate.map((n, i) => (n ? L.monatName(i) + " " + n : "")).filter(Boolean).join(", ");
    return '<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="' + T.esc(ctx.jahr + " fertig: " + ctx.imJahr + (worte ? " (" + worte + ")" : "")) + '">' + innen + "</svg>" +
      '<svg class="jr-schrift" viewBox="0 0 100 100" aria-hidden="true">' + schrift + "</svg>";
  }

  /* ---------- Zeilen ---------- */
  const neben = (x, ctx) => [ctx.filter ? "" : x.art, x.von, x.e.kategorie].filter(Boolean).map(T.esc).join(" · ");
  function marken(x) {
    const m = [x.lang.zusammenfassung ? "Zusammenfassung" : "", x.lang.podcast ? "zum Anhören" : ""].filter(Boolean).join(" · ");
    return m ? '<span class="wz-marke">' + m + "</span>" : "";
  }

  /* Läuft oder steht noch an: links der Kreis zum Fertigmachen, rechts der Weg zum Artikel, Video oder Podcast.
     Gerade Fertiges bleibt an seinem Platz und fragt nach den Sternen. */
  function zeile(x, ctx) {
    const e = x.e, id = T.esc(e.id), unter = neben(x, ctx);
    return '<div class="zeile wz' + (x.fertig ? " an" : "") + (ctx.frisch === e.id ? " frisch" : "") + '" data-key="w-' + id + '">' +
      '<button type="button" class="wz-haken" data-aktion="wissen-fertig" data-id="' + id + '" aria-pressed="' + x.fertig + '" aria-label="' + T.esc(e.titel) + ' fertig">' + T.haken() + "</button>" +
      '<button type="button" class="wz-text" data-aktion="wissen" data-id="' + id + '"><span class="zeile-titel">' + T.esc(e.titel) + "</span>" +
      (unter ? '<span class="zeile-neben">' + unter + "</span>" : "") + marken(x) + "</button>" +
      (x.adresse && !x.fertig ? '<a class="zeile-mehr" href="' + T.esc(x.adresse) + '" target="_blank" rel="noopener noreferrer" aria-label="' + T.esc(e.titel) + ' öffnen">' + T.icon("extern") + "</a>" : "") +
      (x.fertig ? '<div class="wz-sterne">' + sternWahl(e.id, e.sterne || 0, "sterne", e.titel) + "</div>" : "") + "</div>";
  }

  /* Im Regal: Symbol, Titel, Sterne, der eigene Satz */
  function regalZeile(x, ctx) {
    const e = x.e, id = T.esc(e.id), unter = neben(x, ctx);
    return '<div class="zeile wz regal" data-key="w-' + id + '">' +
      '<button type="button" class="wz-text" data-aktion="wissen" data-id="' + id + '"><span class="wz-bild">' + symbol(x.art) + '</span><span class="wz-worte"><span class="zeile-titel">' + T.esc(e.titel) + "</span>" +
      (e.sterne ? sterne(e.sterne) : "") + (unter ? '<span class="zeile-neben">' + unter + "</span>" : "") +
      (e.satz ? '<span class="wz-satz">' + T.esc(e.satz) + "</span>" : "") + marken(x) + "</span></button>" +
      (x.bewerten ? '<div class="wz-sterne">' + sternWahl(e.id, 0, "sterne", e.titel) + "</div>" : "") + "</div>";
  }

  function liste(name, id, eintraege, ctx, zeichneZeile, stand) {
    if (!eintraege.length) return "";
    const alle = !!ctx.offen[id] || eintraege.length <= KURZ + 1, sichtbar = alle ? eintraege : eintraege.slice(0, KURZ);
    return '<section class="abschnitt" data-key="' + id + '">' + T.titel(name, stand) + '<div class="karte"><div class="zeilen">' + sichtbar.map((x) => zeichneZeile(x, ctx)).join("") + "</div>" +
      (alle ? "" : '<button class="mehr-zeigen" type="button" data-aktion="aufklappen" data-id="' + id + '">' + (eintraege.length - KURZ) + " weitere zeigen</button>") + "</div></section>";
  }

  /* Startseite: nur, was gerade läuft */
  function startTeil(ctx) {
    if (!ctx.laeuft.length) return "";
    return '<section class="abschnitt">' + T.titel("Läuft gerade", "Alle", "#/wissen") + '<div class="karte"><div class="zeilen">' + ctx.laeuft.slice(0, 3).map((x) => zeile(x, ctx)).join("") + "</div></div></section>";
  }

  /* ---------- Seite ---------- */
  function zeichne(ctx) {
    const kopf = '<header class="kopf rkopf"><a class="rund-knopf rkopf-zurueck" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a>" +
      '<p class="kopf-datum">' + T.esc(ctx.datum) + '</p><h1 class="kopf-gruss">Wissen</h1></header>';

    const held = '<section class="held"><div class="held-ring">' + jahresRing(ctx) +
      '<div class="held-mitte"><span class="held-zahl">' + ctx.imJahr + '</span><span class="held-von">fertig ' + ctx.jahr + "</span></div></div>" +
      '<div class="held-legende"><span class="legende">Läuft <b>' + ctx.laeuft.filter((x) => !x.fertig).length + '</b></span><span class="legende">Will ich noch <b>' + ctx.will.filter((x) => !x.fertig).length + '</b></span><span class="legende">Fertig <b>' + ctx.fertigGesamt + "</b></span></div></section>";

    const chip = (id, wort, anzahl, an) => '<button type="button" class="chip' + (an ? " an" : "") + '" data-aktion="wissen-filter" data-id="' + T.esc(id) + '" data-key="f-' + T.esc(id) + '" aria-pressed="' + an + '">' + T.esc(wort) + (anzahl ? " <small>" + anzahl + "</small>" : "") + "</button>";
    const filter = ctx.arten.length > 1
      ? '<div class="chips wissen-filter" role="group" aria-label="Nach Art filtern">' + chip("", "Alles", 0, !ctx.filter) + ctx.arten.map((a) => chip(a.art, a.name, a.anzahl, ctx.filter === a.art)).join("") + "</div>" : "";

    const leer = !ctx.gesamt
      ? '<section class="abschnitt">' + T.titel("Will ich noch") + '<div class="karte"><p class="leer-hinweis">Hier entsteht deine Bibliothek. Tippe unten einen Titel ein oder füge einen Link ein, zum Beispiel zu einem Artikel oder Video.</p></div></section>' : "";

    const links = ctx.links.length
      ? '<section class="abschnitt" data-key="links">' + T.titel("Auch von dir") + '<div class="karte">' + ctx.links.map((l) =>
        '<a class="aufklapper" href="' + T.esc(l.adresse) + '" target="_blank" rel="noopener noreferrer"><span class="aufklapper-text"><span class="aufklapper-titel">' + T.esc(l.name) + "</span>" +
        (l.neben ? '<span class="aufklapper-neben">' + T.esc(l.neben) + "</span>" : "") + "</span>" + T.icon("extern") + "</a>").join("") + "</div></section>" : "";

    const haupt = '<div class="v-ring s-wissen" data-key="seite-wissen"><div class="ring-links">' + kopf + held + filter + '</div><div class="ring-rechts">' + leer +
      liste("Läuft gerade", "wissen-laeuft", ctx.laeuft, ctx, zeile) +
      liste("Will ich noch", "wissen-will", ctx.will, ctx, zeile) +
      liste("Fertig", "wissen-regal", ctx.regal, ctx, regalZeile, ctx.schnitt ? "im Schnitt " + L.zahlText(ctx.schnitt) + " Sterne" : "") + links + "</div></div>";
    const leiste = '<a class="zurueck-unten" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>";
    return { haupt, leiste };
  }

  /* ---------- Blatt mit allem zu einem Eintrag ---------- */
  /* Text aus Notion: Absätze, Aufzählungen mit "-", Überschriften mit "#", Fettes mit ** */
  function lesetext(text) {
    const fein = (s) => T.esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    let html = "", punkte = "";
    const abschluss = () => { if (punkte) html += "<ul>" + punkte + "</ul>"; punkte = ""; };
    for (const roh of String(text).split("\n")) {
      const z = roh.trim(), punkt = /^(?:[-•*–]|\d{1,2}[.)])\s+(.+)$/.exec(z), kopf = /^#{1,4}\s+(.+)$/.exec(z);
      if (punkt) { punkte += "<li>" + fein(punkt[1]) + "</li>"; continue; }
      abschluss();
      if (kopf) html += "<h3>" + fein(kopf[1]) + "</h3>";
      else if (z) html += "<p>" + fein(z) + "</p>";
    }
    abschluss();
    return html;
  }

  function blatt(x, kategorien) {
    const e = x.e, stand = x.fertig ? "fertig" : e.stand === "laeuft" ? "laeuft" : "will";
    const feld = (fid, wort, wert, mehr) => '<label class="feld-reihe"><span class="feld-wort">' + wort + '</span><input id="' + fid + '" class="feld" enterkeyhint="done" autocomplete="off" value="' + T.esc(wert || "") + '" ' + (mehr || 'type="text"') + "></label>";
    const chips = (gruppe, werte, gewaehlt) => '<div class="chips umbruch">' + werte.map(([wert, wort]) => '<button type="button" class="chip' + (wert === gewaehlt ? " an" : "") + '" data-aktion="wissen-wahl" data-gruppe="' + gruppe + '" data-id="' + T.esc(wert) + '" aria-pressed="' + (wert === gewaehlt) + '">' + T.esc(wort) + "</button>").join("") + "</div>";
    const auf = (wort, inhalt, klasse) => '<button type="button" class="blatt-mehr' + (klasse || "") + '" data-aktion="blatt-mehr" aria-expanded="false">' + wort + T.icon("runter") + '</button><div class="blatt-weiter" hidden>' + inhalt + "</div>";
    const weg = (adresse, wort, zeichen) => '<a class="knopf leise" href="' + T.esc(adresse) + '" target="_blank" rel="noopener noreferrer">' + T.icon(zeichen) + wort + "</a>";
    const podcast = L.linkAdresse(x.lang.podcast);

    return '<p class="blatt-titel">' + T.esc(x.art) + '</p><p class="blatt-name">' + T.esc(e.titel) + "</p>" +
      '<p class="wb-neben">' + [x.von, e.kategorie, x.wann].filter(Boolean).map(T.esc).join(" · ") + "</p>" +
      (x.adresse || podcast ? '<div class="wb-wege">' + (podcast ? weg(podcast, "Podcast anhören", "podcast") : "") + (x.adresse ? weg(x.adresse, { Video: "Ansehen", Podcast: "Anhören", Artikel: "Lesen" }[x.art] || "Öffnen", "extern") : "") + "</div>" : "") +
      (x.lang.zusammenfassung ? auf(T.icon("wissen") + "<span>Zusammenfassung lesen</span>", '<div class="lesetext">' + lesetext(x.lang.zusammenfassung) + "</div>", " wb-lesen") : "") +
      '<div class="chips wb-stand" role="group" aria-label="Stand">' + [["will", "Will ich noch"], ["laeuft", "Läuft gerade"], ["fertig", "Fertig"]].map(([wert, wort]) => '<button type="button" class="chip' + (wert === stand ? " an" : "") + '" data-aktion="wissen-stand" data-id="' + wert + '" aria-pressed="' + (wert === stand) + '">' + wort + "</button>").join("") + "</div>" +
      '<div class="wb-sterne"><span class="feld-wort">Deine Bewertung</span>' + sternWahl(e.id, e.sterne || 0, "wissen-stern", e.titel) + "</div>" +
      '<label class="feld-reihe"><span class="feld-wort">Das nehme ich mit</span><textarea id="wissenSatz" class="feld hoch kurz" rows="2" enterkeyhint="done" autocomplete="off" placeholder="Ein Satz reicht">' + T.esc(e.satz || "") + "</textarea></label>" +
      auf("Titel, Art und Link", feld("wissenTitel", "Titel", e.titel) + feld("wissenVon", "Von", e.von) +
        '<div class="feld-reihe"><span class="feld-wort">Art</span>' + chips("typ", L.wissenArten(x.art).map((a) => [a, a]), x.art) + "</div>" +
        '<div class="feld-reihe"><span class="feld-wort">Kategorie</span>' + chips("kategorie", [["", "Keine"]].concat(kategorien.map((k) => [k, k])), e.kategorie || "") + "</div>" +
        feld("wissenLink", "Link", e.link, 'type="url" inputmode="url"') + (x.fertig ? feld("wissenAm", "Fertig am", e.fertigAm, 'type="date"') : ""));
  }

  C.wissen = { zeichne, startTeil, blatt, sterneWort, lesetext };
})();
