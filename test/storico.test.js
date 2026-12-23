import test from "node:test";
import assert from "node:assert/strict";

test("perMercato: centrati e previsti dei mercati calcolati dall'app; fuori dalle fasce dei modelli della VM", async () => {
  const { perMercato, fasce } = await import("../js/storico.js");
  const it = (esito) => ({ progetto: "mercati", tipo: "singola", scelte: [{ mercato: "Corner", prob: 85, esito }] });
  const pron = { progetti: { mercati: { pronostici: [it("won"), it("lost")], rendimento: { 30: { mercati: {
    Corner: { etichetta: "Corner", chiusi: 10, centrati: 8, previsti: 84.1 }, "Doppia chance": { etichetta: "Doppia chance", chiusi: 20, centrati: 15, previsti: 80 } } } } } } };
  assert.deepEqual(perMercato(pron, "30").map((x) => [x.mercato, x.pct, x.previsti]), [["Doppia chance", 75, 80], ["Corner", 80, 84.1]]);
  assert.deepEqual(perMercato(pron, "7"), []);
  assert.deepEqual(fasce(pron), []);
});

test("perTipo: tutti i progetti per sport e tipo, con esiti, utile e ultimi 7 giorni", async () => {
  const { perTipo } = await import("../js/storico.js");
  const it = (progetto, giorno, sport, mercato, selezione, esito, extra = {}) => ({ progetto, giorno, sport, tipo: "singola", evento: "Inter - Lecce",
    scelte: [{ mercato, selezione, esito, prob: 80, quota: 1.5 }], ...extra });
  const pron = { progetti: {
    betwin: { pronostici: [it("betwin", "2026-12-13", "Calcio", "Over/Under", "Over 2.5", "won"), it("betwin", "2026-11-20", "Calcio", "Over/Under", "Over 2.5", "lost"),
      it("betwin", "2026-12-13", "Calcio", "1X2", "Inter", "won"),
      { progetto: "betwin", giorno: "2026-12-13", sport: "Calcio", tipo: "bolletta", comp: "2 selezioni", scelte: [{ mercato: "Multipla", esito: "lost", quota: 2, prob: 50 }] }] },
    mercati: { pronostici: [it("mercati", "2026-12-12", "Calcio", "Over/Under", "Under 3.5", "won", { scelte: [{ mercato: "Over/Under", selezione: "Under 3.5", esito: "won", prob: 70, quota: null }] }),
      it("mercati", "2026-12-12", "Calcio", "Corner", "Over 6.5 corner", "void")] } } };
  const { righe, dal } = perTipo(pron, "30", "2026-12-14");
  assert.equal(dal, "2026-11-20");
  assert.deepEqual(righe.map((r) => [r.sport, r.tipo, r.chiusi]), [["Calcio", "1X2", 1], ["Calcio", "Over/Under", 3], ["Calcio", "Bollette", 1]]);
  const ou = righe.find((r) => r.tipo === "Over/Under");
  assert.deepEqual([ou.vinte, ou.pct, ou.previsti, ou.profitto, ou.roi, ou.conQuota], [2, 66.7, 76.7, -0.5, -25, 2]);
  assert.deepEqual(ou.recenti, { chiusi: 2, pct: 100 });
  assert.deepEqual(ou.esiti.map((e) => [e.esito, e.chiusi]), [["Over 2.5", 2], ["Under 3.5", 1]]);
  assert.deepEqual(ou.fonti.sort(), ["Calcio (Betwin)", "Mercati calcolati dall'app"]);
  assert.equal(righe[0].esiti[0].esito, "1 (casa)");
  assert.equal(perTipo(pron, "7", "2026-12-14").righe.find((r) => r.tipo === "Over/Under").chiusi, 2);
});

test("serveCompleto: solo per gambe finite, recenti e ancora senza esito", async () => {
  const { serveCompleto, indiceEsiti } = await import("../js/storico.js");
  const adesso = new Date(2026, 11, 23, 20, 0), vuoto = new Map();
  const b = (q, x) => [{ gambe: [{ q, e: "A - B", m: "Multigol", s: "2-4", x }] }];
  assert.equal(serveCompleto(b("2026-12-22 18:00"), vuoto, adesso), true);
  assert.equal(serveCompleto(b("2026-12-22 18:00", "won"), vuoto, adesso), false); // segnato a mano
  assert.equal(serveCompleto(b("2026-12-23 19:00"), vuoto, adesso), false); // in corso
  assert.equal(serveCompleto(b("2026-10-01 18:00"), vuoto, adesso), false); // la VM non lo tiene piu'
  const idx = indiceEsiti({ progetti: { mercati: { pronostici: [{ tipo: "singola", quando: "2026-12-22T18:00", evento: "A - B", scelte: [{ mercato: "Multigol", selezione: "2-4", esito: "won" }] }] } } });
  assert.equal(serveCompleto(b("2026-12-22 18:00"), idx, adesso), false);
});
