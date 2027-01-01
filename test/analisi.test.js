import test from "node:test";
import assert from "node:assert/strict";
import { spiega, comeQuesta, golCome, sfida, sostegno } from "../js/analisi.js";
import { ESPERIENZA } from "../js/esperienza.js";
import { commento, trovaForma } from "../js/commento.js";
import { normalizza } from "../js/strategia.js";

const E = ESPERIENZA.calcio, b = (v, n, p, gf = 10, gs = 10) => ({ g: v + n + p, v, n, p, gf, gs });
const gare = (t, dove = "C") => t.split(" ").map((x) => { const [fatti, subiti] = x.split("-").map(Number); return { dove, fatti, subiti }; });
const una = (x, re, lato = "casa", sport = "calcio") => spiega(sport, lato, x).find((f) => re.test(f)) || "";

test("le tabelle misurate sono complete e hanno senso", () => {
  for (const s of ["calcio", "basket"]) {
    const f = ESPERIENZA.fasce[s === "calcio" ? "punti" : "nba"], t = ESPERIENZA[s].esito;
    assert.equal(t.length, f.casa.length + 1);
    for (const r of t) { assert.equal(r.length, f.fuori.length + 1); for (const [v, p] of r) assert.ok(v > 0 && p > 0 && v + p <= 101); }
    // piu' forte chi gioca in casa, piu' vittorie (a parita' di ospite)
    for (let j = 0; j < t[0].length; j++) assert.ok(t.at(-1)[j][0] > t[0][j][0]);
  }
  assert.equal(E.gol.length, ESPERIENZA.fasce.gol.length + 1);
});

test("8 vittorie su 8 in casa: quanto pesa davvero", () => {
  assert.equal(una({ b: b(8, 0, 0) }, /su 100/), `È un segnale forte, non una garanzia: chi aveva vinto tutte le sue partite in casa dopo 8-11 partite ha vinto la successiva ${E.casa["vinte-1"][0]} volte su 100, contro le ${E.casa.tutte[0]} di una squadra qualunque in casa.`);
  // 13 su 13: i casi sono pochi, vale il gruppo di prima
  assert.match(una({ b: b(13, 0, 0) }, /su 100/), /dopo 8-11 partite/);
  assert.match(una({ b: b(1, 2, 6) }, /su 100/, "fuori"), /aveva perso almeno 6 partite su 10 fuori casa/);
  assert.deepEqual(spiega("calcio", "casa", { b: b(4, 0, 0) }), []);      // troppo presto
  assert.match(una({ b: b(4, 3, 3), campionato: [100, 1.5, 1.1, 2.6, 75, 50, 52, 30, 22] }, /media del campionato/), /^Fa 1,5 punti a partita in casa, la media del campionato è 1,5: un rendimento normale/);
});

test("il bilancio si scrive se la frase sulla squadra non lo dice", () => {
  const x = (detto) => una({ b: b(2, 5, 5), detto }, /su 100/, "fuori");
  assert.match(x("Preston è ultima. In trasferta non perde da 5 partite."), /^Fuori casa ha vinto 2 partite su 12\. Conta, ma/);
  assert.match(x("Preston è ultima. In trasferta ha vinto solo 2 partite su 12."), /^Conta, ma/);
});

test("vittorie di misura o larghe, solo se non manca nessuna partita", () => {
  const u = gare("1-0 2-1 1-0 3-2 4-0 1-1");
  assert.match(una({ b: b(5, 1, 0), ultime: u }, /un solo gol/), /^Attenzione però: 4 delle 5 vittorie sono di un solo gol/);
  assert.match(una({ b: b(5, 1, 0), ultime: gare("3-0 2-0 1-0 3-1 4-0 1-1") }, /un solo gol/), /solo 1 delle 5 vittorie è di un solo gol/);
  assert.equal(una({ b: b(6, 1, 0), ultime: u }, /un solo gol/), "");
});

test("contro chi: squadre forti, calendario facile o difficile", () => {
  const x = (bil, alte, forte = null) => una({ b: bil, alte, rivale: "Hull", forte }, /metà alta/);
  assert.match(x(b(7, 1, 2), { v: 1, n: 1, p: 2 }, true), /però, in casa ha vinto una volta sola su 4, e Hull è una di queste\.$/);
  assert.match(x(b(7, 1, 2), { v: 3, n: 1, p: 0 }, false), /^Ci è riuscita anche con le squadre forti: 3 vittorie su 4 contro la metà alta della classifica\.$/);
  assert.match(x(b(8, 0, 0), { v: 1, n: 0, p: 0 }), /facile: solo 1 partita su 8/);
  assert.match(x(b(1, 1, 7), { v: 0, n: 1, p: 6 }, false), /difficile: 7 partite su 9 .*Hull non è una di queste\.$/);
  assert.doesNotMatch(x(b(1, 1, 7), { v: 0, n: 1, p: 6 }, null), /Hull/);
  assert.equal(x(b(4, 3, 3), { v: 1, n: 1, p: 3 }), "");
});

