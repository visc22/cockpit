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
    neu("w1", "Krafttraining", "Woche", "Sport", "X-mal pro Woche", 4);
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

    /* Krafttraining: frühere Wochen drei- bis viermal, diese Woche Montag und Mittwoch */
    const tagDerWoche = L.wochentag(heute);
    [0, 2].forEach((wt) => { if (wt < tagDerWoche) haken("w1", tagDerWoche - wt); });
    [1, 3, 4, 6].forEach((wt) => haken("w1", tagDerWoche + 7 - wt));
    [0, 2, 5].forEach((wt) => haken("w1", tagDerWoche + 14 - wt));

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

    return {
      version: 2, beispiel: true, beispielStand: STAND, routinen, erledigt, todos, ziele, zieleStart: true,
      leitsatz: "Jemand, der seine Dinge im Griff hat, verlässlich ist und abends ruhig einschläft."
    };
  }

  /* Wird erhöht, wenn sich die Beispieldaten ändern. Ältere gespeicherte Beispieldaten werden dann ersetzt. */
  const STAND = 3;
  erzeuge.stand = STAND;
  C.beispieldaten = erzeuge;
})();
