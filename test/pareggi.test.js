import test from "node:test";
import assert from "node:assert/strict";
import { coppie, contiPareggi, perX, pXBook, adattaX, pareggioProbabile } from "../js/pareggi.js";
import { pareggiParams } from "../js/bankbet.js";

const m = (n, p, q = 3.2, unica = true) => ({ ref: n, partita: `${n} - Ospite`, quando: "2026-12-29 20:45", giorno: "2026-12-29", lega: "Serie B", unica, es: { X: { p, q } } });
const g = (...l) => l.map(([p, quota], k) => ({ m: m(`P${k}`, p, quota), quota }));

test("tutte le coppie: 3, 6 e 10", () => {
  assert.deepEqual([2, 3, 4, 5].map((n) => coppie(n).length), [1, 3, 6, 10]);
  assert.deepEqual(coppie(3), [[0, 1], [0, 2], [1, 2]]);
  assert.deepEqual([coppie(0), coppie(1)], [[], []]);
});

test("le partite sono ordinate dalla X piu' probabile, senza quelle prive di quote", () => {
  assert.deepEqual(perX([m("a", 0.27), m("b", 0.31), m("c", 0.4, 3, false), m("d", 0.29, null)]).map((x) => x.ref), ["b", "a"]);
  assert.deepEqual([adattaX(m("a", 0.28)), adattaX(m("a", 0.279)), pareggioProbabile(m("a", 0.3)), pareggioProbabile(m("a", 0.3, 3, false))], [true, false, true, false]);
});

test("conti: spesa, incassi con 2 e 3 pareggi, ritorno medio", () => {
  const c = contiPareggi(g([0.3, 3], [0.3, 3], [0.3, 3], [0.3, 3]), 0.5);
  assert.equal(c.spesa, 3);
  assert.deepEqual(c.con, { 2: [4.5, 4.5], 3: [13.5, 13.5], 4: [27, 27] });
  assert.ok(Math.abs(c.vincere - (1 - 0.7 ** 4 - 4 * 0.3 * 0.7 ** 3)) < 1e-12 && Math.abs(c.riprendere - c.vincere) < 1e-12);
  assert.ok(Math.abs(c.torna - 0.81) < 1e-12); // ogni coppia rende (0,3 x 3)^2
  const d = contiPareggi(g([0.3, 3], [0.2, 4], [0.25, 5]), 1);
  assert.deepEqual(d.con[2], [12, 20]);
  // con 5 partite due pareggi a quota 3 (9) non riprendono la spesa (10)
  const e = contiPareggi(g(...Array(5).fill([0.3, 3])), 1);
  assert.ok(e.riprendere < e.vincere);
  assert.deepEqual([contiPareggi([], 1).torna, contiPareggi(g([0.3, 3]), 1).vincere], [null, 0]);
});

test("il ritorno secondo Bet365 toglie il margine dalle quote", () => {
  const q = (x) => ({ m: { es: { 1: { q: 2.5 }, X: { p: 0.3, q: 3 }, 2: { q: 3 } } }, quota: x }), p = 1 / 3 / (0.4 + 2 / 3);
  assert.ok(Math.abs(pXBook(q(3).m) - p) < 1e-12);
  assert.ok(Math.abs(contiPareggi([q(3), q(3)], 1).tornaBook - (p * 3) ** 2) < 1e-12);
  assert.equal(contiPareggi(g([0.3, 3], [0.3, 3]), 1).tornaBook, null);
});

test("BankBet: ogni coppia e' una doppia di X", () => {
  const p = pareggiParams([{ m: m("A", 0.3), quota: 3.2, stimata: true }, { m: m("B", 0.3), quota: 3, stimata: false }], 2, 6, 0.5, 0.09);
  assert.deepEqual([p.ev, p.odds, p.stake, p.book, p.prob, p.tags], ["Pareggi 29/12, coppia 2 di 6", "9.60", "0.50", "Sisal", "9", "pareggi app"]);
  assert.deepEqual(JSON.parse(p.legs).map((x) => [x.m, x.s, x.o]), [["1X2", "X", 3.2], ["1X2", "X", 3]]);
  assert.ok(p.note);
});
