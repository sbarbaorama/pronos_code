import test from "node:test";
import assert from "node:assert/strict";
import { archivio, inFila, perTipologia, perEsito, giorni, giornoIniziale, tipoDi, conta } from "../js/archivio.js";

const mk = (chiave, mercato, selezione, prob, esito, risultato = "2-0", extra = {}) => ({ id: `mk-${chiave}`, progetto: "mercati", tipo: "singola", sport: "Calcio", quando: "2026-12-26T13:30", giorno: "2026-12-26",
  evento: "Aston Villa - Leeds", comp: "Premier League", risultato, scelte: [{ chiave, mercato, selezione, prob, quota: null, esito }], ...extra });
const doppie = (e = ["won", "lost", "won"], ris = "2-0", extra = {}) => [["1X", 71.6], ["X2", 57.5], ["12", 71]].map(([s, p], i) => mk(`dc${s}`, "Doppia chance", s, p, e[i], ris, extra));
const doc = (mercati, altri = {}) => ({ progetti: { mercati: { pronostici: mercati }, ...altri } });
const di = (p, tipo) => p.pron.find((r) => r.tipo === tipo);

test("per ogni tipo resta il pronostico piu' probabile, non tutti i lati", () => {
  const { partite: [p] } = archivio(doc([mk("over25", "Over/Under", "Over 2.5", 43, "lost"), mk("under25", "Over/Under", "Under 2.5", 57, "won"), mk("over", "Over/Under", "Over 1.5", 69, "won")]));
  assert.equal(di(p, "Over/Under 2.5").selezione, "Under 2.5");
  assert.equal(p.pron.length, 2);
  assert.deepEqual([p.conto.vinti, p.conto.chiusi], [2, 2]);
});

test("il segno 1X2 si ricava dalle doppie chance e si chiude col risultato", () => {
  const a = di(archivio(doc(doppie())).partite[0], "1X2");
  assert.deepEqual([a.selezione, a.prob, a.esito], ["1", 42.5, "won"]);
  assert.equal(di(archivio(doc(doppie(["lost", "won", "won"], "0-1"))).partite[0], "1X2").esito, "lost");
  assert.equal(di(archivio(doc(doppie([null, null, null], null))).partite[0], "1X2").esito, null);
  assert.equal(di(archivio(doc(doppie(["void", "void", "void"], null))).partite[0], "1X2").esito, "void");
  assert.equal(di(archivio(doc(doppie().slice(0, 1))).partite[0], "1X2"), undefined);
});

test("primo tempo ed esatto: il pronostico mostrato dall'app", () => {
  const { partite: [p] } = archivio(doc([mk("pt_u25", "Primo tempo", "Under 2.5 1T", 90, "won", "2-0 (1T 2-0)"), mk("pt_u15", "Primo tempo", "Under 1.5 1T", 69, "lost", "2-0 (1T 2-0)"),
    mk("esatto", "Risultato esatto", "2-0", 9, "won"), mk("esatto2", "Risultato esatto", "1-1", 14, "lost"), mk("corner_o", "Corner", "Over 6.5 corner", 81, "won", "10 corner")]));
  assert.equal(di(p, "Primo tempo").selezione, "Under 1.5 1T");
  assert.equal(di(p, "Risultato esatto").selezione, "2-0");
  assert.deepEqual([p.risultato, p.primoTempo, p.corner], ["2-0", "2-0", 10]);
});

test("restano fuori le partite solo corner e quelle dopo il giorno indicato", () => {
  assert.equal(archivio(doc([mk("corner_o", "Corner", "Over 6.5 corner", 81, "won", "10 corner")])).partite.length, 0);
  assert.equal(archivio(doc(doppie()), "2026-12-25").partite.length, 0);
  assert.equal(archivio(doc(doppie()), "2026-12-26").partite.length, 1);
});

test("la giocata della VM segna il pronostico uguale; diversa, si aggiunge senza cambiare la tabella", () => {
  const g = (selezione, esito) => ({ betwin: { pronostici: [{ ...mk("singola", "1X2", selezione, 50, esito), progetto: "betwin", scelte: [{ mercato: "1X2", selezione, prob: 50, quota: 1.9, esito }] }] } });
  const uguale = archivio(doc(doppie(), g("1", "won"))).partite[0];
  assert.deepEqual([di(uguale, "1X2").giocata, di(uguale, "1X2").quota, uguale.pron.length], [true, 1.9, 2]);
  const diversa = archivio(doc(doppie(), g("2", "lost"))).partite[0];
  assert.equal(diversa.pron.length, 3);
  assert.equal(diversa.celle[0].selezione, "1");
});

test("bollette e segnali live stanno solo per tipo", () => {
  const a = archivio(doc(doppie(), { totalcorner: { pronostici: [{ tipo: "segnale", sport: "Calcio", quando: "2026-12-26T15:00", evento: "A - B", scelte: [{ mercato: "Over/Under", selezione: "Over 0.5", esito: "won" }] }] },
    mista: { pronostici: [{ tipo: "bolletta", sport: "Misto", giorno: "2026-12-26", evento: "Mista", scelte: [{ mercato: "Multipla", selezione: "1 + X", prob: 60, quota: 1.6, esito: "lost" }] }] } }));
  assert.equal(a.partite.length, 1);
  assert.deepEqual(perTipologia(inFila(a)).map((t) => t.k), ["Calcio|1X2", "Calcio|Doppia chance", "Calcio|Live · Over/Under", "Misto|Bollette"]);
});

test("conti, esiti e giorni", () => {
  assert.deepEqual(conta([{ esito: "won", prob: 60 }, { esito: "lost", prob: 50 }, { esito: "void", prob: 90 }, { esito: null, prob: 80 }]), { totale: 4, chiusi: 2, vinti: 1, persi: 1, pct: 50, previsti: 55 });
  const a = archivio(doc([...doppie(), ...doppie([null, null, null], null, { quando: "2026-12-27T13:30" })]));
  const gg = giorni(a.partite, "Calcio");
  assert.deepEqual(gg.map((g) => [g.giorno, g.n, g.chiuse]), [["2026-12-27", 1, 0], ["2026-12-26", 1, 1]]);
  assert.equal(giornoIniziale(gg), "2026-12-26");
  assert.deepEqual(perEsito(perTipologia(inFila(a))[0].righe).map((e) => [e.esito, e.vinti, e.chiusi]), [["1", 1, 1]]);
  assert.equal(tipoDi("Over/Under", "Over 2.5"), "Over/Under 2.5");
  assert.deepEqual([archivio(null).partite, archivio({}).altri], [[], []]);
});
