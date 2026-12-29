import { test } from "node:test";
import assert from "node:assert/strict";
import { contiCassa, consiglia, profitto, REGOLE } from "../js/cassa.js";

const ora = new Date(2026, 11, 29, 18);
const conto = (saldo, x = {}) => ({ nome: "Bet365", saldo, inGioco: 0, oggi: 0, disponibile: saldo, ...x });

test("i conti sono quelli con un movimento, con qualunque nome, e contano le scommesse aperte e quelle di oggi", () => {
  const doc = {
    transactions: [{ type: "deposit", bookmaker: "Bet365", amount: 100 }, { type: "deposit", bookmaker: "Snai", amount: 50 }, { type: "transfer", from: "Bet365", to: "Snai", amount: 10 }, { type: "withdrawal", bookmaker: "Snai", amount: 5 }],
    bets: [
      { bookmaker: "bet365", stake: 10, odds: 2, status: "won", createdAt: "2026-12-01T10:00:00Z" },
      { bookmaker: "Bet365", stake: 4, odds: 2, status: "pending", createdAt: ora.toISOString() },
      { bookmaker: "Snai", stake: 5, odds: 2, status: "pending", freebet: true, createdAt: ora.toISOString() },
      { bookmaker: "Goldbet", stake: 5, odds: 2, status: "lost", date: "2026-12-29" },
    ],
  };
  assert.deepEqual(contiCassa(doc, ora), [{ nome: "Bet365", saldo: 100, inGioco: 4, oggi: 4, disponibile: 96 }, { nome: "Snai", saldo: 55, inGioco: 0, oggi: 0, disponibile: 55 }]);
  assert.deepEqual(contiCassa(null), []);
});

test("profitto: incasso scritto a mano, rimborso, mezza vinta e sistema vinto contano come in BankBet", () => {
  assert.equal(profitto({ stake: 10, odds: 3, status: "won", payout: 25 }), 15);
  assert.equal(profitto({ stake: 10, odds: 3, status: "void" }), 0);
  assert.equal(profitto({ stake: 10, odds: 3, status: "half_won" }), 10);
  assert.equal(profitto({ stake: 10, odds: 3, status: "lost", freebet: true }) + 0, 0);
  const e = (odds, status) => ({ esiti: [{ odds, status }] });
  assert.equal(profitto({ stake: 3, status: "won", sistema: { colonna: 1, taglia: 2, partite: [e(2, "won"), e(3, "won"), e(4, "lost")] } }), 3); // una colonna su tre
});

test("puntata: 1% del saldo, meta' se la giocata non rende o non si sa, diversa per ogni conto", () => {
  assert.equal(consiglia(conto(100), { resa: 1.1 }).spesa, 1);
  assert.equal(consiglia(conto(100), { resa: 0.9 }).spesa, 0.5);
  assert.equal(consiglia(conto(100)).spesa, 0.5);
  assert.deepEqual(consiglia(conto(20, { nome: "Sisal" }), { resa: 1.1 }), { pezzo: 1, spesa: 1, motivo: "minimo" });
});

test("sistema e bollette: la percentuale e' sulla spesa del sistema, su ogni bolletta se sono separate", () => {
  assert.deepEqual(consiglia(conto(1000), { pezzi: 6, sistema: true, resa: 1.1 }), { pezzo: 1.66, spesa: 9.96, motivo: "" });
  assert.deepEqual(consiglia(conto(1000), { pezzi: 3, separate: 3, resa: 1.1 }), { pezzo: 10, spesa: 30, motivo: "" });
  assert.deepEqual(consiglia(conto(20, { nome: "Sisal" }), { pezzi: 16, sistema: true, resa: 0.8 }), { pezzo: 0.13, spesa: 2.08, motivo: "minimo" });
});

test("tetto del giorno: riduce la puntata, poi dice basta; il minimo e' ammesso solo come prima giocata e solo fino al 10%", () => {
  assert.deepEqual(consiglia(conto(100, { oggi: 4.4 }), { resa: 1.1 }), { pezzo: 0.6, spesa: 0.6, motivo: "tetto" });
  assert.deepEqual(consiglia(conto(100, { oggi: 5 }), { resa: 1.1 }), { pezzo: 0, spesa: 0, motivo: "tetto" });
  assert.equal(consiglia(conto(15, { nome: "Sisal" }), { resa: 1.1 }).spesa, 1);
  assert.equal(consiglia(conto(15, { nome: "Sisal", oggi: 1 }), { resa: 1.1 }).motivo, "tetto");
  assert.equal(consiglia(conto(8, { nome: "Sisal" }), { resa: 1.1 }).motivo, "piccolo");
  assert.equal(consiglia(conto(0)).motivo, "vuoto");
  assert.equal(consiglia(conto(100, { disponibile: 0.2 }), { resa: 1.1 }).motivo, "vuoto");
  assert.equal(consiglia(conto(100), { resa: 1.1, regole: { ...REGOLE, perc: 3 } }).spesa, 3);
});
