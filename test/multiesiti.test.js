import test from "node:test";
import assert from "node:assert/strict";
import { partiteSistema, vince, conti } from "../js/sistema.js";
import { prima, seconda, punteggi, inComune, direzione, adatteMulti, contiMulti } from "../js/multiesiti.js";
import { pareggioProbabile } from "../js/pareggi.js";
import { multiParams } from "../js/bankbet.js";

const ESATTI = "E0-0=13;E1-0=8;E0-1=17;E1-1=8;E2-0=8;E0-2=34;E2-1=8.5;E1-2=17;E2-2=17;E3-0=12;E0-3=81;E3-1=13;E1-3=41;E3-2=26;E2-3=41;E3-3=51;E4-0=21;E4-1=23;E4-2=41;E0-4=151;E1-4=81;E2-4=81;E3-4=151;E4-3=81;E4-4=201";
const BASE = { Date: "2026-12-29 20:45", League: "Serie B", Home: "Casa", Away: "Ospite", "xG H": "2", "xG A": "0.9", "Q.1": "1.45", "Q.X": "4.4", "Q.2": "6.5", "Q.1X": "1.11", "Q.X2": "2.6", "Q.12": "1.18",
  "Q.O1.5": "1.22", "Q.U1.5": "4.2", "Q.O2.5": "1.75", "Q.U2.5": "2.1", "Q.O3.5": "2.9", "Q.U3.5": "1.4", "Q.GG": "1.95", "Q.NG": "1.8", "Q.altre": ESATTI };
const partite = (...x) => { const col = Object.keys(BASE); return partiteSistema([{ id: "calcio_dati", colonne: col, righe: x.map((y) => col.map((c) => ({ ...BASE, ...y })[c] ?? "")) }]); };
const FUORI = { Home: "Fuori", "xG H": "0.9", "xG A": "2", "Q.1": "6.5", "Q.2": "1.45", "Q.1X": "2.6", "Q.X2": "1.11" };
const PARI = { Home: "Pari", "xG H": "1.1", "xG A": "1.1", "Q.1": "2.8", "Q.X": "3", "Q.2": "2.8", "Q.1X": "1.4", "Q.X2": "1.4", "Q.12": "1.35", "Q.O1.5": "1.5", "Q.U1.5": "2.5", "Q.O2.5": "2.4", "Q.U2.5": "1.55", "Q.O3.5": "4.5", "Q.U3.5": "1.18" };
const SOTTO = { Home: "Sotto", "xG H": "1.4", "xG A": "0.6", "Q.1": "1.8", "Q.X": "3.3", "Q.2": "5", "Q.O1.5": "1.5", "Q.U1.5": "2.5", "Q.O2.5": "2.5", "Q.U2.5": "1.5", "Q.O3.5": "5", "Q.U3.5": "1.15", "Q.GG": "2.3", "Q.NG": "1.57" };
const tutte = partite({}, FUORI, PARI, SOTTO), segno = (s) => Math.sign(s.split("-")[0] - s.split("-")[1]);

test("la prima scelta contiene il risultato previsto e ha piu' punteggi possibile d'accordo con segno e Over / Under", () => {
  const [casa, fuori, pari, sotto] = tutte;
  assert.deepEqual([direzione(casa).over, direzione(sotto).over, direzione(sotto).segno], [true, false, 1]);
  assert.equal(prima(casa), "M4|2-0 / 2-1 / 3-0 / 3-1");
  assert.equal(prima(fuori), "M4|0-2 / 1-2 / 0-3 / 1-3");
  assert.equal(prima(pari), "M4|0-0 / 1-1 / 0-1 / 1-0");
  assert.equal(prima(sotto), "M1|1-0 / 2-0 / 2-1");
  for (const m of tutte) assert.ok(punteggi(prima(m)).includes(m.esatto[0]));
});

test("la seconda va nella stessa direzione, ripete almeno un punteggio e ne aggiunge altri (con il pareggio probabile vale l'altra regola)", () => {
  for (const m of tutte.filter((x) => !pareggioProbabile(x))) {
    const a = prima(m), b = seconda(m, a), d = direzione(m);
    assert.ok(b && b !== a);
    assert.ok(inComune(a, b).length >= 1);
    assert.ok(punteggi(b).some((s) => !punteggi(a).includes(s)));
    if (d.segno) assert.ok(punteggi(b).every((s) => segno(s) !== -d.segno), `${m.partita}: ${b}`);
  }
  assert.equal(seconda(tutte[0], prima(tutte[0])), "M1|1-0 / 2-0 / 2-1");
  // con 1-0 nessun gruppo col previsto aggiunge punteggi della casa: resta quello che ripete 2-0 e 2-1
  assert.equal(seconda(tutte[3], prima(tutte[3])), "M4|2-0 / 2-1 / 3-0 / 3-1");
  // la seconda segue la prima cambiata a mano
  assert.ok(inComune("M3|1-0 / 2-0", seconda(tutte[0], "M3|1-0 / 2-0")).length);
  assert.equal(seconda(tutte[0], null), null);
});

