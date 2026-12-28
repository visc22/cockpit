/* Erfundene Beispieldaten. Nur für die Vorschau mit ?beispiel=1, getrennt von den echten Daten gespeichert. */
(function () {
  "use strict";
  const C = (window.Cockpit = window.Cockpit || {});

  function erzeuge(heute) {
    const L = C.logik;
    const stempel = new Date().toISOString();
    let saat = 20261224;
    const zufall = () => {
      saat = (saat * 1103515245 + 12345) & 0x7fffffff;
      return saat / 0x7fffffff;
    };

    const routinen = [];
    const neu = (id, name, block, bereich, rhythmus, anzahl, schritte) => {
      routinen.push({ id, name, block, bereich, rhythmus, anzahl: anzahl || null, reihenfolge: routinen.length + 1, schritte: schritte || "" });
    };
    neu("m1", "Glas Wasser trinken", "Morgen", "Körper & Pflege", "täglich");
    neu("m2", "Bett machen", "Morgen", "Haushalt", "täglich");
    neu("m3", "Kurz an die frische Luft", "Morgen", "Körper & Pflege", "täglich");
    neu("m4", "Hautpflege morgens", "Morgen", "Körper & Pflege", "täglich", null, "Reinigen, Serum, Sonnenschutz");
    neu("m5", "5 Minuten Achtsamkeit", "Morgen", "Kopf & Planung", "täglich");
    neu("a1", "5 Minuten aufräumen", "Abend", "Haushalt", "täglich");
    neu("a2", "Drei Prioritäten für morgen", "Abend", "Kopf & Planung", "täglich");
    neu("a3", "Hautpflege abends", "Abend", "Körper & Pflege", "täglich", null, "Reinigen, Creme");
    neu("a4", "Handy weglegen", "Abend", "Kopf & Planung", "täglich");
    neu("a5", "10 Seiten lesen", "Abend", "Kopf & Planung", "täglich");
    neu("w1", "Gym", "Woche", "Sport", "X-mal pro Woche", 4);
    neu("w2", "Bad putzen", "Woche", "Haushalt", "alle X Tage", 7);
    neu("w3", "Böden saugen", "Woche", "Haushalt", "alle X Tage", 7);
    neu("w4", "Wochenrückblick", "Woche", "Kopf & Planung", "alle X Tage", 7);
    neu("n1", "Bettwäsche wechseln", "Monat", "Haushalt", "alle X Tage", 14);
    neu("n2", "Auto waschen", "Monat", "Auto", "alle X Tage", 14);
    neu("n3", "Kühlschrank auswischen", "Monat", "Haushalt", "alle X Tage", 30);
    neu("s1", "Backofen reinigen", "Seltener", "Haushalt", "alle X Tage", 60);
    neu("s2", "Fenster putzen", "Seltener", "Haushalt", "alle X Tage", 90);

    const erledigt = [];
    const haken = (routineId, vorTagen) => {
      erledigt.push({ id: "b-" + routineId + "-" + vorTagen, routineId, tag: L.plusTage(heute, -vorTagen), zeit: stempel });
    };

    /* Tägliche Routinen: die letzten vier Wochen, mit ein paar schwächeren Tagen */
    const taeglich = routinen.filter((r) => r.rhythmus === "täglich");
    for (let vor = 27; vor >= 1; vor--) {
      const quote = vor % 6 === 4 ? 0.35 : vor % 5 === 2 ? 0.6 : 0.88;
      for (const r of taeglich) if (zufall() < quote) haken(r.id, vor);
    }
    /* Heute: die ersten drei Schritte vom Morgen sind schon erledigt */
    ["m1", "m2", "m3"].forEach((id) => haken(id, 0));

    /* Gym: frühere Wochen drei- bis viermal, diese Woche Montag und Mittwoch */
    const tagDerWoche = L.wochentag(heute);
    [0, 2].forEach((wt) => { if (wt < tagDerWoche) haken("w1", tagDerWoche - wt); });
    [1, 3, 4, 6].forEach((wt) => haken("w1", tagDerWoche + 7 - wt));
    [0, 2, 5].forEach((wt) => haken("w1", tagDerWoche + 14 - wt));
    [[1, 2, 4, 5], [0, 3], [0, 1, 3, 5, 6], [2, 4, 6], [0, 2, 3, 5]].forEach((woche, i) => woche.forEach((wt) => haken("w1", tagDerWoche + 21 + 7 * i - wt)));
    /* Fußball: nur auf der Sport-Seite, zählt nicht zum Wochenziel */
    [6, 13, 27, 34, 48].forEach((vor) => haken("sport-fussball", tagDerWoche + vor - 5));

    [8, 15, 23].forEach((vor) => haken("w2", vor));   /* Bad putzen: seit gestern fällig */
    [2, 9, 17].forEach((vor) => haken("w3", vor));
    [tagDerWoche + 1, tagDerWoche + 8, tagDerWoche + 15].forEach((vor) => haken("w4", vor));
    [10, 25].forEach((vor) => haken("n1", vor));
    [3, 20].forEach((vor) => haken("n2", vor));
    /* Kühlschrank auswischen: noch nie gemacht */
    [20, 85].forEach((vor) => haken("s1", vor));       /* zwei Einträge: noch kein Schnitt */
    [35, 130, 240].forEach((vor) => haken("s2", vor));

    const todos = [];
    const todo = (id, text, plus) => {
      todos.push({ id, text, faellig: plus === null ? null : L.plusTage(heute, plus), erledigtAm: null, angelegt: stempel.slice(0, 19) + "." + String(todos.length).padStart(3, "0") + "Z", geaendert: stempel });
    };
    todo("t1", "Rechnung überweisen", -1);
    todo("t2", "Paket zur Post bringen", 0);
    todo("t3", "Zahnarzt anrufen", 0);
    todo("t4", "Reifen wechseln", 1);
    todo("t5", "Geschenk besorgen", 2);
    todo("t6", "Wocheneinkauf planen", 3);
    todo("t7", "Fahrrad zur Inspektion bringen", 12);
    todo("t8", "Steuerunterlagen sortieren", null);

    /* Ziele: Startwert, Zielwert und ein Verlauf mit einem Stand alle neun Tage */
    const ziel = (id, name, einheit, start, soll, werte, bisIn, schritt) => ({
      id, name, einheit, start, ist: werte[werte.length - 1], soll, termin: L.plusTage(heute, bisIn), schritt, startseite: true,
      verlauf: werte.map((wert, i) => ({ tag: L.plusTage(heute, -(werte.length - 1 - i) * 9), wert })),
      angelegt: stempel.slice(0, 19) + "." + id.slice(1).padStart(3, "0") + "Z", geaendert: stempel
    });
    const ziele = [
      ziel("z1", "12 Bücher lesen", "Bücher", 0, 12, [0, 1, 2, 2, 3, 4, 5, 5, 6, 7], 190, "Heute Abend 10 Seiten"),
      ziel("z2", "Halbmarathon laufen", "km am Stück", 5, 21, [5, 6, 6, 8, 8, 10, 11, 12, 12, 14], 115, "Samstag 15 km locker"),
      ziel("z3", "Gewicht halten", "kg", 82, 78, [82, 81.6, 81.5, 81, 80.8, 80.2, 80.4, 79.8, 79.5, 79.3], 60, "Jeden Montag wiegen")
    ];

    /* Die Bilder kamen nach und nach dazu, keins davon heute. So wechselt oben jeden Tag das Bild. */
    const zielZu = { v1: "z2", v3: "z2", v5: "z1" };
    const vision = Object.keys(BILDER).map((id, i) => ({
      id, satz: BILDER[id].satz, zielId: zielZu[id] || null, breite: BILDER[id].b, hoehe: BILDER[id].h, farbe: BILDER[id].farbe,
      tag: L.plusTage(heute, -3 - i), angelegt: L.plusTage(heute, -3 - i) + "T10:00:00.000Z", geaendert: stempel
    }));

    /* Bibliothek: Titel, Namen und Texte sind erfunden */
    const bibliothek = [];
    const buch = (id, titel, art, von, kategorie, stand, vorTagen, sterne, satz, link) => bibliothek.push({
      id, titel, art, von, kategorie, link: link || "", stand, sterne: sterne || 0, satz: satz || "", fertigAm: stand === "fertig" && vorTagen !== null ? L.plusTage(heute, -vorTagen) : null,
      angelegt: L.plusTage(heute, -400 + bibliothek.length) + "T10:00:00.000Z", geaendert: stempel
    });
    buch("w01", "Langsam wird schneller", "Buch", "Jonas Feldkamp", "Beruf", "fertig", 330, 4, "Erst ordnen, dann anfangen.");
    buch("w02", "Der ruhige Kopf", "Buch", "Mara Lindholm", "Persönlichkeit", "fertig", 268, 5, "Pausen sind Teil der Arbeit, nicht das Gegenteil davon.");
    buch("w03", "Warum wir schlecht schlafen", "Video", "Kanal Nachtlabor", "Gesundheit", "fertig", 214, 3);
    buch("w04", "Geld ohne Drama", "Buch", "Tilda Brandner", "Geld", "fertig", 171, 4, "Automatisch sparen schlägt jeden Vorsatz.");
    buch("w05", "Abendrunde: Gespräche übers Anfangen", "Podcast", "Abendrunde", "Persönlichkeit", "fertig", 160, 4);
    buch("w06", "So klingt gutes Zuhören", "Artikel", "Beispielzeitung", "Kommunikation", "fertig", 96, 5, "Eine Frage mehr stellen, bevor ich antworte.");
    buch("w07", "Kleine Schritte, große Strecke", "Buch", "Emil Rasmus", "Gesundheit", "fertig", 71, 3);
    buch("w08", "Was Maschinen wirklich lernen", "Video", "Kanal Schaltkreis", "KI & Technik", "fertig", 32, 4);
    buch("w09", "Feierabend im Kopf", "Artikel", "Beispielzeitung", "Beruf", "fertig", 6, 0);
    buch("w10", "Die Stadt der Zukunft", "Podcast", "Stadtgespräch", "Gesellschaft", "will", null, 0, "", "https://example.org/podcast");
    buch("w11", "Fragen, die weiterhelfen", "Buch", "Ida Sommerfeld", "Kommunikation", "will", null);
    buch("w12", "Krafttraining richtig aufbauen", "Video", "Kanal Eisenzeit", "Gesundheit", "will", null, 0, "", "https://example.org/video");
    buch("w13", "Wie Gewohnheiten entstehen", "Artikel", "", "Persönlichkeit", "will", null, 0, "", "https://example.org/gewohnheiten");
    buch("w14", "Das leise Gespräch", "Buch", "Mara Lindholm", "Kommunikation", "laeuft", null);
    buch("w15", "Morgenlicht: Folge 12", "Podcast", "Morgenlicht", "Gesundheit", "laeuft", null, 0, "", "https://example.org/folge-12");
    const wissenTexte = {
      w02: { podcast: "https://example.org/podcast-zum-buch", zusammenfassung: "## Worum es geht\nEin voller Kopf ist kein Zeichen von Fleiß. Das Buch zeigt, wie aus Unruhe wieder Aufmerksamkeit wird.\n\n## Die drei wichtigsten Gedanken\n- **Eins nach dem anderen:** Wer zwei Dinge gleichzeitig tut, macht beide langsamer.\n- **Pausen planen:** Sie kommen in den Kalender wie ein Termin.\n- **Abends abschließen:** Drei Zeilen über den Tag, dann ist Schluss.\n\n## Was sich sofort ausprobieren lässt\nMorgens zehn Minuten ohne Handy. Nach einer Woche entscheiden, ob es bleibt." },
      w14: { zusammenfassung: "Wer leiser spricht, wird genauer gehört. Das Buch sammelt Beispiele aus Familie, Freundschaft und Beruf.\n\n- Erst wiederholen, was der andere gesagt hat\n- Dann die eigene Sicht, in einem Satz\n- Zum Schluss eine offene Frage" }
    };

    /* Schlaf, Bewegung und Gewicht, wie sie sonst vom iPhone kommen. Eine Nacht fehlt, der heutige Tag läuft noch. */
    const naechte = {}, puls = {}, atem = {}, schritte = {}, kalorien = {}, gewicht = {}, fett = {};
    [437, 402, 455, 418, 380, 476, 441, 0, 409, 462, 395, 428, 488, 415, 433].forEach((schlaf, i) => {
      if (!schlaf) return;
      const tief = Math.round(schlaf * (0.13 + (i % 4) * 0.012)), rem = Math.round(schlaf * (0.21 + (i % 3) * 0.015));
      puls[L.plusTage(heute, -i)] = 55 + ((i * 5) % 7);
      atem[L.plusTage(heute, -i)] = 14.2 + ((i * 3) % 5) / 10;
      const wach = 14 + (i % 5) * 6, von = [1398, 1421, 1446, 1379, 1488, 1410][i % 6], uhrzeit = (m) => Math.floor((m % 1440) / 60) + ":" + String(m % 60).padStart(2, "0");
      naechte[L.plusTage(heute, -i)] = { schlaf, tief, rem, leicht: schlaf - tief - rem, wach, von: uhrzeit(von), bis: uhrzeit(von + schlaf + wach) };
    });
    [2140, 9412, 7230, 11860, 6540, 8875, 10320, 5410, 7990, 9150, 12480, 6875, 8340, 7105, 9660].forEach((n, i) => {
      schritte[L.plusTage(heute, -i)] = n;
      kalorien[L.plusTage(heute, -i)] = Math.round(n * 0.052 + 40 + (i % 4) * 22);
    });
    [79.3, 79.6, 79.5, 80.1, 79.9, 80.4, 80.2, 80.8, 81, 80.7, 81.5, 81.6].forEach((kg, i) => { gewicht[L.plusTage(heute, -1 - i * 7)] = kg; });
    [17.9, 18.2, 18.6].forEach((prozent, i) => { fett[L.plusTage(heute, -1 - i * 28)] = prozent; });
    const gesundheit = { stand: stempel, naechte, puls, atem, schritte, kalorien, bewegungBis: heute, gewicht, fett, groesse: 184, fehler: null, unklar: {} };

    return {
      vision, bibliothek, gesundheit, wissenTexte, wissenLinks: [{ name: "Rezeptsammlung", neben: "Deine Sammlung in Notion", adresse: "https://example.org/rezepte" }],
      version: 2, beispiel: true, beispielStand: STAND, routinen, erledigt, todos, ziele, zieleStart: true,
      leitsatz: "Jemand, der seine Dinge im Griff hat, verlässlich ist und abends ruhig einschläft."
    };
  }

  /* Beispielbilder fürs Vision Board: gezeichnet, nicht fotografiert */
  const szene = (b, h, oben, unten, innen) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + b + '" height="' + h + '" viewBox="0 0 ' + b + " " + h + '">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + oben + '"/><stop offset="1" stop-color="' + unten + '"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>' + innen + "</svg>");
  const BILDER = {
    v1: { b: 900, h: 1200, farbe: "#7a5a63", satz: "Oben stehen und wissen: Das habe ich mir erarbeitet.", url: szene(900, 1200, "#2b3a67", "#f7b58a", '<circle cx="610" cy="470" r="86" fill="#ffe3b8"/><path d="M0 760L210 520 340 650 520 400 700 640 900 500V1200H0z" fill="#6b5b7f"/><path d="M0 900L180 740 380 880 600 690 900 880V1200H0z" fill="#3f3d5e"/><path d="M0 1040L260 900 520 1010 900 930V1200H0z" fill="#1f2440"/><path d="M520 400l-62 86 40-12 28 30 24-34 38 14z" fill="#fff" opacity=".85"/>') },
    v2: { b: 1200, h: 800, farbe: "#4a7280", satz: "Ein Haus am Wasser, morgens barfuß raus.", url: szene(1200, 800, "#86c5d8", "#fbe6c3", '<circle cx="880" cy="300" r="62" fill="#fff4d6"/><path d="M0 430H1200V800H0z" fill="#2f7f93"/><path d="M0 520H1200V800H0z" fill="#236576"/><path d="M790 430h180v8H790zM760 470h240v6H760zM810 510h140v5H810z" fill="#fff4d6" opacity=".7"/><path d="M0 700C260 600 420 640 620 720S980 790 1200 760V800H0z" fill="#e8cfa0"/><path d="M150 430V300l100-70 100 70v130z" fill="#f6f1e7"/><path d="M130 312l120-88 120 88-14 14-106-78-106 78z" fill="#54423c"/><path d="M225 350h50v80h-50z" fill="#54423c"/>') },
    v3: { b: 900, h: 1200, farbe: "#3f6a55", satz: "Ruhig laufen, bis der Kopf frei ist.", url: szene(900, 1200, "#cfe8c4", "#7fb58a", '<path d="M330 1200C380 900 470 780 450 560H500C540 780 640 900 760 1200z" fill="#e9d7b0"/><g fill="#2f6b4c"><path d="M150 180L20 640H280z"/><path d="M760 120L610 660H910z"/></g><g fill="#1f4f39"><path d="M30 420L-120 980H190z"/><path d="M860 380L690 1000H1040z"/><path d="M270 520L170 860H370z"/></g><path d="M0 860C200 820 300 900 340 1200H0zM900 900C760 880 720 980 770 1200H900z" fill="#3b7d58"/>') },
    v4: { b: 1200, h: 800, farbe: "#2a2c4d", satz: "Eine Stadt, in der ich niemanden kenne.", url: szene(1200, 800, "#12163a", "#e0708a", '<g fill="#fff" opacity=".8"><circle cx="150" cy="110" r="3"/><circle cx="420" cy="70" r="2"/><circle cx="700" cy="140" r="3"/><circle cx="960" cy="80" r="2"/><circle cx="1090" cy="190" r="3"/></g><path d="M0 800V480h110v-90h120v150h80V300h130v260h90V400h140v120h70V240l60-70 60 70v300h90V360h130v140h120v300z" fill="#1b1d44"/><g fill="#ffd38a"><path d="M340 340h18v22h-18zM382 340h18v22h-18zM340 400h18v22h-18zM382 460h18v22h-18zM560 440h18v22h-18zM610 440h18v22h-18zM560 510h18v22h-18zM770 290h16v24h-16zM812 290h16v24h-16zM770 350h16v24h-16zM812 420h16v24h-16zM980 400h18v22h-18zM1030 400h18v22h-18zM980 470h18v22h-18zM140 430h18v22h-18zM180 490h18v22h-18z"/></g>') },
    v5: { b: 900, h: 1200, farbe: "#8a6a4a", satz: "Abends lesen statt aufs Handy schauen.", url: szene(900, 1200, "#3b2a2c", "#8c5a3c", '<path d="M560 160h180l70 260H490z" fill="#ffd99a"/><path d="M640 420h20v420h-20z" fill="#241819"/><circle cx="650" cy="520" r="330" fill="#ffd99a" opacity=".14"/><path d="M0 840H900V1200H0z" fill="#241819"/><path d="M120 760h360v80H120z" fill="#b0553f"/><path d="M150 690h320v70H150z" fill="#e0b15f"/><path d="M130 630h300v60H130z" fill="#4d7d78"/><path d="M170 560c60-30 120-20 140 10 20-30 80-40 140-10v70c-60-26-120-18-140 8-20-26-80-34-140-8z" fill="#f6ecd9"/>') },
    v6: { b: 900, h: 1200, farbe: "#58707f", satz: "", url: szene(900, 1200, "#9fd0e8", "#f3e4d0", '<circle cx="230" cy="260" r="70" fill="#fff"/><path d="M0 700C220 560 420 640 560 560S820 480 900 520V1200H0z" fill="#d9a066"/><path d="M0 860C240 740 460 860 900 700V1200H0z" fill="#b97b47"/><path d="M0 1020C300 920 560 1040 900 900V1200H0z" fill="#8f5a35"/>') }
  };
  erzeuge.bilder = () => Object.keys(BILDER).map((id) => [id, BILDER[id].url]);

  /* Wird erhöht, wenn sich die Beispieldaten ändern. Ältere gespeicherte Beispieldaten werden dann ersetzt. */
  const STAND = 8;
  erzeuge.stand = STAND;
  C.beispieldaten = erzeuge;
})();
