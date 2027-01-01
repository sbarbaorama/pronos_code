import test from "node:test";
import assert from "node:assert/strict";
import { BASE, BASE_CICLO, nuovoPiano, conto, nuovaGiocata, conGiocata, conEsito, daMultipla, ostacolo, posti, prossima, proponi, controlla } from "../js/masaniello.js";
import { allinea, daBankbet, idScommessa, idPiano, segnaScommessa, togliScommessa } from "../js/registro.js";

const ora = new Date(2026, 11, 29, 18), t = ora.getTime();
const gamba = (e, o = 1.4, extra = {}) => ({ e, m: "1X2", s: "1", o, p: 70, q: "2026-12-30 20:45", sp: "Calcio", l: "Serie A", ...extra });
const nuovo = (x = {}) => nuovoPiano({ ...BASE, tipo: "classico", prova: false, conto: "Bet365", ...x }, "Normale", ora, "p1");
const ciclo = (x = {}) => nuovoPiano({ ...BASE, ...BASE_CICLO, tipo: "ciclo", ciclo: "fibonacci", qMin: 1.9, qMax: 2.2, quota: 2, prova: false, conto: "Sisal", ...x }, "Fibonacci", ora, "c1");
const gioca = (p, legs, id, euro) => { const x = daMultipla(legs), k = conto(p), s = k.cassetti[0]; return conGiocata(p, nuovaGiocata(x, { giro: s.giro, euro: euro ?? prossima(p, k, s, x.quota).euro }, ora, id)); };
const vuoto = { version: 1, bets: [], transactions: [], masaniello: [], cycles: [], deleted: {}, settings: { a: 1 } };

test("le partite della multipla entrano nel piano come una giocata sola", () => {
  const p = gioca(ciclo(), [gamba("A - B"), gamba("C - D", 1.45, { f: ["x"], x: "won" })], "g1");
  assert.equal(p.giocate.length, 1);
  assert.equal(p.giocate[0].o, 2.03);
  assert.equal(p.giocate[0].euro, 5);
  assert.equal(p.giocate[0].gambe[1].x, undefined);
  assert.equal(p.giocate[0].gambe[1].f, undefined);
  assert.match(ostacolo(p, conto(p).cassetti[0], daMultipla([gamba("E - F")])), /in corso/);
  const q = conEsito(p, "g1", "won");
  assert.match(ostacolo(ciclo({ target: 500 }), conto(ciclo()).cassetti[0], daMultipla([gamba("E - F", 0)])), /quota/);
  assert.match(ostacolo(ciclo(), conto(ciclo()).cassetti[0], daMultipla([gamba("E - F", 2, { s: "" })])), /scelta/);
  assert.match(ostacolo(q, conto(ciclo()).cassetti[0], daMultipla([gamba("A - B")])), /A - B è già/);
});

test("posti: i cassetti liberi, uno solo se non ce ne sono, niente piani chiusi", () => {
  const p = nuovoPiano({ ...BASE, tipo: "cassetti" }, "A", ora, "k");
  assert.equal(posti([p, { ...p, chiuso: "x" }]).length, 4);
  assert.equal(posti([gioca(ciclo(), [gamba("A - B", 2)], "g")]).length, 1);
});

test("cicli: di partenza 2 o 3 partite come al mattino, mai una sola", () => {
  const p = ciclo(), pool = [1.42, 1.43, 1.44, 2, 1.25, 1.26, 1.27].map((quota, i) => ({ partita: `A${i} - B`, mercato: "1X2", selezione: "1", quando: "2026-12-30 20:45", sport: "Calcio", quota, prob: 102 / quota }));
  assert.equal(p.partite, 23);
  assert.equal(controlla(p), "");
  assert.deepEqual([...new Set(proponi(pool, p, "libero", undefined, ora).map((x) => x.gambe.length))].sort(), [2, 3]);
  assert.ok(proponi(pool, { ...p, partite: 0 }, "libero", undefined, ora).some((x) => x.gambe.length === 1));
});

