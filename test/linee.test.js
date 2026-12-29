import test from "node:test";
import assert from "node:assert/strict";
import { sezioneLinea, sogliaTop, esitiFasce, fasciaDi } from "../js/linee.js";

const DATI = { id: "calcio_dati", giorniInCorso: ["2026-12-29"], colonne: ["Date", "League", "Home", "Away", "gph", "gpa", "O1.5", "O2.5", "O3.5", "xG H", "xG A", "Q.O2.5", "Q.U2.5"],
  righe: [["2026-12-29 20:45", "B", "Bari", "Pisa", "2.1", "2.3", "70", "45.2", "22", "1", "1.2", "2.1", "1.7"], ["2026-12-30 20:45", "A", "Inter", "Lecce", "3", "2.9", "85", "64.04", "40", "2.2", "0.9", "1.5", ""],
    ["2026-12-30 21:00", "A", "Roma", "Como", "", "", "", "", "", "", "", "", ""]] };
const OU = { id: "calcio_ou", titolo: "Over / Under", sport: "calcio", colonne: ["Scelta"], righe: [], html: "over.html" };

test("una linea: tutte le partite con quella probabilita', dalla piu' alta", () => {
  const s = sezioneLinea(OU, DATI, "Over 2.5"), v = (x, c) => x.righe.map((r) => r[x.colonne.indexOf(c)]);
  assert.deepEqual(v(s, "Home"), ["Inter", "Bari"]);          // Roma non ha dati
  assert.deepEqual([v(s, "Prob %"), v(s, "Quota"), v(s, "Quota equa"), v(s, "Gol attesi")], [[64, 45.2], [1.5, 2.1], [1.56, 2.21], [3.1, 2.2]]);
  assert.deepEqual([s.id, s.linea, s.html, s.giorniInCorso], ["calcio_ou", "Over 2.5", null, ["2026-12-29"]]);
  assert.ok(s.righe.every((r) => r.length === s.colonne.length));
  const u = sezioneLinea(OU, DATI, "Under 2.5");
  assert.deepEqual([v(u, "Home"), v(u, "Prob %"), v(u, "Quota")], [["Bari", "Inter"], [54.8, 36], [1.7, ""]]);
  assert.equal(sezioneLinea(OU, DATI, "Over"), OU);
  assert.equal(sezioneLinea(OU, undefined, "Over 2.5"), OU);
});

test("TOP: il quinto piu' alto, mai sotto il 50% e mai nell'Over 1.5", () => {
  const p = [72, 70, 66, 61, 55, 52, 50, 48, 40, 30];
  assert.equal(sogliaTop("Over 2.5", p), 70);
  assert.equal(sogliaTop("Over 3.5", p.map((x) => x - 30)), 50);
  assert.equal(sogliaTop("Over 1.5", p), null);
  assert.equal(sogliaTop("Over 2.5", [80]), null);
});

test("fasce: quante partite chiuse e quante uscite, senza contare due volte l'under scelto", () => {
  assert.deepEqual([65, 64.9, 50, 49.9].map(fasciaDi), [0, 1, 1, 2]);
  const riga = (sport, ...s) => ["mercati", "singola", sport, "2026-12-12T15:00", "2026-12-12", "A - B", "L", s];
  const e = esitiFasce([{ righe: [riga("Calcio", ["over25", "Over/Under", "Over 2.5", 66, 1.5, 1, "2-1"], ["under35", "Over/Under", "Under 3.5", 70, null, 1, "2-1"], ["under", "Over/Under", "Under 3.5", 70, 1.3, 1, "2-1"]),
    riga("Calcio", ["over25", "Over/Under", "Over 2.5", 68, 1.5, 0, "0-0"], ["over35", "Over/Under", "Over 3.5", 30, 3, 2, ""]), riga("Basket", ["x", "Over/Under", "Over 2.5", 90, 1, 1, ""])] }, null]);
  assert.deepEqual([e["Over 2.5"][0], e["Under 3.5"][0], e["Over 3.5"][2]], [[2, 1], [1, 1], [0, 0]]);
});
