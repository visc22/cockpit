/* Spricht mit GitHub: liest und schreibt Dateien im privaten Daten-Repository.
   Weiß nichts über den Inhalt. Wer wann abgleicht und wie zusammengeführt wird, steht in abgleich.js.

   Fehler haben immer ein Feld "art":
   netz, schluessel, rechte, fehlt, oeffentlich, konflikt, bremse, stoerung */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});
  const API = "https://api.github.com";
  const REPO = "cockpit-daten";
  const GEDULD = 20000; /* so lange wird auf eine Antwort gewartet */
  const GEDULD_BILD = 90000; /* ein Bild braucht unterwegs länger */

  function fehler(art, status) {
    const f = new Error("GitHub: " + art + (status ? " (" + status + ")" : ""));
    f.art = art;
    f.status = status || 0;
    return f;
  }

  /* Umlaute gehen nur heil durch, wenn der Text vorher in UTF-8 verpackt wird */
  const zuBase64 = (text) => bytesZuBase64(new TextEncoder().encode(text));
  function bytesZuBase64(bytes) {
    let roh = "";
    for (let i = 0; i < bytes.length; i += 8192) roh += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(roh);
  }
  function ausBase64(b64) {
    const roh = atob(String(b64).replace(/\s/g, ""));
    return new TextDecoder().decode(Uint8Array.from(roh, (z) => z.charCodeAt(0)));
  }

  const repoWeg = (zugang) => "/repos/" + encodeURIComponent(zugang.besitzer) + "/" + REPO;

  async function anfrage(zugang, weg, opt) {
    const o = opt || {};
    const kopf = { Accept: o.roh ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", Authorization: "Bearer " + zugang.token };
    if (o.inhalt) kopf["Content-Type"] = "application/json";
    const abbruch = new AbortController();
    const uhr = setTimeout(() => abbruch.abort(), o.geduld || GEDULD);
    let antwort, inhalt = null;
    try {
      antwort = await fetch(API + weg, {
        method: o.methode || "GET", headers: kopf, body: o.inhalt ? JSON.stringify(o.inhalt) : undefined,
        cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", keepalive: !!o.beimVerlassen, signal: abbruch.signal
      });
      if (o.roh && antwort.ok) inhalt = await antwort.arrayBuffer();
      else if (antwort.status !== 204) inhalt = await antwort.json().catch(() => null);
    } catch (f) {
      throw fehler("netz");
    } finally {
      clearTimeout(uhr);
    }
    if (antwort.ok) {
      if (antwort.status === 204) return null;
      if (!inhalt) throw fehler("stoerung", antwort.status);
      return inhalt;
    }
    const s = antwort.status;
    if (s === 401) throw fehler("schluessel", s);
    if (s === 429 || (s === 403 && (antwort.headers.get("x-ratelimit-remaining") === "0" || antwort.headers.get("retry-after")))) throw fehler("bremse", s);
    if (s === 403) throw fehler("rechte", s);
    if (s === 404) throw fehler("fehlt", s);
    if (s === 409 || s === 422) throw fehler("konflikt", s);
    throw fehler("stoerung", s);
  }

  /* Gibt es das Repository, ist es privat, und darf der Schlüssel dort schreiben? */
  async function pruefe(zugang) {
    const r = await anfrage(zugang, repoWeg(zugang));
    if (r.private !== true) throw fehler("oeffentlich");
    if (r.permissions && r.permissions.push === false) throw fehler("rechte");
  }

  /* Liefert { text, sha } oder null, wenn es die Datei noch nicht gibt */
  async function lese(zugang, name) {
    let d;
    try {
      d = await anfrage(zugang, repoWeg(zugang) + "/contents/" + name);
    } catch (f) {
      if (f.art !== "fehlt") throw f;
      /* GitHub meldet "nicht gefunden" auch dann, wenn der Schlüssel das Repository gar nicht sehen darf */
      await pruefe(zugang);
      return null;
    }
    if (d.encoding === "base64") return { text: ausBase64(d.content), sha: d.sha };
    /* Ab 1 MB kommt der Inhalt nur noch auf diesem Weg */
    const b = await anfrage(zugang, repoWeg(zugang) + "/git/blobs/" + d.sha);
    return { text: ausBase64(b.content), sha: d.sha };
  }

  /* Schreibt nur, wenn die Datei noch auf dem Stand "sha" ist. Sonst kommt der Fehler "konflikt". Liefert den neuen Stand. */
  async function schreibe(zugang, name, text, sha, opt) {
    const inhalt = { message: "Abgleich", content: zuBase64(text) };
    if (sha) inhalt.sha = sha;
    const r = await anfrage(zugang, repoWeg(zugang) + "/contents/" + name, { methode: "PUT", inhalt, beimVerlassen: opt && opt.beimVerlassen });
    return r.content && r.content.sha;
  }

  /* Bilder: Name und Inhalt gehören fest zusammen, deshalb wird eine vorhandene Datei nie ersetzt (Fehler "konflikt", Status 422) */
  async function leseBild(zugang, name) {
    const daten = await anfrage(zugang, repoWeg(zugang) + "/contents/" + name, { roh: true, geduld: GEDULD_BILD });
    if (!daten.byteLength) throw fehler("stoerung");
    return daten;
  }
  async function schreibeBild(zugang, name, daten) {
    const inhalt = { message: "Bild", content: bytesZuBase64(new Uint8Array(daten)) };
    await anfrage(zugang, repoWeg(zugang) + "/contents/" + name, { methode: "PUT", inhalt, geduld: GEDULD_BILD });
  }

  /* Startet im Daten-Repository den Abgleich mit Notion (GitHub Action "Notion"). Er läuft dort allein weiter. */
  async function stosseAn(zugang, opt) {
    await anfrage(zugang, repoWeg(zugang) + "/dispatches", { methode: "POST", inhalt: { event_type: "notion" }, beimVerlassen: opt && opt.beimVerlassen });
  }

  C.github = { REPO, pruefe, lese, schreibe, leseBild, schreibeBild, stosseAn };
})();