test("BankBet: un piano vero ci va con le sue giocate, una volta sola; uno di prova no", () => {
  const p = gioca(ciclo(), [gamba("A - B"), gamba("C - D", 1.45)], "g1"), d = allinea(vuoto, [p, nuovo({ prova: true })], undefined, ora), [b] = d.bets;
  assert.equal(d.bets.length, 1);
  assert.deepEqual([b.id, b.stake, b.odds, b.bookmaker, b.strategy, b.cycleId, b.status, b.legs.length, b.date, b.updatedAt], ["pr-g1", 5, 2.03, "Sisal", "cycle", "pr-c1", "pending", 2, "2026-12-30", t]);
  assert.deepEqual(d.masaniello, []);
  assert.deepEqual([d.cycles[0].id, d.cycles[0].da, d.cycles[0].capital, d.cycles[0].stato], ["pr-c1", "pronos", 100, ""]);
  assert.deepEqual(d.settings, { a: 1 });
  assert.equal(allinea(d, [p], undefined, new Date(t + 1e6)), d);
  const m = allinea(vuoto, [gioca(nuovo(), [gamba("A - B", 1.6)], "m1", 7)], undefined, ora);
  assert.deepEqual([m.bets[0].event, m.bets[0].market, m.bets[0].selection, m.bets[0].legs.length, m.bets[0].masanielloId], ["A - B", "1X2", "1", 0, "pr-p1"]);
});

test("BankBet tiene i risultati: esito, puntata, quota e incasso tornano nel piano e fanno la puntata dopo", () => {
  const p = gioca(ciclo(), [gamba("A - B", 2)], "g1"), d = allinea(vuoto, [p], undefined, ora), con = (x) => daBankbet([p], { ...d, bets: [{ ...d.bets[0], ...x }] })[0];
  assert.equal(daBankbet([p], d)[0], p);
  let k = conto(con({ status: "lost", stake: 6 }));
  assert.deepEqual([k.cassa, k.cassetti[0].ciclo.passo], [94, 1]);
  assert.equal(conto(con({ status: "won", payout: 10.5 })).cassa, 105.5);
  k = conto(con({ status: "cashout", payout: 3 }));
  assert.deepEqual([k.cassa, k.cassetti[0].errori], [98, 1]);
  assert.equal(conto(con({ status: "void" })).cassetti[0].i, 0);
  const vinta = con({ status: "won" });
  assert.equal(conto(vinta).cassa, 105);
  assert.equal(conto(daBankbet([vinta], d)[0]).cassa, 100); // rimessa in corso in BankBet
});

test("esito e annullamento da Pronos: la scommessa cambia, e una tolta non torna", () => {
  const p = gioca(ciclo(), [gamba("A - B"), gamba("C - D", 1.45)], "g1"), d = allinea(vuoto, [p], undefined, ora), g = p.giocate[0];
  const v = segnaScommessa(d, g, "won", ora).bets[0];
  assert.deepEqual([v.status, v.settledDate, v.legs.map((l) => l.status).join()], ["won", "2026-12-29", "won,won"]);
  assert.equal(segnaScommessa({ ...d, bets: [v] }, g, "", ora).bets[0].settledDate, "");
  const via = togliScommessa(d, g, ora);
  assert.equal(via.bets.length, 0);
  assert.equal(via.deleted[idScommessa(g)], t);
  assert.equal(allinea(via, [p], undefined, ora).bets.length, 0);
  assert.equal(daBankbet([p], via)[0].giocate.length, 0);
});

test("la scheda del piano segue nome, soldi e chiusura", () => {
  const p = nuovo(), d = allinea(vuoto, [p], undefined, ora), e = allinea(d, [{ ...p, nome: "Mio", chiuso: "x" }], undefined, ora);
  assert.equal(e.masaniello.length, 1);
  assert.deepEqual([e.masaniello[0].id, e.masaniello[0].name, e.masaniello[0].closed, e.masaniello[0].capital], [idPiano(p), "Mio", true, 100]);
});
test("le varianti della Scalata in BankBet: un ciclo di tipo Scalata, con la sua descrizione", async () => {
  const M = await import("../js/masaniello.js"), R = await import("../js/registro.js");
  const d = (variante) => R.allinea(null, [M.nuovoPiano({ ...M.BASE, ...M.BASE_CICLO, tipo: "ciclo", variante, prova: false, conto: "Sisal", passi: 10, ritiro: 3, quota: 1.55 }, "x")]).cycles[0];
  assert.deepEqual([d("ritiro").type, d("ritiro").descr], ["ladder", "Scalata con ritiro, base 5 €, 10 vincite di fila, ritiro dopo 3, quote da 1,50 a 1,70"]);
  assert.match(d("obiettivo").descr, /^Scalata a obiettivo, base 5 €, fino a 100 €/); assert.match(d("parte").descr, /50% dell'utile da parte/);
});