test("confronto con l'anno scorso a parità di partite", () => {
  const scorsa = (t, stesso = true) => ({ stesso, gare: gare(t) }), v = (n, x) => Array(n).fill(x).join(" "), x = (bil, s, sport) => una({ b: bil, scorsa: s }, /^L'anno scorso/, "casa", sport);
  assert.equal(x(b(8, 0, 0), scorsa(`${v(3, "0-1")} ${v(3, "1-1")} ${v(2, "1-0")} ${v(11, "0-1")}`)), `L'anno scorso in casa, dopo 8 partite, aveva 9 punti, oggi ne ha 24. È un salto recente e va preso con prudenza: chi va forte solo da quest'anno ha vinto ${E.casa["forte-debole"][0]} volte su 100, chi lo fa da due stagioni ${E.casa["forte-forte"][0]}.`);
  assert.match(x(b(8, 0, 0), scorsa(v(19, "2-0"))), /Va bene da due stagioni, quindi il dato è solido/);
  assert.match(x(b(1, 2, 5), scorsa(v(19, "2-0"))), /È un calo netto/);
  assert.match(x(b(1, 2, 5), scorsa(v(19, "0-1"))), /Le difficoltà non sono nuove\.$/);
  // gli stessi punti dopo le stesse partite: niente «sta facendo meglio», anche se poi l'anno scorso e' finito male
  assert.match(x(b(3, 4, 1), scorsa(`${v(3, "1-0")} ${v(4, "1-1")} 0-1 ${v(11, "0-1")}`)), /aveva 13 punti, oggi ne ha 13\. Più o meno lo stesso passo\.$/);
  assert.match(x(b(8, 0, 0), scorsa(v(19, "2-0"), false)), /altro campionato: il confronto vale poco\.$/);
  assert.match(x(b(9, 0, 10), scorsa(`${v(14, "110-100")} ${v(27, "100-110")}`), "basket"), /^L'anno scorso in casa, dopo 19 partite, ne aveva vinte 14, oggi 9\. Sta facendo peggio\.$/);
  assert.match(x(b(5, 0, 1), scorsa(v(10, "3-1")), "volley"), /ne aveva vinte 6, oggi 5/);      // pallavolo: confronto senza «su 100»
});

test("la sfida: partite passate con gli stessi numeri e accordo con il modello", () => {
  const c = b(8, 0, 0, 20, 4), o = b(1, 2, 6, 7, 16), q = comeQuesta("calcio", c, o);
  assert.deepEqual(q, [E.esito[4][0][0], 100 - E.esito[4][0][0] - E.esito[4][0][1], E.esito[4][0][1]]);
  assert.match(sfida("calcio", "A", "B", c, o, { p1: q[0] - 3, p2: q[2] + 1 })[1], /^Il modello dice quasi lo stesso/);
  assert.match(sfida("calcio", "A", "B", c, o, { p1: q[0] - 20, p2: q[2] + 8 })[1], /^Il modello crede meno in A \(/);
  assert.equal(comeQuesta("calcio", b(2, 1, 1), o), null);
  assert.equal(comeQuesta("volley", c, o), null);
  assert.match(sfida("volley", "A", "B", b(7, 0, 1), b(1, 0, 7), null)[0], /A in casa vince spesso e B fuori perde spesso/);
});

test("il consiglio: confermato dai dati o da prendere con prudenza", () => {
  const c = b(8, 0, 0, 20, 4), o = b(1, 2, 6, 7, 16), q = comeQuesta("calcio", c, o), g = golCome(c, o), r = (mercato, selezione, prob, partita = "A - B") => ({ partita, mercato, selezione, prob });
  assert.match(sostegno("calcio", r("1X2", "1", q[0]), "A vincente", c, o), /lo confermano\.$/);
  assert.match(sostegno("calcio", r("Over/Under", "Over 2.5", g.o25 + 15), "Over 2.5", c, o), new RegExp(`uscito ${g.o25} volte su 100.*prudenza\\.$`));
  assert.match(sostegno("calcio", r("Rimborso se pari", "1 rimborso se pari", 80), "A", c, o), new RegExp(`uscito ${Math.round((100 * q[0]) / (q[0] + q[2]))} volte`));
  assert.equal(sostegno("calcio", r("Multigol", "Multigol 2-4", 65), "Multigol 2-4", c, o), "");
  assert.match(sostegno("basket", r("Vincente", "B", 50), "B vincente", b(4, 0, 6), b(8, 0, 2)), /^B vincente: in partite con questi numeri è uscito \d+ volte/);
});

test("le colonne nuove arrivano dalla sezione forma; senza, il commento resta intero", () => {
  const COL = ["Sport", "Data", "Casa", "Ospite", "Giocate casa", "Giocate ospite", "Ultime casa", "Ultime ospite", "Precedenti", "Anno scorso casa", "Anno scorso ospite", "Con le migliori casa", "Con le migliori ospite"];
  const f = trovaForma({ colonne: COL, righe: [["calcio", "2027-01-01 21:00", "A", "B", "0", "0", "", "", "", "=;2-1;0-3", "~;1-1", "1-0-2", ""]] }, "calcio", "2027-01-01 21:00", "A", "B");
  assert.deepEqual([f.casa.scorsa, f.osp.scorsa, f.casa.alte, f.osp.alte], [{ stesso: true, gare: [{ fatti: 2, subiti: 1 }, { fatti: 0, subiti: 3 }] }, { stesso: false, gare: [{ fatti: 1, subiti: 1 }] }, { v: 1, n: 0, p: 2 }, null]);
  const v = trovaForma({ colonne: COL.slice(0, 9), righe: [["calcio", "2027-01-01 21:00", "A", "B", "1", "1", "C1-0", "F0-1", ""]] }, "calcio", "2027-01-01 21:00", "A", "B");
  assert.equal(v.casa.scorsa, null);
  assert.equal(commento({ sport: "calcio", partita: "A - B", forma: v, scelte: [], strategia: normalizza({}) }), null);
});
