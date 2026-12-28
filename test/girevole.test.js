import test from "node:test";
import assert from "node:assert/strict";
import { partiteSistema } from "../js/sistema.js";
import { somma, griglia, grigliaQuote } from "../js/mercati.js";
import { SCHEDINE, ALTE, GOL, GIRI, ESEMPIO, TIPI, QUANTE_ZERO, schedineDi, QUOTA_PARI, vince, partiteGirevole, bollette, cambiaCasella, quanteAMano, schedineConsigliate, contiGirevole, testoBolletta } from "../js/girevole.js";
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
  const g = grigliaQuote(griglia(2, 0.9), (id) => Number(BASE[`Q.${id}`])), t = 1 / 1.45 + 1 / 4.4 + 1 / 6.5;
  vicino(somma(g, () => true), 1);
  vicino(somma(g, (i, j) => i > j), 1 / 1.45 / t, 0.005);
  vicino(somma(g, (i, j) => i + j > 2), 1 / 1.75 / (1 / 1.75 + 1 / 2.1), 0.005);
  vicino(somma(g, (i, j) => !(i && j)), 1 / 1.8 / (1 / 1.8 + 1 / 1.95), 0.005);
  assert.equal(grigliaQuote(griglia(2, 0.9), (id) => (id === "O3.5" ? null : 2)), null);
  assert.equal(partiteGirevole(partite({ Home: "Casa", "Q.O3.5": "" })).length, 0);
});

test("Girevole e Sistema: stesse probabilita', e il multi esiti contiene il risultato esatto previsto", () => {
  // con questi numeri il gruppo piu' probabile in assoluto non sempre contiene il previsto
  for (const x of partiteGirevole(partite({ Home: "A" }, { Home: "B", "xG H": "2.4", "xG A": "0.6" }, { Home: "C", "xG H": "1.3", "xG A": "0.7" }))) {
    for (const id of ["1", "O2.5", "NG", x.ruoli.T]) vicino(x.es[id].p, x.m.es[id].p);
    assert.ok(x.ruoli.M[0] === "M" && vince(x.ruoli.M, ...x.m.esatto[0].split("-").map(Number)));
  }
});

