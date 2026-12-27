import test from "node:test";
import assert from "node:assert/strict";
import { partiteSistema } from "../js/sistema.js";
import { somma } from "../js/mercati.js";
import { SCHEDINE, ALTE, GOL, QUOTA_PARI, vince, grigliaQuote, partiteGirevole, bollette, contiGirevole, testoBolletta } from "../js/girevole.js";
import { buildUrl, girevoleParams } from "../js/bankbet.js";

const ESATTI = "E0-0=13;E1-0=8;E0-1=17;E1-1=8;E2-0=8;E0-2=34;E2-1=8.5;E1-2=17;E2-2=17;E3-0=12;E0-3=81;E3-1=13;E1-3=41;E3-2=26;E2-3=41;E3-3=51;E4-0=21;E4-1=23;E4-2=41;E0-4=151";
const BASE = { Date: "2026-12-27 15:00", League: "Serie B", Away: "Ospite", "O1.5": "78", "O2.5": "55", "O3.5": "32", "GG %": "50", "xG H": "2", "xG A": "0.9",
  "Q.1": "1.45", "Q.X": "4.4", "Q.2": "6.5", "Q.1X": "1.11", "Q.X2": "2.6", "Q.12": "1.18", "Q.O1.5": "1.22", "Q.U1.5": "4.2", "Q.O2.5": "1.75", "Q.U2.5": "2.1", "Q.O3.5": "2.9", "Q.U3.5": "1.4", "Q.GG": "1.95", "Q.NG": "1.8", "Q.altre": ESATTI };
