import test from "node:test";
import assert from "node:assert/strict";
import { partiteSet, perSet, adattaSet, quotaMinima, giocata, testoSet } from "../js/set.js";
import { contiPareggi } from "../js/pareggi.js";
import { setParams } from "../js/bankbet.js";

const COL = ["date", "league", "home", "away", "p_home", "q_home", "q_away"];
const sec = (...righe) => ({ id: "volley_tutte", colonne: COL, righe });
const m = (n, p3, q, p31 = 0.27) => ({ ref: n, partita: `${n} - Ospite`, quando: "2026-12-29 18:00", giorno: "2026-12-29", lega: "A1", fav: n, q, tre: { id: "3-0", p: p3 }, uno: { id: "3-1", p: p31 } });

test("favorita in casa 3-0, fuori 0-3; righe senza probabilita' saltate", () => {
  const [a, b, ...resto] = partiteSet(sec(["2026-12-29 18:00", "A1", "Hradok", "Trnava", "0.091", "5", "1.16"], ["2026-12-29T19:30", "A1", "Beziers", "Nantes", "0.877", "1.16", ""], ["2026-12-29 19:30", "A1", "X", "Y", "", "", ""]));
  assert.deepEqual([a.tre.id, a.uno.id, a.fav, a.q], ["0-3", "1-3", "Trnava", 1.16]);
  assert.deepEqual([b.tre.id, b.quando, b.q, resto.length], ["3-0", "2026-12-29 19:30", 1.16, 0]);
  assert.ok(Math.abs(a.tre.p - 0.52) < 0.01 && Math.abs(b.tre.p - 0.46) < 0.01, `${a.tre.p} ${b.tre.p}`); // i numeri della VM
  assert.deepEqual(partiteSet(undefined), []);
});

test("prima la fascia 1,10-1,30, poi le quote piu' basse; senza quota o sotto il 45% solo a mano", () => {
  const l = [m("senza", 0.8, null), m("bassa1", 0.7, 1.03), m("bassa2", 0.6, 1.08), m("fascia1", 0.46, 1.2), m("fascia2", 0.52, 1.16), m("poco", 0.44, 1.2), m("alta", 0.5, 1.4)];
  assert.deepEqual(perSet(l).map((x) => x.ref), ["fascia2", "fascia1", "bassa2", "bassa1", "senza", "alta", "poco"]);
  assert.deepEqual(l.filter(adattaSet).length, 4);
});

test("una giocata per partita: il 3-1 solo se la sua quota conviene di piu'", () => {
  const x = m("a", 0.5, 1.16);
  assert.deepEqual([quotaMinima(0.5), quotaMinima(0.27)], [2, 3.704]);
  const di = (q) => { const g = giocata(x, q); return [g.id, g.quota, g.stimata, g.conviene]; };
  assert.deepEqual(di(), ["3-0", 2, true, true]);
  assert.deepEqual(di({ tre: 2.2, uno: 3 }), ["3-0", 2.2, false, true]);
  assert.deepEqual(di({ tre: 1.9, uno: 3 }), ["3-0", 1.9, false, false]); // nessuno dei due conviene: resta, segnato
  assert.deepEqual(di({ tre: 2.2, uno: 4.5 }), ["3-1", 4.5, false, true]);
  assert.deepEqual(di({ uno: 3.8 }), ["3-1", 3.8, false, true]);
});

test("conti con le probabilita' della giocata e invio a BankBet", () => {
  const g = [giocata(m("a", 0.5, 1.16), { tre: 2.2 }), giocata(m("b", 0.5, 1.16), { tre: 2.2 }), giocata(m("c", 0.5, 1.16))];
  const c = contiPareggi(g, 1);
  assert.ok(Math.abs(c.vincere - 0.5) < 1e-12 && Math.abs(c.torna - (1.21 + 1.1 + 1.1) / 3) < 1e-12 && c.tornaBook === null);
  const p = setParams(g, 1, 0.5), s = JSON.parse(p.sis);
  assert.deepEqual([p.sport, p.ev, p.su, p.col], ["Pallavolo", "Set pallavolo 29/12 (3 partite a coppie)", "2", "1"]);
  assert.deepEqual([s[0].p, s[2].p], [[{ m: "Risultato esatto", s: "3-0", o: 2.2 }], [{ m: "Risultato esatto", s: "3-0", o: 0 }]]);
  const t = setParams(g.slice(0, 2), 1, 0.25);
  assert.deepEqual([t.sport, t.odds, t.sis, JSON.parse(t.legs).length], ["Pallavolo", "4.84", undefined, 2]);
  assert.match(testoSet(g), /tutte le coppie:\na - Ospite: 3-0\n[^]*c - Ospite: 3-0 \(quota minima 2,00\)/);
});