test("si consigliano le favorite da 1,20 a 1,65, in casa o fuori; le altre si possono scegliere", () => {
  const tutte = partiteGirevole(partite({ Home: "Casa" }, { Home: "Fuori", "xG H": "0.9", "xG A": "2", "Q.1": "7", "Q.X": "4.6", "Q.2": "1.35", "Q.1X": "2.7", "Q.X2": "1.08" }, { Home: "Pari", "Q.1": "2.5", "Q.2": "2.8" }, { Home: "Troppo", "Q.1": "1.1" }, { Home: "Senza", "Q.GG": "" })), l = tutte.filter((x) => x.consigliata);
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

test("su misura da 5 a 16 bollette: ogni partita ha tutti e cinque i pronostici, la X una volta sola e in 3 bollette", () => {
  for (const schedine of SCHEDINE.slice(1)) for (const n of [6, 7, 8, 9]) {
    const b = bollette(nove.slice(0, n), { ...MIA, schedine });
    assert.equal(b.length, schedine);
    assert.equal(new Set(b.map((ids) => ids.join())).size, schedine);
    assert.equal(b.filter((ids) => ids.includes("X")).length, 3);
    for (let k = 0; k < n; k++) {
      const { F, G, T, U } = nove[k].ruoli, volte = (id) => b.filter((ids) => ids[k] === id).length;
      assert.equal(volte("X"), 1);
      const altre = [F, G, T, U].map(volte); // gli altri quattro si ripetono il meno possibile
      assert.ok(Math.min(...altre) >= 1 && Math.max(...altre) - Math.min(...altre) <= 1, `${schedine} bollette, partita ${k + 1}: ${altre}`);
    }
    for (const ids of b) assert.ok(new Set(ids).size >= 3);
    // due bollette qualsiasi hanno in comune al massimo tre pronostici
    b.forEach((x, i) => b.slice(0, i).forEach((y) => assert.ok(x.filter((id, k) => id === y[k]).length <= 3, `${n} partite, ${schedine} bollette`)));
  }
});

test("su misura con 4 bollette: in ogni partita quattro pronostici diversi, la X in due bollette su due partite", () => {
  for (const n of [6, 7, 8, 9]) {
    const b = bollette(nove.slice(0, n), { ...MIA, schedine: 4 });
    for (let k = 0; k < n; k++) assert.equal(new Set(b.map((ids) => ids[k])).size, 4);
    assert.deepEqual(b.map((ids) => ids.filter((id) => id === "X").length).sort(), [0, 0, 1, 1]);
  }
  assert.deepEqual(contiGirevole(nove, { ...MIA, schedine: 4 }, quota, 1).lista.map((y) => y.tipo), ["alta", "mista", "alta", "mista"]);
  assert.deepEqual(contiGirevole(nove, ORIGINALE, quota, 1).lista.slice(0, 5).map((y) => y.tipo), ["favorite", "girevole", "girevole", "girevole", "favorite"]);
});

test("una casella cambiata a mano vale solo per quella bolletta, quella partita e quel numero di schedine", () => {
  const o = { ...MIA, schedine: 7 }, ref = nove[2].m.ref, prima = bollette(nove, o), nuovo = prima[1][2] === "NG" ? "O2.5" : "NG";
  const mano = cambiaCasella({}, o, ref, 1, nuovo), dopo = bollette(nove, { ...o, mano });
  assert.equal(dopo[1][2], nuovo);
  dopo[1][2] = prima[1][2]; assert.deepEqual(dopo, prima);
  assert.deepEqual(bollette(nove, { ...MIA, mano }), bollette(nove, MIA)); // con 10 schedine non cambia niente
  assert.deepEqual(bollette(nove, { ...ORIGINALE, mano }), bollette(nove, ORIGINALE));
  assert.equal(quanteAMano(nove, { ...o, mano }), 1); assert.equal(quanteAMano(nove, { ...MIA, mano }), 0);
  assert.equal(quanteAMano(nove.slice(0, 2), { ...o, mano }), 0); // la partita non e' in gioco
  assert.equal(quanteAMano(nove, { ...o, mano: cambiaCasella(mano, o, ref, 1, null) }), 0);
  const c = contiGirevole(nove, { ...o, mano }, quota, 1).lista[1];
  assert.deepEqual([c.ids[2], c.mano], [nuovo, [2]]);
  vicino(c.p, c.ids.reduce((a, id, k) => a * nove[k].es[id].p, 1));
});

test("si consiglia il minor numero di schedine entro un punto dalla probabilita' piu' alta di riprendere la spesa", () => {
  assert.deepEqual([SCHEDINE[0], SCHEDINE.at(-1), SCHEDINE.length], [4, 16, 13]);
  for (const n of [6, 7, 9]) {
    const p = nove.slice(0, n), r = SCHEDINE.map((schedine) => contiGirevole(p, { ...MIA, schedine }, quota, 1).riprende), c = schedineConsigliate(p, MIA, quota);
    assert.equal(c, SCHEDINE.find((_, i) => r[i] >= Math.max(...r) - 0.01));
    const mano = cambiaCasella({}, { ...MIA, schedine: c }, p[0].m.ref, 0, "P");
    assert.equal(schedineConsigliate(p, { ...MIA, mano }, quota), c); // le caselle a mano non spostano il consiglio
  }
  assert.ok(schedineConsigliate(nove, MIA, quota) > schedineConsigliate(nove.slice(0, 6), MIA, quota));
  assert.equal(schedineConsigliate([], MIA, quota), SCHEDINE[0]);
});

test("una casella a mano con un pronostico che non c'e' piu' torna a quello calcolato", () => {
  const o = { ...MIA, schedine: 7 }, mano = cambiaCasella({}, o, nove[0].m.ref, 0, "C+11.5");
  assert.deepEqual(bollette(nove, { ...o, mano }), bollette(nove, o));
  assert.equal(quanteAMano(nove, { ...o, mano }), 0);
});

test("la X messa a mano fa contare la bolletta fra quelle con la quota alta", () => {
  const o = { ...MIA, schedine: 7 }, n = contiGirevole(nove, o, quota, 1).lista.findIndex((x) => x.tipo === "mista");
  assert.equal(contiGirevole(nove, { ...o, mano: cambiaCasella({}, o, nove[0].m.ref, n, "X") }, quota, 1).lista[n].tipo, "alta");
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

const ZERO = (n, schedine) => ({ versione: "zero", tipi: ESEMPIO[n], schedine });
test("da zero: ogni partita ha tutti i pronostici scelti, divisi alla pari, e nessuna bolletta e' uguale a un'altra", () => {
  for (const g of GIRI) for (const n of QUANTE_ZERO) for (const schedine of schedineDi(ZERO(g))) {
    const b = bollette(nove.slice(0, n), ZERO(g, schedine));
    assert.equal(b.length, schedine);
    assert.equal(new Set(b.map((ids) => ids.join())).size, schedine, `${g} pronostici, ${n} partite, ${schedine} bollette`);
    for (let k = 0; k < n; k++) {
      const volte = ESEMPIO[g].map((t) => b.filter((ids) => ids[k] === nove[k].ruoli[t]).length);
      assert.ok(Math.min(...volte) >= 1 && Math.max(...volte) - Math.min(...volte) <= 1, `${g} ${n} ${schedine}: ${volte}`);
    }
  }
});

test("da zero: le schedine consigliate dipendono da pronostici e partite, mai meno dei pronostici", () => {
  assert.deepEqual(GIRI.map((g) => schedineDi(ZERO(g))[0]), GIRI);
  const c = (g, n) => schedineConsigliate(nove.slice(0, n), ZERO(g), quota);
  for (const g of GIRI) for (const n of [4, 9]) assert.ok(c(g, n) >= g && c(g, n) <= 16);
  assert.equal(schedineConsigliate([], ZERO(6), quota), 6);
  assert.ok(contiGirevole(nove, ZERO(5, 5), quota, 1).lista.every((x) => x.tipo === "zero"));
});

test("da zero: ogni tipo ha un pronostico in ogni partita e le modifiche a mano valgono solo per quel giro", () => {
  for (const x of nove) for (const t of Object.keys(TIPI)) assert.ok(x.es[x.ruoli[t]]?.q > 1 && x.es[x.ruoli[t]].p > 0, t);
  const o = ZERO(5, 7), mano = cambiaCasella({}, o, nove[0].m.ref, 0, "X");
  assert.equal(bollette(nove, { ...o, mano })[0][0], "X");
  assert.equal(quanteAMano(nove, { ...ZERO(6, 7), mano }), 0);
  assert.equal(quanteAMano(nove, { ...MIA, schedine: 7, mano }), 0);
});
