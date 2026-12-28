/* Einstellungen: Gerät verbinden, Stand des Abgleichs, Name, Sicherung. Dazu die kleine Statuszeile für die Startseite. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const L = C.logik, T = C.teile, S = C.speicher, A = C.abgleich;

  /* Was schiefgehen kann, in normalem Deutsch. wichtig: Hier muss man selbst etwas tun. Alles andere holt die App von allein nach. */
  const FEHLER = {
    leer: { titel: "Da fehlt noch etwas", text: "Bitte beide Felder ausfüllen." },
    schluessel: { wichtig: true, titel: "Schlüssel gilt nicht", text: "GitHub nimmt den Schlüssel nicht an. Er ist abgelaufen, gelöscht oder nicht vollständig eingefügt." },
    rechte: { wichtig: true, titel: "Schlüssel darf nicht speichern", text: "Dem Schlüssel fehlt das Recht „Contents: Read and write“ für das Repository " + C.github.REPO + "." },
    fehlt: { wichtig: true, titel: "Daten nicht gefunden", text: "Der Schlüssel findet das Repository " + C.github.REPO + " nicht. Entweder stimmt der GitHub-Name nicht, oder der Schlüssel gilt nicht für dieses Repository." },
    oeffentlich: { wichtig: true, titel: "Repository ist öffentlich", text: C.github.REPO + " ist für alle sichtbar. Es wird nichts übertragen, bis es bei GitHub auf privat steht." },
    kaputt: { wichtig: true, titel: "Datei ist beschädigt", text: "Eine Datei in " + C.github.REPO + " lässt sich nicht lesen. Sie wird nicht überschrieben. Deine Einträge auf diesem Gerät sind sicher." },
    version: { wichtig: true, titel: "App ist veraltet", text: "Ein anderes Gerät nutzt schon eine neuere Fassung. Schließ die App ganz und öffne sie noch einmal." },
    netz: { titel: "Kein Internet", text: "Alles ist auf dem Gerät gespeichert und wird nachgeholt.", kurz: "Offline, wird nachgeholt" },
    bremse: { titel: "GitHub macht Pause", text: "Zu viele Anfragen in kurzer Zeit. Die App versucht es gleich wieder.", kurz: "Wird gleich nachgeholt" },
    stoerung: { titel: "GitHub antwortet nicht richtig", text: "Alles ist auf dem Gerät gespeichert. Die App versucht es gleich wieder.", kurz: "Wird gleich nachgeholt" },
    konflikt: { titel: "Noch nicht abgeglichen", text: "Ein anderes Gerät speichert gerade auch. Die App versucht es gleich wieder.", kurz: "Wird gleich nachgeholt" }
  };
  const fehlerText = (art) => FEHLER[art] || FEHLER.stoerung;

  let formular = { laeuft: false, fehler: null };

  function letzterStand(a) {
    if (!a.zuletzt) return a.art === "laeuft" ? "Wird abgeglichen" : "Noch nicht abgeglichen";
    return "Abgeglichen " + L.vorWann(a.zuletzt);
  }

  /* Startseite: oben eine Karte, wenn etwas zu tun ist, sonst unten eine leise Zeile */
  function hinweisKarte(a) {
    if (a.beispiel) return "";
    let titel, text;
    if (!a.verbunden) {
      if (!a.online) return "";
      titel = "Gerät verbinden";
      text = "Einmal einrichten, dann zeigen Handy und Laptop dasselbe.";
    } else {
      const f = a.fehler && fehlerText(a.fehler);
      if (!f || !f.wichtig) return "";
      titel = f.titel;
      text = "Antippen und beheben. Auf diesem Gerät ist alles gespeichert.";
    }
    return '<a class="karte hinweis" href="#/einstellungen" data-key="abgleich-hinweis"><span class="aufklapper-text"><span class="aufklapper-titel">' + T.esc(titel) +
      '</span><span class="aufklapper-neben">' + T.esc(text) + "</span></span>" + T.icon("pfeil") + "</a>";
  }
  function statusZeile(a) {
    if (a.beispiel) return "";
    const f = a.fehler && fehlerText(a.fehler);
    const text = !a.verbunden ? "Nur auf diesem Gerät gespeichert" : f ? f.kurz || f.titel : letzterStand(a);
    return '<a class="status-zeile" href="#/einstellungen" data-key="abgleich-zeile">' + T.esc(text) + "</a>";
  }

  /* ---------- Seite ---------- */
  function verbindenKarte(ctx) {
    const f = formular.fehler && fehlerText(formular.fehler);
    return '<form class="karte einst" id="verbinden" data-key="verbinden" autocomplete="off" novalidate>' +
      '<p class="einst-text">Damit Handy und Laptop dasselbe zeigen, braucht jedes Gerät einmal deinen Schlüssel von GitHub.</p>' +
      '<label class="feld-reihe"><span class="feld-wort">Dein GitHub-Name</span><input id="ghName" class="feld" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" enterkeyhint="next" value="' + T.esc(ctx.vorschlag) + '"></label>' +
      '<label class="feld-reihe"><span class="feld-wort">Schlüssel</span><input id="ghSchluessel" class="feld" type="password" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" enterkeyhint="go" placeholder="Hier einfügen"></label>' +
      (f ? '<p class="einst-fehler" role="alert"><b>' + T.esc(f.titel) + ".</b> " + T.esc(f.text) + "</p>" : "") +
      '<button class="knopf voll breit" type="submit"' + (formular.laeuft ? " disabled" : "") + ">" + (formular.laeuft ? "Wird geprüft" : "Verbinden") + "</button>" +
      '<p class="einst-klein">Der Schlüssel bleibt auf diesem Gerät und geht nur an GitHub.</p></form>';
  }

  function verbundenKarte(a) {
    const f = a.fehler && fehlerText(a.fehler);
    return '<div class="karte einst" data-key="verbunden">' +
      '<div class="einst-stand' + (f ? " offen" : "") + '"><i></i><span class="aufklapper-text"><span class="aufklapper-titel">' + T.esc(f ? f.titel : "Verbunden") + "</span>" +
      '<span class="aufklapper-neben">' + T.esc(a.art === "laeuft" ? "Wird abgeglichen" : letzterStand(a)) + "</span></span></div>" +
      (f ? '<p class="einst-fehler" role="alert">' + T.esc(f.text) + "</p>" : "") +
      '<div class="einst-knoepfe"><button class="knopf voll" type="button" data-aktion="abgleichen">Jetzt abgleichen</button>' +
      '<button class="knopf leise" type="button" data-aktion="trennen">Gerät trennen</button></div>' +
      '<p class="einst-klein">' + (f && f.wichtig ? "Für einen neuen Schlüssel: erst trennen, dann neu verbinden. Deine Einträge bleiben auf dem Gerät." : "Aus Notion kommt Neues etwa eine Minute nach dem Öffnen. Beim Trennen bleiben deine Einträge auf dem Gerät.") + "</p></div>";
  }

  function zeichne(ctx) {
    const a = ctx.abgleich;
    const teil = (name, inhalt) => '<section class="abschnitt">' + T.titel(name) + inhalt + "</section>";
    const haupt = '<div class="seite s-einst" data-key="seite-einstellungen"><header class="seite-kopf">' +
      '<a class="rund-knopf" href="#/" aria-label="Zurück zur Startseite">' + T.icon("zurueck") + "</a><h1>Einstellungen</h1></header>" +
      teil("Abgleich", a.beispiel ? '<div class="karte einst"><p class="einst-text">Du siehst erfundene Beispieldaten. Sie werden nicht abgeglichen.</p></div>'
        : a.verbunden ? verbundenKarte(a) : verbindenKarte(ctx)) +
      teil("Name", '<div class="karte einst"><input id="einstName" class="feld" type="text" autocomplete="off" enterkeyhint="done" aria-label="Dein Name für die Begrüßung" placeholder="Für die Begrüßung" value="' + T.esc(ctx.name) + '"></div>') +
      teil("Sicherung", '<div class="karte einst"><p class="einst-text">Alle Einträge als Datei. Der Schlüssel und die Bilder vom Vision Board sind nicht dabei.</p>' +
        '<button class="knopf leise breit" type="button" data-aktion="sichern">Sicherung speichern</button></div>') +
      (ctx.version ? '<p class="einst-version">Fassung ' + T.esc(ctx.version) + "</p>" : "") + "</div>";
    return { haupt, leiste: '<a class="zurueck-unten" href="#/">' + T.icon("zurueck") + "<span>Start</span></a>" };
  }

  /* ---------- Aktionen ---------- */
  async function verbinden() {
    if (formular.laeuft) return;
    const name = document.getElementById("ghName"), schluessel = document.getElementById("ghSchluessel");
    formular = { laeuft: true, fehler: null };
    C.app.zeichne();
    try {
      await A.verbinden(name.value, schluessel.value);
      schluessel.value = "";
      formular = { laeuft: false, fehler: null };
      if (!A.stand().fehler) C.bedienung.melde("Verbunden");
    } catch (f) {
      formular = { laeuft: false, fehler: f.art || "stoerung" };
    }
    C.app.zeichne();
  }

  /* Am iPhone über "Teilen" (dort lässt sich "In Dateien sichern" wählen), sonst als Download */
  async function sichern() {
    const datei = new File([S.exportiere()], "cockpit-sicherung-" + L.heute() + ".json", { type: "application/json" });
    if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [datei] })) {
      try { await navigator.share({ files: [datei] }); } catch (f) { /* abgebrochen, dann passiert nichts */ }
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(datei);
    a.download = datei.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    C.bedienung.melde("Sicherung gespeichert");
  }

  function start() {
    const app = document.getElementById("app");
    app.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.id === "verbinden") verbinden(); });
    app.addEventListener("change", (e) => { if (e.target.id === "einstName") C.app.nameAendern(e.target.value); });
    app.addEventListener("keydown", (e) => { if (e.target.id === "einstName" && e.key === "Enter") e.target.blur(); });
  }

  C.einstellungen = { start, zeichne, sichern, hinweisKarte, statusZeile };
})();
