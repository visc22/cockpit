/* Bausteine der Oberfläche: liefern HTML als Text. Dazu der Abgleich, der nur Geändertes im Dokument austauscht,
   damit Übergänge (Ring füllt sich, Haken erscheint) sichtbar bleiben. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik;

  const esc = (s) => String(s === null || s === undefined ? "" : s)
    .replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[z]));
  const prozent = (wert) => Math.round(wert * 100);

  /* ---------- Symbole ---------- */
  const ICONS = {
    haken: '<path d="M6.5 12.6l3.7 3.7 7.3-7.9"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
    pfeil: '<path d="M9.5 6l6 6-6 6"/>',
    zurueck: '<path d="M14.5 6l-6 6 6 6"/>',
    runter: '<path d="M6 9.5l6 6 6-6"/>',
    hoch: '<path d="M12 18.5v-13M6.5 11L12 5.5l5.5 5.5"/>',
    mehr: '<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    uhr: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    schliessen: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    korb: '<path d="M5 7h14M9.5 7V4.8h5V7M7 7l.8 12.5h8.4L17 7"/>',
    einstellungen: '<path d="M4 7.5h9M18.5 7.5H20M4 16.5h1.5M11 16.5h9"/><circle cx="15.7" cy="7.5" r="2.6"/><circle cx="8.2" cy="16.5" r="2.6"/>',
    start: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
    routinen: '<path d="M17 3.5l3 3-3 3"/><path d="M4 11.5v-1a4 4 0 0 1 4-4h12"/><path d="M7 20.5l-3-3 3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>',
    todos: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.5 12.2l2.5 2.5 4.6-5"/>',
    ziele: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    vision: '<rect x="3.5" y="5" width="17" height="14" rx="3.5"/><circle cx="8.8" cy="10" r="1.6"/><path d="M4.2 16.8l4.6-3.9 3.1 2.6 3.7-4.4 4.7 5"/>',
    sport: '<path d="M3.5 12h4l2.5-6 4 12 2.5-6h4"/>',
    hantel: '<path d="M7.5 7v10M16.5 7v10M4 9.5v5M20 9.5v5M7.5 12h9"/>',
    ball: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.7l3.2 2.3-1.2 3.8h-4L8.8 11z"/><path d="M12 8.7V3.6M15.2 11l4.8-1.6M14 14.8l3 4M10 14.8l-3 4M8.8 11L4 9.4"/>',
    vermoegen: '<path d="M4 18.5l5-5.5 4 3.5 7-8.5"/><path d="M15.5 8H20v4.5"/>',
    wissen: '<path d="M4.5 5.5c2.5-1 5-1 7.5.5 2.5-1.5 5-1.5 7.5-.5v13c-2.5-1-5-1-7.5.5-2.5-1.5-5-1.5-7.5-.5z"/><path d="M12 6v13"/>',
    buch: '<path d="M7.5 4h10.5a1 1 0 0 1 1 1v15H7.5A2.5 2.5 0 0 1 5 17.5v-11A2.5 2.5 0 0 1 7.5 4z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19"/>',
    artikel: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
    video: '<rect x="3.5" y="5.5" width="17" height="13" rx="3.5"/><path d="M10.4 9.2l4.6 2.8-4.6 2.8z" fill="currentColor"/>',
    podcast: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="4" y="13.5" width="4" height="6.5" rx="1.8"/><rect x="16" y="13.5" width="4" height="6.5" rx="1.8"/>',
    stern: '<path d="M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z"/>',
    extern: '<path d="M10.5 6H8a2.5 2.5 0 0 0-2.5 2.5V16A2.5 2.5 0 0 0 8 18.5h7.5A2.5 2.5 0 0 0 18 16v-2.5"/><path d="M13.5 5H19v5.5M19 5l-8 8"/>',
    alltag: '<path d="M4 10.5l8-6.5 8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 20.5v-6h5v6"/>'
  };
  const icon = (name, klasse) => '<svg class="icon' + (klasse ? " " + klasse : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";

  /* ---------- Ringe und Balken ---------- */
  /* ringe: [{ wert 0..1, farbe: "tag" | "woche" | "ziel", r, staerke }] */
  function ring(ringe, opt) {
    const o = opt || {};
    let innen = "";
    if (o.skala) innen += '<circle class="ring-skala" cx="50" cy="50" r="49" pathLength="240" />';
    for (const g of ringe) {
      const wert = Math.max(0, Math.min(1, g.wert || 0));
      innen += '<circle class="ring-spur" cx="50" cy="50" r="' + g.r + '" stroke-width="' + g.staerke + '"/>' +
        '<circle class="ring-bogen f-' + g.farbe + (wert <= 0 ? " leer" : "") + (wert >= 1 ? " voll" : "") + '" cx="50" cy="50" r="' + g.r +
        '" stroke-width="' + g.staerke + '" stroke="url(#verlauf-' + g.farbe + ')" pathLength="100" style="stroke-dashoffset:' + (100 - wert * 100).toFixed(2) + '"/>';
    }
    return '<svg class="ring' + (o.klasse ? " " + o.klasse : "") + '" viewBox="0 0 100 100" ' +
      (o.label ? 'role="img" aria-label="' + esc(o.label) + '"' : 'aria-hidden="true"') + ">" + innen + "</svg>";
  }

  const balken = (wert, farbe) => '<span class="balken f-' + (farbe || "tag") + '"><i style="width:' + (Math.max(0, Math.min(1, wert)) * 100).toFixed(1) + '%"></i></span>';

  function segmente(gesamt, erledigt, farbe) {
    let s = "";
    for (let i = 0; i < gesamt; i++) s += '<i class="' + (i < erledigt ? "an" : "") + '"></i>';
    return '<span class="segmente f-' + (farbe || "tag") + '" aria-hidden="true">' + s + "</span>";
  }

  /* Kleine Verlaufskurve. Die gestrichelte Linie ist der Zielwert, ohne Zielwert fällt sie weg.
     lagen: wo jeder Wert auf der Zeitachse liegt (0 bis 1), sonst stehen die Werte gleichmäßig verteilt */
  function kurve(werte, soll, lagen) {
    const b = 120, h = 40, rand = 4;
    const mitSoll = typeof soll === "number" && isFinite(soll);
    const alle = werte.concat(mitSoll ? [soll] : []);
    const min = Math.min(...alle), spanne = Math.max(...alle) - min || 1;
    const x = (i) => rand + (lagen ? lagen[i] : i / Math.max(1, werte.length - 1)) * (b - 2 * rand);
    const y = (w) => h - rand - ((w - min) / spanne) * (h - 2 * rand);
    const punkte = werte.map((w, i) => x(i).toFixed(1) + "," + y(w).toFixed(1));
    const linie = "M" + punkte.join(" L");
    const flaeche = linie + " L" + x(werte.length - 1).toFixed(1) + "," + h + " L" + x(0).toFixed(1) + "," + h + " Z";
    const ende = punkte[punkte.length - 1].split(",");
    return '<svg class="kurve" viewBox="0 0 ' + b + " " + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      (mitSoll ? '<line class="kurve-soll" x1="0" x2="' + b + '" y1="' + y(soll).toFixed(1) + '" y2="' + y(soll).toFixed(1) + '"/>' : "") +
      '<path class="kurve-flaeche" d="' + flaeche + '"/><path class="kurve-linie" d="' + linie + '"/>' +
      /* Der Punkt ist ein kurzer runder Strich: So bleibt er rund, auch wenn die Kurve in die Breite gezogen wird */
      '<path class="kurve-punkt" d="M' + ende.join(" ") + 'h0.01"/></svg>';
  }

  /* Kleiner Ring mit der Prozentzahl in der Mitte */
  function prozentRing(wert, farbe, klasse) {
    return '<span class="ziel-ring' + (klasse ? " " + klasse : "") + '">' +
      ring([{ wert, farbe: farbe || "ziel", r: 43, staerke: 10 }], { klasse: "klein", label: prozent(wert) + " Prozent" }) +
      "<span>" + prozent(wert) + "</span></span>";
  }

  /* Stand eines Ziels in Worten: "7 von 12 Bücher" oder, wenn der Wert sinken soll, "80,2 kg · Ziel 78" */
  function zielStandText(z, sinkt) {
    const e = z.einheit ? " " + z.einheit : "";
    return sinkt ? L.zahlText(z.ist) + e + " · Ziel " + L.zahlText(z.soll) : L.zahlText(z.ist) + " von " + L.zahlText(z.soll) + e;
  }

  /* Überschrift eines Abschnitts, rechts optional ein kurzer Stand oder ein Link */
  function titel(name, neben, link) {
    const rechts = !neben ? "" : link
      ? '<a class="titel-neben" href="' + link + '">' + esc(neben) + "</a>"
      : '<span class="titel-neben">' + esc(neben) + "</span>";
    return '<div class="titel-zeile"><h2 class="titel">' + esc(name) + "</h2>" + rechts + "</div>";
  }

  /* ---------- Zeilen zum Abhaken ---------- */
  const HAKEN = '<span class="haken" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.8 12.7l3.5 3.5 7-7.7"/></svg></span>';
  const haken = () => HAKEN;

  function zeile(o) {
    const klassen = "zeile" + (o.an ? " an" : "") + (o.frisch ? " frisch" : "") + (o.klasse ? " " + o.klasse : "");
    let html = '<div class="' + klassen + '" data-key="' + esc(o.key) + '">' +
      '<button class="zeile-haupt" type="button" data-aktion="' + o.aktion + '" data-id="' + esc(o.id) + '" aria-pressed="' + (o.an ? "true" : "false") + '">' +
      HAKEN + '<span class="zeile-text"><span class="zeile-titel">' + esc(o.titel) + "</span>" +
      (o.neben ? '<span class="zeile-neben' + (o.faellig ? " faellig" : "") + '">' + esc(o.neben) + "</span>" : "") + "</span>" +
      (o.rechts ? '<span class="zeile-rechts">' + o.rechts + "</span>" : "") + "</button>";
    if (o.mehr) html += '<button class="zeile-mehr" type="button" data-aktion="' + o.mehr + '" data-id="' + esc(o.id) + '" aria-label="' + esc(o.titel) + ' ändern">' + icon("mehr") + "</button>";
    return html + "</div>";
  }

  function routineZeile(x, ctx, opt) {
    const o = opt || {};
    const r = x.r, st = x.st;
    const basis = { key: "r-" + r.id, id: r.id, aktion: "routine", an: st.erledigtHeute, frisch: ctx.frisch === r.id, titel: r.name, klasse: o.klasse };
    if (st.art === "taeglich") return zeile(Object.assign(basis, { neben: o.schritte ? r.schritte : "" }));
    if (st.art === "woche") {
      return zeile(Object.assign(basis, {
        neben: st.anzahl + " von " + st.ziel + " diese Woche",
        rechts: segmente(st.ziel, st.anzahl, "woche")
      }));
    }
    return zeile(Object.assign(basis, { neben: L.intervallText(r, st) + " · " + L.rhythmusText(r), faellig: st.faellig }));
  }

  function todoZeile(t, ctx, opt) {
    const o = opt || {};
    const ueber = t.faellig && t.faellig < ctx.heute && !t.erledigtAm;
    let neben = "";
    if (ueber) neben = L.seitText(L.abstand(t.faellig, ctx.heute));
    else if (o.wann && t.faellig !== ctx.heute) neben = L.wann(t.faellig, ctx.heute);
    return zeile({
      key: "t-" + t.id, id: t.id, aktion: "todo", an: !!t.erledigtAm, frisch: ctx.frisch === t.id,
      titel: t.text, neben, faellig: ueber, mehr: "todo-aendern", klasse: o.klasse
    });
  }

  /* Block wie "Morgen": Kopf mit Stand und "Alle abschließen", darunter die Schritte.
     opt.zeile: eigene Darstellung der Schritte, zum Beispiel mit den Punkten der letzten sieben Tage */
  function blockKarte(block, ctx, opt) {
    const o = opt || {};
    const zeileVon = o.zeile || ((x) => routineZeile(x, ctx, { schritte: o.schritte }));
    const fertig = block.erledigt >= block.gesamt;
    const kopf = '<div class="block-kopf"><div class="block-titel"><h3>' + esc(block.name) + "</h3>" +
      '<p class="block-stand">' + (fertig ? "abgeschlossen" : block.erledigt + " von " + block.gesamt) + "</p></div>" +
      (fertig ? '<span class="block-fertig">' + icon("haken") + "</span>"
        /* Bei nur einem Schritt reicht der Tipp auf die Zeile */
        : block.gesamt > 1 ? '<button class="knopf leise" type="button" data-aktion="block" data-id="' + esc(block.name) + '">Alle abschließen</button>' : "") + "</div>";
    return '<div class="karte block' + (fertig ? " fertig" : "") + (o.klasse ? " " + o.klasse : "") + '" data-key="block-' + esc(block.name) + '">' + kopf +
      segmente(block.gesamt, block.erledigt) +
      '<div class="zeilen">' + block.schritte.map(zeileVon).join("") + "</div></div>";
  }

  /* Zugeklappter Block als eine Zeile, zum Aufklappen */
  function blockZu(block, hinweis) {
    return '<button class="aufklapper" type="button" data-aktion="aufklappen" data-id="' + esc(block.name) + '" data-key="zu-' + esc(block.name) + '">' +
      '<span class="aufklapper-text"><span class="aufklapper-titel">' + esc(block.name) + '</span><span class="aufklapper-neben">' +
      block.erledigt + " von " + block.gesamt + (hinweis ? " · " + esc(hinweis) : "") + "</span></span>" +
      segmente(block.gesamt, block.erledigt) + icon("runter") + "</button>";
  }

  /* Wochenstreifen Montag bis Sonntag */
  function wochenStreifen(ctx) {
    return '<div class="woche" role="img" aria-label="Diese Woche, Anteil erledigter Routinen pro Tag">' + ctx.wochentage.map((t) => {
      const hoehe = t.anteil === null ? 0 : Math.max(6, Math.round(t.anteil * 100));
      return '<div class="woche-tag' + (t.istHeute ? " heute" : "") + (t.zukunft ? " zukunft" : "") + '">' +
        '<span class="woche-saeule"><i style="height:' + hoehe + '%"></i></span>' +
        '<span class="woche-kurz">' + t.kurz + "</span>" +
        '<span class="woche-nr">' + t.nr + "</span>" +
        '<span class="woche-punkt' + (t.todos ? " da" : "") + '"></span></div>';
    }).join("") + "</div>";
  }

  /* Die Seiten mit ihrer wichtigsten Zahl. Ohne Daten steht dort "Kommt später". */
  function bereiche(ctx) {
    const faellig = ctx.routinenOffen;
    return [
      { id: "routinen", name: "Routinen", zahl: String(faellig), wort: "heute offen" },
      { id: "todos", name: "To-dos", zahl: String(ctx.todosOffen), wort: "offen" },
      { id: "ziele", name: "Ziele", zahl: String(ctx.ziele.filter((x) => !x.st.erreicht).length), wort: "aktiv" },
      { id: "vision", name: "Vision Board", zahl: String(ctx.vision.bilder.length), wort: ctx.vision.bilder.length === 1 ? "Bild" : "Bilder" },
      { id: "wissen", name: "Wissen", zahl: String(ctx.wissen.imJahr), wort: "fertig " + ctx.wissen.jahr },
      { id: "sport", name: "Sport", zahl: String(ctx.sport.woche.ist), wort: (ctx.sport.woche.soll ? "von " + ctx.sport.woche.soll + " " : "") + "diese Woche" },
      { id: "vermoegen", name: "Vermögen", spaeter: true },
      { id: "alltag", name: "Alltag", spaeter: true }
    ];
  }

  function kachel(b) {
    return '<a class="kachel' + (b.spaeter ? " spaeter" : "") + '" href="#/' + b.id + '" data-key="k-' + b.id + '">' +
      '<span class="kachel-kopf">' + icon(b.id) + "<span>" + esc(b.name) + "</span></span>" +
      (b.spaeter ? '<span class="kachel-spaeter">Kommt später</span>'
        : '<span class="kachel-zahl">' + esc(b.zahl) + '</span><span class="kachel-wort">' + esc(b.wort) + "</span>") + "</a>";
  }

  /* ---------- Abgleich: nur Geändertes im Dokument anfassen ---------- */
  const schluessel = (k) => (k.nodeType === 1 ? k.getAttribute("data-key") : null);
  const gleichartig = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.tagName === b.tagName && schluessel(a) === schluessel(b)));

  function knotenAngleichen(alt, neu) {
    if (alt.nodeType !== 1) {
      if (alt.nodeValue !== neu.nodeValue) alt.nodeValue = neu.nodeValue;
      return;
    }
    if (alt.hasAttribute("data-fest")) return;
    for (const a of Array.from(alt.attributes)) if (!neu.hasAttribute(a.name)) alt.removeAttribute(a.name);
    for (const a of Array.from(neu.attributes)) if (alt.getAttribute(a.name) !== a.value) alt.setAttribute(a.name, a.value);
    kinderAngleichen(alt, neu);
  }

  function kinderAngleichen(alt, neu) {
    const mitSchluessel = new Map();
    for (const k of alt.childNodes) {
      const s = schluessel(k);
      if (s) mitSchluessel.set(s, k);
    }
    let zeiger = alt.firstChild;
    for (const n of Array.from(neu.childNodes)) {
      const s = schluessel(n);
      let passend = null;
      if (s) passend = mitSchluessel.get(s) || null;
      else if (zeiger && gleichartig(zeiger, n)) passend = zeiger;
      if (passend && passend.nodeType === 1 && n.nodeType === 1 && passend.tagName !== n.tagName) passend = null;
      if (passend) {
        if (passend === zeiger) zeiger = zeiger.nextSibling;
        else alt.insertBefore(passend, zeiger);
        knotenAngleichen(passend, n);
      } else {
        alt.insertBefore(n, zeiger);
      }
    }
    while (zeiger) {
      const weg = zeiger;
      zeiger = zeiger.nextSibling;
      alt.removeChild(weg);
    }
  }

  function abgleichen(ziel, html) {
    const vorlage = document.createElement("template");
    vorlage.innerHTML = html;
    kinderAngleichen(ziel, vorlage.content);
  }

  C.teile = {
    esc, prozent, icon, ring, balken, segmente, kurve, prozentRing, zielStandText, titel, haken, zeile, routineZeile, todoZeile,
    blockKarte, blockZu, wochenStreifen, bereiche, kachel, abgleichen
  };
})();