test("le partite consigliate sono in ordine e senza tutte le quote non ci sono", () => {
  const l = adatteMulti(partite({}, PARI, SOTTO, { Home: "Senza", "Q.O3.5": "" }));
  assert.equal(l.length, 3);
  assert.ok(l.every((x, k) => !k || l[k - 1].voto >= x.voto));
});

test("conti: colonne, vincita e ritorno medio uguali a contare ogni risultato", () => {
  const g = adatteMulti(tutte).slice(0, 2).map(({ m, ids }) => ({ m, ids, quote: ids.map((id) => m.es[id].q) })), c = contiMulti(g, 0.1);
  let torna = 0, vinci = 0;
  g[0].m.g.forEach((r, i) => r.forEach((p, j) => g[1].m.g.forEach((s, h) => s.forEach((q, k) => {
    const v = [[i, j], [h, k]].reduce((a, x, n) => a * g[n].ids.reduce((t, id, z) => t + (vince(id, ...x) ? g[n].quote[z] : 0), 0), 1);
    torna += (p * q * v) / 4; if (v) vinci += p * q;
  }))));
  assert.equal(c.colonne, 4);
  assert.ok(Math.abs(c.torna - torna) < 1e-9 && Math.abs(c.vincere - vinci) < 1e-9);
  assert.equal(contiMulti([], 1).torna, null);
});

test("BankBet: una scelta per partita e' una multipla, due un sistema", () => {
  const g = (k) => adatteMulti(tutte).slice(0, 3).map(({ m, ids }) => ({ m, ids: ids.slice(0, k), quote: ids.slice(0, k).map((id) => m.es[id].q) }));
  const una = multiParams(g(1), 1, { stimata: () => true, vincere: 0.05 }), due = multiParams(g(2), 0.1, { stimata: () => true, vincere: 0.1 });
  assert.deepEqual([una.ev, una.stake, una.book, una.mkt, JSON.parse(una.legs).length, JSON.parse(una.legs)[0].m.slice(0, 11), una.sis], ["Multi esiti 29/12 (3 partite)", "1.00", "Sisal", "", 3, "Multi esiti", undefined]);
  assert.deepEqual([due.ev, due.mkt, due.col, JSON.parse(due.sis).map((x) => x.p.length)], ["Multi esiti 29/12 (3 partite)", "Sistema", "0.1", [2, 2, 2]]);
});

test("vincita con una sola colonna: la peggiore e la migliore fra quelle che possono uscire da sole", () => {
  const [casa, fuori] = tutte, due = (m, ids, quote) => ({ m, ids, quote });
  const c = conti([due(casa, ["M4|2-0 / 2-1 / 3-0 / 3-1", "M1|1-0 / 2-0 / 2-1"], [2, 3]), due(fuori, ["M4|0-2 / 1-2 / 0-3 / 1-3", "M1|0-1 / 0-2 / 1-2"], [2.5, 4])], 0.5);
  assert.deepEqual(c.una, [2.5, 6]);
  // 1-0 / 2-0 sta tutto dentro il segno 1: da solo puo' uscire solo il segno
  assert.deepEqual(conti([due(casa, ["1", "M3|1-0 / 2-0"], [1.5, 4])], 1).una, [1.5, 1.5]);
  assert.deepEqual(conti([due(casa, ["1"], [1.5])], 2).una, [3, 3]);
  assert.equal(conti([due(casa, ["1", "1"], [1.5, 1.5])], 1).una, null); // escono sempre insieme
  assert.equal(conti([due(casa, ["1"], [null])], 1).una, null);
});

test("con la X almeno al 30% le due scelte contengono 0-0 e 1-1 anche se c'e' una leggera favorita", () => {
  const [m] = partite({ Home: "Quasi pari", "xG H": "1.15", "xG A": "0.85", "Q.1": "2.4", "Q.X": "2.95", "Q.2": "3.4", "Q.O1.5": "1.57", "Q.U1.5": "2.3", "Q.O2.5": "2.7", "Q.U2.5": "1.44", "Q.O3.5": "5.5", "Q.U3.5": "1.13", "Q.GG": "2.2", "Q.NG": "1.62" });
  assert.ok(pareggioProbabile(m) && m.esatto[0] === "1-0", `${m.es.X.p} ${m.esatto[0]}`);
  assert.deepEqual([prima(m), seconda(m, prima(m))], ["M4|0-0 / 1-1 / 0-1 / 1-0", "M1|0-0 / 1-1"]);
  // cambiata la prima a mano, la seconda torna alla regola di sempre
  assert.notEqual(seconda(m, "M1|1-0 / 2-0 / 2-1"), "M1|0-0 / 1-1");
  assert.equal(pareggioProbabile(tutte[0]), false);
  // senza la quota di un punteggio la regola non si applica
  assert.notEqual(prima({ ...m, es: { ...m.es, "M1|0-0 / 1-1": { p: 0.2, q: null } } }), null);
});
