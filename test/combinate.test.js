import { test } from "node:test";
import assert from "node:assert/strict";
import { favorite, conQuote, buone, componi, aMano, sposta, gambeDi, testoCombinate, FILTRI, FILTRO, filtroPronto, inClassifica, segnalata } from "../js/combinate.js";

const m = (n, p, q, ora = "20:00") => ({ ref: `r${n}`, partita: `A${n} - B${n}`, quando: `2026-12-30 ${ora}`, giorno: "2026-12-30", lega: "", fav: `A${n}`, p, q, book: "" });
const refs = (l) => l.map((b) => b.gambe.map((x) => x.ref));

test("favorite: prende la squadra piu' probabile con la sua quota", () => {
  const colonne = ["date", "league", "home", "away", "p_home", "q_home", "q_away", "q_book_home", "q_book_away"];
  const [a] = favorite({ colonne, righe: [["2026-12-30T18:00", "Serie A", "Casa", "Fuori", "0.12", "7", "1.15", "Bet365", "Bet365"]] });
  assert.deepEqual([a.fav, a.p, a.q, a.book, a.giorno], ["Fuori", 0.88, 1.15, "Bet365", "2026-12-30"]);
});
test("buone: solo le convenienti, prima chi rende di piu'; una quota scritta sotto la minima toglie la partita", () => {
  const l = [m(1, 0.95, 1.08), m(2, 0.9, 1.2), m(3, 0.7, 1.6), m(4, 0.9, 1.05), m(5, 0.9, null)];
  assert.deepEqual(buone(l).map((x) => x.ref), ["r2", "r1"]);
  assert.deepEqual(buone(conQuote(l, { r2: 1.05, r5: 1.3 })).map((x) => x.ref), ["r5", "r1"]);
});
test("componi: 2-5 partite, nessuna in due bollette, niente bollette incomplete", () => {
  const l = [1, 2, 3, 4, 5].map((n) => m(n, 0.95, 1.2 - n / 100));
  assert.deepEqual(refs(componi(l, 2, 3)), [["r1", "r2"], ["r3", "r4"]]);
  assert.deepEqual(refs(componi(l, 5, 1)), [["r1", "r2", "r3", "r4", "r5"]]);
  assert.deepEqual(componi(l.slice(0, 2), 3, 1), []);
});
test("automatico: aggiunge partite finche' la quota arriva a 1,40, almeno 2 e al massimo 5", () => {
  assert.equal(componi([m(1, 0.9, 1.25), m(2, 0.9, 1.25), m(3, 0.9, 1.2)])[0].gambe.length, 2);
  assert.equal(componi([1, 2, 3, 4, 5, 6].map((n) => m(n, 0.96, 1.06)))[0].gambe.length, 5);
  assert.equal(componi([1, 2, 3].map((n) => m(n, 0.96, 1.06)))[0].gambe.length, 3);
  assert.equal(componi([m(1, 0.9, 1.25)]).length, 0);
});
test("la quota da raggiungere cambia il numero di partite consigliato", () => {
  const l = [1, 2, 3, 4, 5].map((n) => m(n, 0.9, 1.2));
  assert.deepEqual([1.2, 1.44, 1.5, 2, 9].map((meta) => componi(l, 0, 1, meta)[0].gambe.length), [2, 2, 3, 4, 5]);
});
test("consigliate: niente partite che non servono per arrivare alla quota", () => {
  const l = [m(1, 0.99, 1.05), m(2, 0.9, 1.15), m(3, 0.86, 1.2), m(4, 0.88, 1.16)];
  assert.deepEqual(refs(componi(l, 0, 1, 1.3)), [["r2", "r3"]]);
});
test("a mano: si aggiunge, si toglie e si sposta; una partita sta in una bolletta sola", () => {
  const l = [m(1, 0.9, 1.2, "21:00"), m(2, 0.9, 1.2), m(3, 0.9, 1.1)];
  let s = [["r1", "r2"], []];
  s = sposta(s, "r3", 1); s = sposta(s, "r1", 1);
  assert.deepEqual(refs(aMano(l, s)), [["r2"], ["r3", "r1"]]);
  assert.deepEqual(refs(aMano(l, sposta(s, "r3", -1))), [["r2"], ["r1"]]);
  assert.deepEqual(refs(aMano(l.slice(1), s)), [["r2"], ["r3"]]); // r1 e' iniziata
});
test("gambe per BankBet e testo da copiare", () => {
  const l = componi([m(1, 0.9, 1.25), m(2, 0.9, 1.2, "18:00")], 2);
  assert.deepEqual(gambeDi(l[0]).map((g) => [g.e, g.m, g.s, g.o, g.p, g.sp]), [["A2 - B2", "Testa a testa", "A2", 1.2, 90, "Pallavolo"], ["A1 - B1", "Testa a testa", "A1", 1.25, 90, "Pallavolo"]]);
  assert.equal(testoCombinate(l), "quota 1,50\nA2 - B2: vince A2 (1,20)\nA1 - B1: vince A1 (1,25)");
});
test("filtro: allargandolo entrano piu' partite; la regola di base resta quella stretta", () => {
  const l = [m(1, 0.9, 1.2), m(2, 0.76, 1.3), m(3, 0.76, 1.55), m(4, 0.71, 1.7), m(5, 0.6, 1.9)];
  assert.deepEqual(FILTRI.map((f) => buone(l, f).length), [1, 3, 4]);
  assert.equal(buone(l).length, 1);
  assert.equal(filtroPronto(FILTRO).nome, "Un po' più largo");
  assert.equal(filtroPronto({ ...FILTRO, prob: 77 }), undefined);
  assert.deepEqual(refs(componi(l, 2, 1, 1.4, FILTRO)), [["r1", "r3"]]);
});
const lega = (n, punti) => ({ lega: "Serie A", colonne: ["Pos", "Squadra", "G", "Pt"], righe: Array.from({ length: n }, (_, i) => [String(i + 1), `T${i + 1}`, "10", String(punti(i + 1))]) });
const gara = (casa, osp, fav) => ({ partita: `${casa} - ${osp}`, lega: "Serie A", fav });
test("classifica: prime contro ultime e divario di punti, solo a favore della favorita", () => {
  const leghe = [lega(12, (p) => 30 - 2 * p)], c = (a, b, f) => segnalata(inClassifica(leghe, gara(a, b, f)), FILTRO);
  assert.equal(c("T2", "T11", "T2"), "prime");
  assert.equal(c("T11", "T2", "T2"), "prime");
  assert.equal(c("T2", "T11", "T11"), "");
  assert.equal(c("T5", "T9", "T5"), "divario"); // 0,8 punti a partita e 4 posti su 12
  assert.equal(c("T5", "T8", "T5"), "");
  assert.equal(c("T5", "Altra", "T5"), "");
  const g = inClassifica(leghe, gara("T5", "T9", "T5"));
  assert.equal(segnalata(g, { ...FILTRO, conDivario: false }), "");
  assert.equal(segnalata({ ...g, fav: { ...g.fav, g: 4 } }, FILTRO), "");
  // Campionato da 8: 4a contro 5a non e' «prime contro ultime»
  assert.equal(segnalata(inClassifica([lega(8, () => 10)], gara("T4", "T5", "T4")), FILTRO), "");
});
