import test from "node:test";
import assert from "node:assert/strict";
import { daXg, tuttePartite } from "../js/tutte.js";

test("daXg: 1X2 e over 1.5 da due Poisson", () => {
  const x = daXg(1.5, 1.0);
  assert.ok(Math.abs(x.p1 + x.px + x.p2 - 100) < 0.2);
  assert.ok(x.p1 > x.p2);
  assert.equal(x.o15, Math.round((1 - Math.exp(-2.5) * (1 + 2.5)) * 1000) / 10);
  assert.equal(daXg(null, 1), null);
});

const sec = (id, colonne, righe) => ({ id, colonne, righe });
const SEZ = [
  sec("calcio_dati", ["Date", "League", "Home", "Away", "Pos. casa", "Pos. ospite", "O1.5", "xG H", "xG A"], [
    ["2026-12-08 20:00", "🇮🇹 Serie A (IT)", "Inter", "Lecce", "1", "18", "80.5", "2.1", "0.7"],
    ["2026-12-08 18:00", "🇮🇹 Serie A (IT)", "Roma", "Como", "", "", "70", "1.2", "1.1"]]),
  sec("calcio_favorita", ["Date", "Home", "Away", "Segno", "Q.Bet365", "Ens 1%", "Ens X%", "Ens 2%"], [["2026-12-08 20:00", "Inter", "Lecce", "1", "1.25", "75", "15", "10"]]),
  sec("calcio_over15", ["Date", "Home", "Away", "Q.O1.5"], [["2026-12-08 18:00", "Roma", "Como", "1.30"]]),
];
const POOL = [{ ref: "r1", partita: "Inter - Lecce", quando: "2026-12-08 20:00", giorno: "2026-12-08", sport: "Calcio", lega: "Serie A", scelte: [{ selezione: "Inter", mercato: "1X2", prob: 75 }] }];

test("tuttePartite calcio: modello dove c'e', stime segnate dove l'app calcola", () => {
  const [roma, inter] = tuttePartite("calcio", SEZ, POOL);
  assert.equal(inter.partita, "Inter - Lecce");
  assert.deepEqual([inter.v.p1, inter.v.px, inter.v.p2], [75, 15, 10]);
  assert.equal(inter.v.q1, 1.25);
  assert.ok(!inter.stima.has("q1") && inter.stima.has("qx") && inter.stima.has("qo15"));
  assert.equal(inter.v.qx, 6.67);
  assert.deepEqual([inter.v.posC, inter.v.posO], [1, 18]);
  assert.equal(inter.pron.sel, "Inter");
  assert.ok(roma.stima.has("p1") && roma.stima.has("q1"));
  assert.equal(roma.v.qo15, 1.3);
  assert.ok(!roma.stima.has("qo15"));
  assert.equal(roma.pron.stima, true);
  assert.equal(roma.pron.sel, "Over 1.5");
});
