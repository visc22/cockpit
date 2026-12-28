/* Bilder für das Vision Board: verkleinern, auf dem Gerät ablegen, mit der privaten Ablage abgleichen.

   Regeln:
   - Ein Bild ändert sich nie. Ein anderes Bild ist ein neuer Eintrag. Deshalb gibt es hier nichts zusammenzuführen.
   - In daten.json stehen nur Satz, Ziel und Größe. Das Bild selbst liegt als bilder/<Kennung>.jpg daneben.
   - Beim Verkleinern wird das Bild neu gezeichnet. Aufnahmeort und andere Angaben aus dem Foto fallen dabei weg.
   - Der Bilder-Abgleich läuft für sich und hält To-dos und Routinen nie auf. Was nicht klappt, wird beim nächsten Mal nachgeholt. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const S = C.speicher, G = C.github;
  const KANTE = 1600;            /* längste Seite in Bildpunkten, das reicht für den ganzen Bildschirm */
  const GUETE = 0.82;
  const AUFHEBEN = 7 * 86400000; /* so lange bleibt ein gelöschtes Bild noch auf dem Gerät, falls es zurückgeholt wird */

  const da = new Map();          /* Kennung -> { url, oben }, alles, was sich sofort zeigen lässt */
  let geladen = Promise.resolve();
  let laeuft = null, nochmal = false;

  const weg = (id) => "bilder/" + encodeURIComponent(id) + ".jpg";
  function zeige(id, daten, oben) {
    da.set(id, { url: URL.createObjectURL(new Blob([daten], { type: "image/jpeg" })), oben: oben || "" });
  }

  /* Beim Start: alles, was schon auf dem Gerät liegt */
  function lade(eintraege) {
    geladen = S.ladeBilder().then(async (alle) => {
      const stand = new Map(eintraege.map((e) => [e.id, e]));
      for (const b of alle) {
        const e = stand.get(b.id);
        if (e && e.geloescht && Date.now() - (Date.parse(e.geaendert) || 0) > AUFHEBEN) await S.loescheBild(b.id).catch(() => {});
        else if (!da.has(b.id)) zeige(b.id, b.daten, b.oben);
      }
    }).catch(() => { /* ohne diesen Speicher kommen die Bilder bei jedem Start neu aus der Ablage */ });
    return geladen;
  }

  /* ---------- Verkleinern ---------- */
  function oeffne(datei) {
    return new Promise((gut, schlecht) => {
      const url = URL.createObjectURL(datei), bild = new Image();
      bild.onload = () => { URL.revokeObjectURL(url); gut(bild); };
      bild.onerror = () => { URL.revokeObjectURL(url); schlecht(new Error("kein lesbares Bild")); };
      bild.src = url;
    });
  }
  function male(bild, breite, hoehe) {
    const c = document.createElement("canvas");
    c.width = breite;
    c.height = hoehe;
    const s = c.getContext("2d");
    s.fillStyle = "#fff"; /* für Bilder mit durchsichtigem Grund */
    s.fillRect(0, 0, breite, hoehe);
    s.imageSmoothingQuality = "high";
    s.drawImage(bild, 0, 0, breite, hoehe);
    return c;
  }
  /* Der mittlere Farbton, etwas abgedunkelt: füllt die Fläche, bis das Bild da ist */
  function farbton(c) {
    const p = male(c, 8, 8).getContext("2d").getImageData(0, 0, 8, 8).data, summe = [0, 0, 0];
    for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) summe[k] += p[i + k];
    return "#" + summe.map((x) => Math.round((x / 64) * 0.6).toString(16).padStart(2, "0")).join("");
  }
  async function verkleinere(datei) {
    const bild = await oeffne(datei);
    const b = bild.naturalWidth, h = bild.naturalHeight;
    if (!b || !h) throw new Error("Bild ohne Größe");
    const faktor = Math.min(1, KANTE / Math.max(b, h));
    const breite = Math.max(1, Math.round(b * faktor)), hoehe = Math.max(1, Math.round(h * faktor));
    const c = male(bild, breite, hoehe), farbe = farbton(c);
    const blob = await new Promise((fertig) => c.toBlob(fertig, "image/jpeg", GUETE));
    c.width = c.height = 0; /* gibt am iPhone den Speicher sofort frei */
    if (!blob) throw new Error("Bild lässt sich nicht verkleinern");
    return { daten: await blob.arrayBuffer(), breite, hoehe, farbe };
  }

  /* Ein neues Bild vom Gerät. Liefert die Angaben für den Eintrag. */
  async function nimmAuf(id, datei) {
    const v = await verkleinere(datei);
    await S.speichereBild({ id, daten: v.daten, oben: "" });
    zeige(id, v.daten, "");
    /* Bittet den Browser, die Bilder nicht von allein wegzuräumen */
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return { breite: v.breite, hoehe: v.hoehe, farbe: v.farbe };
  }

  /* ---------- Abgleich ---------- */
  const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

  async function hochladen(z, id, daten) {
    for (let versuch = 0; ; versuch++) {
      try {
        await G.schreibeBild(z, weg(id), daten);
        return;
      } catch (f) {
        if (f.art !== "konflikt") throw f;
        /* 422: Die Datei gibt es schon, zum Beispiel weil die Antwort beim letzten Mal verloren ging. Sonst speichert gerade jemand anderes. */
        if (f.status === 422 && (await G.leseBild(z, weg(id))).byteLength === daten.byteLength) return;
        if (versuch >= 4) throw f;
        await warte(500 * Math.pow(2, versuch) * (0.7 + Math.random() * 0.6));
      }
    }
  }

  async function durchgang(z, eintraege, gilt, neu) {
    await geladen;
    for (const e of eintraege().filter((x) => !x.geloescht)) {
      const hier = da.get(e.id);
      if (!hier || hier.oben === z.besitzer) continue;
      const b = await S.ladeBild(e.id);
      if (!b) continue;
      await hochladen(z, e.id, b.daten);
      hier.oben = z.besitzer;
      await S.speichereBild({ id: e.id, daten: b.daten, oben: z.besitzer });
      if (!gilt()) return;
      neu();
    }
    for (const e of eintraege().filter((x) => !x.geloescht && !da.has(x.id))) {
      let daten;
      try {
        daten = await G.leseBild(z, weg(e.id));
      } catch (f) {
        if (f.art === "fehlt") continue; /* das andere Gerät hat es noch nicht hochgeladen */
        throw f;
      }
      if (!gilt()) return;
      zeige(e.id, daten, z.besitzer);
      await S.speichereBild({ id: e.id, daten, oben: z.besitzer }).catch(() => { /* kein Platz: zeigen geht trotzdem */ });
      neu();
    }
  }

  /* eintraege: Funktion, die den jeweils neuesten Stand liefert. neu: wird nach jedem Bild gerufen. */
  function abgleiche(z, eintraege, gilt, neu) {
    if (laeuft) { nochmal = true; return laeuft; }
    laeuft = durchgang(z, eintraege, gilt, neu).catch((f) => {
      if (!f.art && window.console) console.error(f);
      nochmal = false; /* der nächste Abgleich versucht es wieder */
    }).then(() => {
      laeuft = null;
      if (nochmal && gilt()) { nochmal = false; return abgleiche(z, eintraege, gilt, neu); }
    });
    return laeuft;
  }

  C.bilder = {
    lade, nimmAuf, abgleiche,
    url: (id) => (da.has(id) ? da.get(id).url : ""),
    /* Wie viele Bilder liegen bisher nur auf diesem Gerät? */
    offen: (besitzer, eintraege) => eintraege.filter((e) => !e.geloescht && da.has(e.id) && da.get(e.id).oben !== besitzer).length,
    /* Für die Beispieldaten: fertige Adressen, ohne Speicher */
    vorgeben: (id, url) => da.set(id, { url, oben: "" })
  };
})();
