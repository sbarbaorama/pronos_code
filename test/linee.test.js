import test from "node:test";
import assert from "node:assert/strict";
import { CARTELLINI } from "../js/mercati.js";
import { VOCI, sezioneVoce, sogliaTop, sogliaScritta, cornerDa, multigolDa, esitiFasce, fasciaDi } from "../js/linee.js";

const DATI = { id: "calcio_dati", giorniInCorso: ["2026-12-29"], colonne: ["Date", "League", "Home", "Away", "gph", "gpa", "O1.5", "O2.5", "O3.5", "xG H", "xG A", "Q.O2.5", "Q.U2.5"],
  righe: [["2026-12-29 20:45", "B", "Bari", "Pisa", "2.1", "2.3", "70", "45.2", "22", "1", "1.2", "2.1", "1.7"], ["2026-12-30 20:45", "A", "Inter", "Lecce", "3", "2.9", "85", "64.04", "40", "2.2", "0.9", "1.5", ""],
    ["2026-12-30 21:00", "A", "Roma", "Como", "", "", "", "", "", "", "", "", ""]] };
const OU = { id: "calcio_ou", titolo: "Over / Under", sport: "calcio", colonne: ["Scelta"], righe: [], html: "over.html" };

test("una linea: tutte le partite con quella probabilita', dalla piu' alta", () => {
  const s = sezioneVoce(OU, DATI, "Over 2.5"), v = (x, c) => x.righe.map((r) => r[x.colonne.indexOf(c)]);
  assert.deepEqual(v(s, "Home"), ["Inter", "Bari"]);          // Roma non ha dati
  assert.deepEqual([v(s, "Prob %"), v(s, "Quota"), v(s, "Quota equa"), v(s, "Gol attesi")], [[64, 45.2], [1.5, 2.1], [1.56, 2.21], [3.1, 2.2]]);
  assert.deepEqual([s.id, s.linea, s.html, s.giorniInCorso], ["calcio_ou", "Over 2.5", null, ["2026-12-29"]]);
  assert.ok(s.righe.every((r) => r.length === s.colonne.length));
  const u = sezioneVoce(OU, DATI, "Under 2.5");
  assert.deepEqual([v(u, "Home"), v(u, "Prob %"), v(u, "Quota")], [["Bari", "Inter"], [54.8, 36], [1.7, ""]]);
  assert.equal(sezioneVoce(OU, DATI, "Over"), OU);
  assert.equal(sezioneVoce(OU, undefined, "Over 2.5"), OU);
});

