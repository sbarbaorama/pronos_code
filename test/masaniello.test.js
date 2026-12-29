import test from "node:test";
import assert from "node:assert/strict";
import { indiceEsiti } from "../js/storico.js";
import { BASE, cinque, regole, fine, valuta, puntata, finali, anteprima, controlla, nuovoPiano, nomeLibero, nomeScritto, conto, finaliCassetti, avvisi, proponi, proposteCassetti, inVista, nuovaGiocata, inAttesa, conGiocata, conEsito, senzaGiocata, riapri, annotaEsiti, caricaPiani, modificaPiani } from "../js/masaniello.js";

const vicino = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} invece di ${b}`);
const ora = new Date(2026, 11, 29, 9, 0);
const piano = (x = {}) => nuovoPiano({ ...BASE, ...x }, "Prova", ora, "p1");
let n = 0;
const una = (partita, quota = 1.6, quando = "2026-12-29 20:45") => ({ gambe: [{ partita, mercato: "1X2", selezione: "1", quando, prob: 60, quota }], quota, prob: 60 });
const gioca = (p, esito, { c = 0, quota = 1.6, euro = null } = {}) => {
  const k = conto(p), x = k.cassetti[c], e = euro ?? puntata(k.r, x.cassa, x.i, x.w, quota).euro;
  const g = nuovaGiocata(una(`A${++n} - B`, quota), { c, giro: x.giro, euro: e }, ora, `g${n}`);
  const q = conGiocata(p, g);
  assert.notEqual(q, p);
  return esito ? conEsito(q, g.id, esito) : q;
};

test("le puntate vanno a 5 centesimi, mai sopra la cassa", () => {
  for (const [a, b] of [[2.64, 2.65], [4.72, 4.7], [2.66, 2.65], [10.25, 10.25], [1.08, 1.1], [2.675, 2.7], [0.01, 0.05]]) assert.equal(cinque(a), b);
  assert.equal(cinque(37.58, 37.58), 37.55);
  assert.equal(cinque(12.99, 12.99), 12.95);
});

test("stessi numeri del programma di Stefano: 12 eventi, 7 prese, salvagente 6 al 100%, quota 1,64", () => {
  const r = { n: 12, k: 7, s: 6, salva: 100, q: 1.64 };
  vicino(valuta(r, 100, 0, 0).obiettivo, 120.49);
  // senza arrotondamenti: persa e poi vinta, la cassa e' 98,43
  let cassa = 100;
  const s1 = 11.07, s2 = 14.85;
  assert.equal(puntata(r, cassa, 0, 0, 1.64).euro, cinque(s1));
  cassa -= s1;
  assert.equal(puntata(r, cassa, 1, 0, 1.64).euro, cinque(s2));
  vicino(cassa + s2 * 0.64, 98.43);
});

test("con quote vere diverse il Salvagente resta 100 euro, entro i centesimi dell'arrotondamento", () => {
  const p0 = piano();
  const quote = [1.5, 1.9, 1.62, 1.55, 1.75, 1.5, 1.8, 1.6, 1.7, 1.53, 1.66, 1.58];
  for (const serie of ["VVPVPVPVPPVP", "PVPVVPVVPPVP", "VVVVVPPPPPVP"]) {
    let p = p0;
    [...serie].forEach((e, i) => { if (!conto(p).finito) p = gioca(p, e === "V" ? "won" : "lost", { quota: quote[i] }); });
    const k = conto(p);
    assert.equal(k.cassetti[0].stato, "salvo", serie);
    vicino(k.cassa, 100, 0.5);
  }
});

test("le puntate stanno sempre fra 5 centesimi e la cassa, con qualunque quota e serie", () => {
  let seme = 7;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  for (const x of [{}, { prot: 50 }, { prot: 0 }, { n: 11, k: 6, s: 3 }]) for (let g = 0; g < 200; g++) {
    const r = regole({ ...BASE, ...x });
    let cassa = 100, i = 0, w = 0;
    while (!fine(r, i, w)) {
      const quota = Math.round((1.2 + caso() * 1.6) * 100) / 100, s = puntata(r, cassa, i, w, quota);
      if (!s) { assert.ok(cassa < 0.05); break; }
      assert.ok(Number.isFinite(s.euro) && s.euro >= 0.05 && s.euro <= cassa + 1e-9, `${s.euro} con ${cassa}`);
      vicino(Math.round(s.euro * 20) / 20, s.euro, 1e-9);
      const v = caso() < 1 / quota;
      cassa = Math.round((cassa + (v ? s.euro * (quota - 1) : -s.euro)) * 100) / 100; i++; w += v ? 1 : 0;
    }
  }
});

test("perso l'obiettivo si punta tutta la cassa e lo si dice", () => {
  let p = piano();
  for (const e of ["lost", "lost", "lost", "lost", "lost"]) p = gioca(p, e);
  assert.equal(conto(p).cassetti[0].stato, "");
  p = gioca(p, "lost");
  const x = conto(p).cassetti[0], s = puntata(regole(p), x.cassa, x.i, x.w, 1.6);
  assert.equal(x.obiettivo, null);
  assert.ok(s.senzaObiettivo && s.tutto);
});

test("anteprima: i numeri della proposta", () => {
  const a = anteprima(BASE), c = anteprima({ ...BASE, tipo: "cassetti" }), cl = anteprima({ ...BASE, prot: 0 });
  vicino(a.obiettivo, 116.15); vicino(a.preso, 0.729, 0.001); vicino(a.salvo, 0.153, 0.001); vicino(a.perso, 0.118, 0.001);
  assert.equal(a.prima, 9.7); assert.equal(a.massima, 62.5); assert.equal(a.eventi, 12);
  vicino(c.obiettivo, 138, 0.1); vicino(c.utile, 0.695, 0.001); vicino(c.zero, 0.006, 0.001); assert.equal(c.eventi, 20); assert.equal(c.massima, 21.55);
  vicino(cl.obiettivo, 137.2, 0.1); assert.equal(cl.salvo, 0);
  const f = finali(regole(BASE), 7, 5);
  vicino(f.preso + f.salvo + f.perso, 1, 1e-9); vicino(f.preso, 0.931, 0.001);
});

test("impostazioni sbagliate", () => {
  assert.equal(controlla(BASE), ""); assert.equal(controlla({ ...BASE, tipo: "cassetti" }), "");
  for (const x of [{ cassa: null }, { qMin: 1 }, { qMax: 1.2 }, { quota: 1 }, { k: 13 }, { s: 7 }, { n: 1.5 }, { prot: 120 }, { tipo: "cassetti", ck: 6 }, { tipo: "cassetti", tipi: ["ou"] }]) assert.notEqual(controlla({ ...BASE, ...x }), "", JSON.stringify(x));
  assert.equal(nomeLibero("cassetti", [{ nome: "A cassetti" }, { nome: "A cassetti 2" }]), "A cassetti 3");
});

test("conto: vinta, rimborsata e in gioco; una sola giocata aperta per cassetto", () => {
  let p = gioca(piano(), "won", { euro: 10 });
  p = gioca(p, "void", { euro: 5 });
  let k = conto(p);
  assert.equal(k.cassa, 106); assert.equal(k.cassetti[0].i, 1); assert.equal(k.cassetti[0].w, 1); assert.equal(k.giocato, 10);
  p = gioca(p, null, { euro: 8 });
  k = conto(p);
  assert.equal(k.cassa, 106); assert.equal(k.rischio, 8);
  const mezzi = conto(gioca(gioca(piano(), "won", { euro: 10.25, quota: 1.5 }), "won", { euro: 7.4, quota: 1.57 }));
  assert.equal(mezzi.cassa, mezzi.cassetti[0].cassa, "stessi centesimi nel piano e nel cassetto");
  const altra = nuovaGiocata(una("X - Y"), { euro: 5 }, ora, "z");
  assert.equal(conGiocata(p, altra), p);
  assert.equal(conto(senzaGiocata(p, p.giocate[2].id)).rischio, 0);
});

test("cassetti: separati, chi finisce si riapre con i soldi messi da parte", () => {
  let p = piano({ tipo: "cassetti" });
  for (const e of ["won", "won", "won"]) p = gioca(p, e, { c: 0 });
  for (const e of ["lost", "lost", "lost"]) p = gioca(p, e, { c: 1 });
  let k = conto(p);
  assert.deepEqual(k.cassetti.map((x) => x.stato), ["preso", "perso", "", ""]);
  assert.equal(k.cassetti[2].cassa, 25);
  assert.ok(k.libera > 34 && k.finito === false);
  const f = finaliCassetti(k);
  vicino(f.utile + f.sotto + f.zero, 1, 1e-9);
  p = riapri(p, 1);
  k = conto(p);
  assert.equal(k.cassetti[1].giro, 1); assert.equal(k.cassetti[1].cassa, 25); assert.equal(k.cassetti[1].stato, "");
  assert.equal(k.versato, 100, "bastavano i soldi da parte"); assert.ok(k.libera < 11);
  // il secondo che si riapre prende da parte quello che c'e' e il resto e' denaro nuovo
  p = riapri(p, 0);
  k = conto(p);
  vicino(k.versato, 100 + 25 - p.riaperti[1].nuovi * 0 - (25 - p.riaperti[1].nuovi), 0.001);
  assert.ok(p.riaperti[1].nuovi > 14 && p.riaperti[1].nuovi < 16); assert.equal(k.libera, 0);
  assert.equal(riapri(p, 2), p, "un cassetto in gioco non si riapre");
});

test("esiti automatici: dall'indice, annotati, e quello a mano vince", () => {
  let p = gioca(piano(), null, { euro: 10 });
  const g = p.giocate[0];
    const i = indiceEsiti({ progetti: { mercati: { pronostici: [{ tipo: "singola", quando: "2026-12-29T20:45", evento: g.gambe[0].e, scelte: [{ mercato: "1X2", selezione: "1", esito: "won" }] }] } } });
    assert.equal(conto(p, i).cassa, 106);
    const [q] = annotaEsiti([p], i);
    assert.equal(q.giocate[0].gambe[0].a, "won");
    assert.equal(conto(q).cassa, 106, "resta anche senza indice");
    const l = [q];
    assert.equal(annotaEsiti(l, i), l, "niente di nuovo");
    assert.equal(conto(conEsito(q, g.id, "lost"), i).cassa, 90);
    assert.equal(conto(conEsito(conEsito(q, g.id, "lost"), g.id, ""), i).cassa, 106);
});

const r = (partita, mercato, selezione, prob, quota, x = {}) => ({ partita, mercato, selezione, prob, quota, sport: "Calcio", quando: "2026-12-29 20:45", contrasti: [], ...x });
const pool = [r("A - B", "Over/Under", "Under 3.5", 68, 1.5), r("A - B", "Doppia chance", "1X", 70, 1.55), r("C - D", "Goal/No Goal", "Goal", 66, 1.5), r("E - F", "Over/Under", "Over 2.5", 60, 1.7),
  r("G - H", "Primo tempo", "Under 1.5 1T", 75, 1.6), r("I - L", "Over/Under", "Over 2.5", 80, 1.7), r("M - N", "Over/Under", "Over 2.5", 70, 1.6, { quando: "2026-12-29 08:00" }),
  r("O - P", "Over/Under", "Over 2.5", 69, 1.6, { contrasti: ["Under"] }), r("Q - R", "1X2", "1", 69, 1.6, { quando: "2026-12-30 20:45" }), r("S - T", "1X2", "1", 80, 1.2)];

const nomi = (l) => l.map((x) => x.gambe.map((g) => g.partita).join(" + "));

test("proposte da una partita: la piu' probabile, solo del primo giorno e senza quelle iniziate o in contrasto", () => {
  const p = piano({ partite: 1 });
  assert.deepEqual(nomi(proponi(pool, p, "libero", undefined, ora)), ["A - B", "C - D", "E - F"]);
  assert.equal(proponi(pool, p, "libero", undefined, ora)[0].gambe[0].mercato, "Doppia chance");
  assert.deepEqual(nomi(proponi(pool, p, "ou", undefined, ora)), ["A - B", "E - F"]);
  const corner = r("U - V", "Corner", "Over 8.5 corner", 79, 1.55);
  assert.equal(nomi(proponi([...pool, corner], p, "libero", undefined, ora)).includes("U - V"), false);
  assert.deepEqual(nomi(proponi([...pool, corner], p, "corner", undefined, ora)), ["U - V"]);
  const q = conGiocata(p, nuovaGiocata(una("A - B"), { euro: 5 }, ora, "a"));
  assert.deepEqual(nomi(proponi(pool, q, "libero", undefined, ora)), ["C - D", "E - F"]);
});

const basse = [r("A - B", "Over/Under", "Over 1.5", 84, 1.2), r("C - D", "Doppia chance", "1X", 82, 1.25), r("E - F", "Doppia chance", "1X", 80, 1.24), r("G - H", "Over/Under", "Under 4.5", 90, 1.1), r("I - L", "1X2", "1", 70, 1.45)];
test("proposte da 2 e 3 partite con le regole delle bollette del mattino", () => {
  const due = proponi(basse, piano({ partite: 2 }), "libero", undefined, ora), tre = proponi(basse, piano({ partite: 3 }), "libero", undefined, ora);
  assert.deepEqual(due[0], { ...due[0], quota: 1.5, prob: 68.9 }); assert.deepEqual(nomi(due), ["A - B + C - D", "E - F + I - L"]);
  assert.deepEqual(nomi(tre), ["G - H + A - B + C - D"]); assert.equal(tre[0].quota, 1.65);
  for (const x of [...due, ...tre]) {
    const q = x.gambe.map((g) => g.quota);
    assert.ok(x.quota >= 1.5 && x.quota <= 1.9 && Math.max(...q) <= Math.min(...q) * 1.25);
    assert.equal(new Set(x.gambe.map((g) => g.partita)).size, x.gambe.length);
  }
  const miste = proponi([...basse, ...pool.filter((x) => x.partita === "S - T" || x.quota >= 1.5)], piano(), "libero", undefined, ora);
  assert.deepEqual([...new Set(inVista(miste).map((x) => x.gambe.length))].sort(), [1, 2, 3]);
  assert.deepEqual(miste.map((x) => x.prob), [...miste.map((x) => x.prob)].sort((a, b) => b - a));
});

test("giocata da due partite: ne basta una persa, la rimborsata vale quota 1", () => {
  const [x] = proponi(basse, piano({ partite: 2 }), "libero", undefined, ora), g = nuovaGiocata(x, { euro: 10 }, ora, "due"), p = conGiocata(piano(), g);
  const con = (a, b) => indiceEsiti({ progetti: { mercati: { pronostici: [[0, a], [1, b]].map(([i, e]) => ({ tipo: "singola", quando: "2026-12-29T20:45", evento: g.gambe[i].e, scelte: [{ mercato: g.gambe[i].m, selezione: g.gambe[i].s, esito: e }] })) } } });
  assert.equal(conto(p, con("won", null)).cassetti[0].aperta.id, "due");
  assert.equal(conto(p, con("won", "won")).cassa, 105);
  assert.equal(conto(p, con("lost", null)).cassa, 90);
  assert.equal(conto(p, con("won", "void")).cassa, 102);
  assert.equal(conto(p, con("void", "void")).cassetti[0].i, 0);
  const [q] = annotaEsiti([p], con("won", null));
  assert.equal(inAttesa([q])[0].gambe.length, 1);
  assert.equal(proponi(basse, p, "libero", undefined, ora).some((y) => nomi([y])[0].includes("A - B")), false);
});

test("cassetti: partite diverse, prima i cassetti con un tipo", () => {
  const p = piano({ tipo: "cassetti", partite: 1, tipi: ["libero", "ou", "gol", "corner"] }), l = proposteCassetti(pool, p, conto(p), {}, ora);
  assert.deepEqual([0, 1, 2, 3].map((c) => nomi(l.get(c))[0]), ["E - F", "A - B", "C - D", undefined]);
  const altra = l.get(1)[1].chiave, s = proposteCassetti(pool, p, conto(p), { 1: altra }, ora);
  assert.equal(nomi(s.get(1))[0], "E - F"); assert.equal(nomi(s.get(0))[0], "A - B");
});

test("avvisi su perdita e puntata", () => {
  const p = gioca(piano(), "lost", { euro: 45 }), k = conto(p);
  assert.equal(avvisi(p, k, 10).length, 1); assert.equal(avvisi(p, k, 30).length, 2);
  assert.equal(avvisi({ ...p, avvisi: {} }, k, 30).length, 0);
});

test("file: si tiene quello scritto da un altro dispositivo e si scarta quello illeggibile", async () => {
  let doc = { versione: 1, piani: [piano(), { id: "rotto" }] };
  const repo = { getJson: async () => ({ data: doc }), modificaJson: async (f, fn) => (doc = fn(doc)) };
  assert.equal((await caricaPiani(repo)).length, 1);
  const l = await modificaPiani(repo, (x) => [...x, { ...piano(), id: "p2" }], "x");
  assert.deepEqual(l.map((x) => x.id), ["p1", "p2"]);
  assert.deepEqual(await caricaPiani({ getJson: async () => null }), []);
});

test("nome scritto a mano: ripulito, corto, mai doppio; vuoto = quello del tipo", () => {
  assert.equal(nomeScritto("  Serale   Bet365 ", [], "classico", "Normale"), "Serale Bet365");
  assert.equal(nomeScritto("Serale", [{ nome: "Serale" }], "classico", "Normale"), "Serale 2");
  assert.equal(nomeScritto("", [{ nome: "Fibonacci" }], "ciclo", "Fibonacci"), "Fibonacci 2");
  assert.equal(nomeScritto("x".repeat(60), [], "classico", "Normale").length, 40);
});