const partite = (...x) => { const col = ["Home", ...Object.keys(BASE)]; return partiteSistema([{ id: "calcio_dati", colonne: col, righe: x.map((y) => col.map((c) => ({ ...BASE, ...y })[c] ?? "")) }]); };
const nove = partiteGirevole(partite(..."ABCDEFGHI".split("").map((h) => ({ Home: h }))));
const ORIGINALE = { versione: "originale" }, MIA = { versione: "multigol", schedine: 10, alta: "X", gol: "T" };
const quota = (x, id) => x.es[id].q;
const vicino = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} diverso da ${b}`);

test("pari e' la somma dei gol pari, gli altri codici restano quelli del sistema", () => {
  assert.ok(vince("P", 0, 0) && vince("P", 3, 1) && !vince("P", 2, 1));
  assert.ok(vince("1X", 1, 1) && !vince("O2.5", 1, 1));
});

test("la griglia riproduce le quote tolto il margine; senza una quota non c'e'", () => {
  const [m] = partite({ Home: "Casa" }), g = grigliaQuote(m), t = 1 / 1.45 + 1 / 4.4 + 1 / 6.5;
  vicino(somma(g, () => true), 1);
  vicino(somma(g, (i, j) => i > j), 1 / 1.45 / t, 0.005);
  vicino(somma(g, (i, j) => i + j > 2), 1 / 1.75 / (1 / 1.75 + 1 / 2.1), 0.005);
  vicino(somma(g, (i, j) => !(i && j)), 1 / 1.8 / (1 / 1.8 + 1 / 1.95), 0.005);
  assert.equal(grigliaQuote(partite({ Home: "Casa", "Q.O3.5": "" })[0]), null);
});

test("si consigliano le favorite da 1,20 a 1,65, in casa o fuori; le altre si possono scegliere", () => {
  const tutte = partiteGirevole(partite({ Home: "Casa" }, { Home: "Fuori", "Q.1": "7", "Q.X": "4.6", "Q.2": "1.35", "Q.1X": "2.7", "Q.X2": "1.08" }, { Home: "Pari", "Q.1": "2.5", "Q.2": "2.8" }, { Home: "Troppo", "Q.1": "1.1" }, { Home: "Senza", "Q.GG": "" })), l = tutte.filter((x) => x.consigliata);
  assert.deepEqual(tutte.map((x) => x.m.casa), ["Troppo", "Fuori", "Casa", "Pari"]);
  assert.deepEqual(l.map((x) => [x.m.casa, x.ruoli.F, x.ruoli.D]), [["Fuori", "2", "X2"], ["Casa", "1", "1X"]]);
  assert.equal(l[0].es.P.q, QUOTA_PARI);
  assert.ok(l.every((x) => x.ruoli.T[0] === "T" && x.ruoli.U[0] === "T" && x.ruoli.T !== x.ruoli.U));
});

test("originale: le 12 colonne sono quelle del foglio Excel", () => {
  const b = bollette(nove, ORIGINALE);
  assert.equal(b.length, 12);
  // prima e terza riga dello schema: Sundsvall e Queen's Park nel foglio
  assert.deepEqual(b.map((c) => c[0]), ["1X", "O2.5", "NG", "X", "1", "O2.5", "P", "NG", "1", "P", "O2.5", "NG"]);
  assert.deepEqual(b.map((c) => c[2]), ["1", "O2.5", "P", "NG", "1", "P", "O2.5", "NG", "1X", "O2.5", "NG", "X"]);
  for (const k of [0, 4, 8]) assert.ok(b[k].every((id) => id === "1" || id === "1X"));
  for (const n of [6, 7, 8, 9]) { // le doppie chance restano divise fra i tre gruppi
    const d = [0, 4, 8].map((k) => bollette(nove.slice(0, n), ORIGINALE)[k].filter((id) => id === "1X").length);
    assert.equal(d.reduce((a, x) => a + x), n); assert.ok(Math.max(...d) - Math.min(...d) <= 1);
  }
});

test("su misura: 4, 7 o 10 bollette miste tutte diverse, con la X una volta sola in 2, 3 o 4 di loro", () => {
  const r = nove[0].ruoli, volte = { 4: 2, 7: 3, 10: 4 };
  for (const tante of SCHEDINE) for (const n of [6, 7, 8, 9]) {
    const b = bollette(nove.slice(0, n), { ...MIA, schedine: tante }), x = b.map((ids) => ids.filter((id) => id === "X").length);
    assert.equal(b.length, tante);
    assert.equal(new Set(b.map((ids) => ids.join())).size, tante);
    assert.equal(x.filter(Boolean).length, volte[tante]); assert.equal(Math.max(...x), 1);
    assert.equal(new Set(b.map((ids) => ids.indexOf("X")).filter((k) => k >= 0)).size, volte[tante]); // su partite diverse
    for (const ids of b) assert.ok(new Set(ids).size >= 3 && !ids.includes(r.D));
  }
  // con sette partite ogni bolletta senza X ha un segno, due pronostici sui gol e quattro multigol
  const mista = bollette(nove.slice(0, 7), { ...MIA, schedine: 7 })[1], conta = (id) => mista.filter((y) => y === id).length;
  assert.deepEqual([r.F, r.G, r.T, r.U].map(conta), [1, 2, 2, 2]);
  assert.deepEqual(contiGirevole(nove, { ...MIA, schedine: 4 }, quota, 1).lista.map((y) => y.tipo), ["alta", "mista", "alta", "mista"]);
  assert.deepEqual(contiGirevole(nove, ORIGINALE, quota, 1).lista.slice(0, 5).map((y) => y.tipo), ["favorite", "girevole", "girevole", "girevole", "favorite"]);
});

test("su misura: multi esiti, No Goal e corner prendono il posto di X e multigol; se mancano restano quelli", () => {
  const con = partiteGirevole(partite({ Home: "A", "Q.altre": `${ESATTI};C+8.5=1.6;C-8.5=2.2;C+9.5=2;C-9.5=1.75` }))[0], senza = partiteGirevole(partite({ Home: "A" }))[0];
  assert.equal(con.ruoli.C, "C+8.5"); assert.equal(senza.ruoli.C, senza.ruoli.T);
  assert.ok(con.ruoli.M[0] === "M" && con.es[con.ruoli.M].q >= 3.5);
  assert.deepEqual([con.ruoli.G, con.ruoli.A].sort(), ["NG", "O2.5"]);
  const b = bollette(Array(7).fill(con), { ...MIA, alta: "M", gol: "C" }).flat();
  assert.ok(b.includes("C+8.5") && b.includes(con.ruoli.M) && !b.includes("X") && !b.includes(con.ruoli.T));
  vicino(con.es["C+8.5"].p, 1 / 1.6 / (1 / 1.6 + 1 / 2.2));
});

test("conti con i corner: la probabilita' di ogni bolletta e' il prodotto delle sue", () => {
  const due = partiteGirevole(partite(...["A", "B"].map((Home) => ({ Home, "Q.altre": `${ESATTI};C+8.5=1.6;C-8.5=2.2` }))));
  for (const alta of ALTE) for (const gol of GOL) for (const x of contiGirevole(due, { ...MIA, alta, gol }, quota, 1).lista) vicino(x.p, due[0].es[x.ids[0]].p * due[1].es[x.ids[1]].p);
});

test("conti: uguali a contare ogni risultato possibile", () => {
  const due = nove.slice(0, 2), euro = 2;
  for (const v of [ORIGINALE, MIA]) {
    const c = contiGirevole(due, v, quota, euro), b = bollette(due, v);
    let una = 0, torna = 0, riprende = 0;
    due[0].g.forEach((r, i) => r.forEach((p, j) => due[1].g.forEach((s, h) => s.forEach((q, k) => {
      const inc = b.reduce((a, ids) => a + (vince(ids[0], i, j) && vince(ids[1], h, k) ? quota(due[0], ids[0]) * quota(due[1], ids[1]) * euro : 0), 0);
      if (inc) una += p * q;
      if (inc >= b.length * euro) riprende += p * q;
      torna += (p * q * inc) / (b.length * euro);
    }))));
    assert.equal(c.spesa, b.length * euro);
    vicino(c.almenoUna, una); vicino(c.riprende, riprende); vicino(c.torna, torna);
    vicino(c.lista[0].p, due[0].es[b[0][0]].p * due[1].es[b[0][1]].p);
    vicino(c.lista[0].vincita, c.lista[0].quota * euro);
  }
  assert.equal(contiGirevole([], "originale", quota, 1).almenoUna, 0);
});

test("una quota scritta a mano cambia vincite e ritorno, non le probabilita'", () => {
  const a = contiGirevole(nove, ORIGINALE, quota, 1), b = contiGirevole(nove, ORIGINALE, (x, id) => (id === "P" ? 2 : quota(x, id)), 1);
  vicino(a.almenoUna, b.almenoUna); assert.ok(b.torna > a.torna);
});

test("BankBet riceve una multipla Sisal con numero, puntata e nomi dei mercati", () => {
  const x = contiGirevole(nove, ORIGINALE, quota, 1.5).lista[3];
  const p = girevoleParams(nove.map((y, k) => ({ m: y.m, id: x.ids[k], quota: quota(y, x.ids[k]), stimata: x.ids[k] === "P" })), 4, 12, 1.5, x.p), legs = JSON.parse(p.legs);
  assert.equal(p.ev, "Girevole 27/12, bolletta 4 di 12");
  assert.deepEqual([p.book, p.stake, p.sport, p.date, legs.length], ["Sisal", "1.50", "Calcio", "2026-12-27", 9]);
  assert.deepEqual(legs.find((l) => l.s === "Pari"), { e: `${nove[x.ids.indexOf("P")].m.partita}`, m: "Pari/Dispari", s: "Pari", o: 1.85 });
  assert.ok(Math.abs(Number(p.odds) - x.quota) < 0.01 && p.note.includes("stimate"));
  assert.ok(buildUrl(p).includes("book=Sisal"));
  assert.match(testoBolletta(nove, x, 3), /^Bolletta 4 \(quota [\d,]+\)\nA - Ospite: X\n/);
});