test("goal, multigol e corner: la stessa vista, una riga per partita", () => {
  const dati = { id: "calcio_dati", colonne: ["Date", "League", "Home", "Away", "GG %", "Q.GG", "Q.NG", "xG H", "xG A", "Q.altre"],
    righe: [["2026-12-30 18:00", "A", "Inter", "Lecce", "60", "1.7", "2.1", "2", "1", "C+9.5=1.9;C-9.5=1.85"], ["2026-12-30 20:45", "A", "Roma", "Como", "40", "2", "", "1", "1", ""]] };
  const v = (x, c) => x.righe.map((r) => r[x.colonne.indexOf(c)]);
  const ng = sezioneVoce({ id: "calcio_goal", sport: "calcio", colonne: [], righe: [] }, dati, "No Goal");
  assert.deepEqual([v(ng, "Home"), v(ng, "Prob %"), v(ng, "Quota"), ng.mercato], [["Roma", "Inter"], [60, 40], ["", 2.1], "Goal/No Goal"]);
  const mg = sezioneVoce({ id: "calcio_multigol", sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Prob. 1-3 %"], righe: [["2026-12-30 20:45", "A", "Roma", "Como", 71]] }, dati, "1-3");
  assert.deepEqual([v(mg, "Scelta"), v(mg, "Prob %"), v(mg, "Gol attesi"), v(mg, "Quota")], [["Multigol 1-3"], [71], [2], [""]]);
  const co = { id: "calcio_corner", sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Corner attesi", "Prob. O9.5 %"], righe: [["2026-12-30 18:00", "A", "Inter", "Lecce", 10.4, 58]] };
  const under = sezioneVoce(co, dati, "Under 9.5");
  assert.deepEqual([v(under, "Scelta"), v(under, "Prob %"), v(under, "Quota"), v(under, "Corner attesi")], [["Under 9.5 corner"], [42], [1.85], [10.4]]);
  assert.equal(sezioneVoce(co, dati, "Over 8.5").righe.length, 0);
});

test("TOP: il quinto piu' alto, mai sotto il 50% e mai nell'Over 1.5", () => {
  const p = [72, 70, 66, 61, 55, 52, 50, 48, 40, 30];
  assert.equal(sogliaTop("Over 2.5", p), 70);
  assert.equal(sogliaTop("Over 3.5", p.map((x) => x - 30)), 50);
  assert.equal(sogliaTop("Over 1.5", p), null);
  assert.equal(sogliaTop("Over 2.5", [80]), null);
  assert.deepEqual(["Over 4.5 corner", "Under 7.5 corner"].map((l) => sogliaTop(l, p, VOCI.calcio_corner.top)), [75, 75]); // corner: soglia uguale in ogni linea
  assert.deepEqual(["Over 2.5", "Under 6.5"].map((l) => sogliaTop(l, p, VOCI[CARTELLINI].top)), [75, 75]);
  assert.deepEqual(["60", "62,55", "80%", "", "abc", "0", "150", undefined].map((x) => sogliaScritta(x, 75)), [60, 62.6, 80, 75, 75, 1, 99, 75]);
});

test("fasce: quante partite chiuse e quante uscite, senza contare due volte l'under scelto", () => {
  assert.deepEqual([65, 64.9, 50, 49.9].map(fasciaDi), [0, 1, 1, 2]);
  const riga = (sport, ...s) => ["mercati", "singola", sport, "2026-12-12T15:00", "2026-12-12", "A - B", "L", s];
  const e = esitiFasce([{ righe: [riga("Calcio", ["over25", "Over/Under", "Over 2.5", 66, 1.5, 1, "2-1"], ["under35", "Over/Under", "Under 3.5", 70, null, 1, "2-1"], ["under", "Over/Under", "Under 3.5", 70, 1.3, 1, "2-1"]),
    riga("Calcio", ["over25", "Over/Under", "Over 2.5", 68, 1.5, 0, "0-0"], ["mg13", "Multigol", "Multigol 1-3", 66, null, 1, "2-1"], ["multigol", "Multigol", "Multigol 1-3", 66, null, 1, "2-1"], ["over35", "Over/Under", "Over 3.5", 30, 3, 2, ""]), riga("Basket", ["x", "Over/Under", "Over 2.5", 90, 1, 1, ""])] }, null]);
  assert.deepEqual([e["Over 2.5"][0], e["Under 3.5"][0], e["Over 3.5"]?.[2], e["Multigol 1-3"][0]], [[2, 1], [1, 1], undefined, [1, 1]]);
});

test("corner e multigol non registrati: ricavati dalle scelte della stessa partita", () => {
  // numeri veri della VM del 29/12/2026: linea, Over e Over 8.5 / 9.5 / 10.5
  const CORNER = [[3.5, 80.3, [14.5, 8.3, 4.5]], [6.5, 80.1, [58.5, 46.9, 36.1]], [8.5, 83.5, [83.5, 75.8, 66.8]]];
  for (const [l, p, attese] of CORNER) { const f = cornerDa(l, p); [8.5, 9.5, 10.5].forEach((x, i) => assert.ok(Math.abs(f(x) - attese[i]) < 0.25, `${x}: ${f(x)} ${attese[i]}`)); }
  // gol: 0 5%, 1 15%, 2 25%, 3 22%, 4 16%, 5 10%
  const p = { mg02: 45, mg13: 62, mg24: 63, mg35: 48, under15: 20, under25: 45, under35: 67 };
  assert.deepEqual(multigolDa(p), { "1-4": 78, "2-5": 73 });
  assert.equal(multigolDa({ ...p, under25: 47 }), null);
  assert.equal(multigolDa({ ...p, mg35: undefined }), null);
  const s = Object.entries(p).map(([k, x]) => [k, k[0] === "m" ? "Multigol" : "Over/Under", k, x, null, 1, "4-1"]);
  const e = esitiFasce([{ righe: [["mercati", "singola", "Calcio", "2026-12-12T15:00", "2026-12-12", "A - B", "L", [...s, ["corner_o", "Corner", "Over 6.5 corner", 84, 1.2, 1, "10 corner"], ["corner_u", "Corner", "Under 13.5 corner", 82, 1.2, 1, "10 corner"]]]] }]);
  assert.deepEqual([e["Multigol 1-4"], e["Multigol 2-5"]], [[[1, 0], [0, 0], [0, 0]], [[1, 1], [0, 0], [0, 0]]]);
  const somma = (k) => e[k].reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
  assert.deepEqual(["Over 9.5 corner", "Under 9.5 corner", "Over 10.5 corner", "Under 10.5 corner"].map(somma), [[1, 1], [1, 0], [1, 0], [1, 1]]);
});

test("corner: Over da 4.5 a 11.5 e Under da 7.5 a 13.5, anche dalle linee che la VM non pubblica", () => {
  const nomi = VOCI.calcio_corner.voci.map((v) => v.nome);
  assert.deepEqual([nomi.length, nomi[0], nomi[7], nomi[8], nomi[14]], [15, "Over 4.5", "Over 11.5", "Under 7.5", "Under 13.5"]);
  // numeri veri della VM del 30/12/2026 (Point Fortin FC - Eagles FC)
  const co = { id: "calcio_corner", sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Prob. O8.5 %", "Prob. O10.5 %"], righe: [["2026-12-30 18:00", "A", "Inter", "Lecce", 55.8, 33.4]] };
  const p = (n) => { const s = sezioneVoce(co, { id: "calcio_dati", colonne: [], righe: [] }, n); return s.righe[0][s.colonne.indexOf("Prob %")]; };
  assert.ok(Math.abs(p("Over 5.5") - 86.9) < 0.2 && Math.abs(p("Under 12.5") - 83.1) < 0.2);
  assert.ok(p("Over 4.5") > p("Over 5.5") && p("Over 10.5") > p("Over 11.5") && p("Under 13.5") > p("Under 12.5"));
});
