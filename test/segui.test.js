import test from "node:test";
import assert from "node:assert/strict";
import { cercatore, comeVa, conta } from "../js/segui.js";

const P = (sport, punti, x = {}) => ({ id: "1", sport, casa: "A", osp: "B", fase: "gioco", momento: "60'", punti, corner: null, tempo: null, primo: false, novanta: true, oltre: false, parziali: [], eventi: [], ...x });
const va = (sport, mercato, selezione, p, esito) => { const v = comeVa({ sport, partita: "A - B", mercato, selezione }, p, esito); return v && [v.stato, v.serve]; };

test("calcio: tutti i mercati dell'app hanno un giudizio", () => {
  const p = P("Calcio", [1, 0], { tempo: [1, 0], corner: 7 });
  const attesi = [["1X2", "A", "si"], ["1X2", "B", "no"], ["Over/Under", "Over 1.5", "no"], ["Over/Under", "Under 3.5", "si"], ["Doppia chance", "1X", "si"], ["Multigol", "Multigol 1-3", "si"], ["Goal/No Goal", "Goal", "no"],
    ["Primo tempo", "Under 1.5 1T", "won"], ["Risultato esatto", "1-0", "si"], ["Risultato esatto", "0-1", "lost"], ["Multi esiti 1", "1-0 / 2-0 / 2-1", "si"], ["Squadra segna", "Casa segna", "won"], ["Squadra segna", "Ospite segna", "no"],
    ["Combo", "1X + Over 1.5", "no"], ["Handicap gol", "1 vince di 2+", "no"], ["Rimborso se pari", "2 rimborso se pari", "no"], ["Corner", "Over 6.5", "won"], ["Corner", "Over 9.5", "no"]];
  for (const [m, s, stato] of attesi) assert.equal(va("calcio", m, s, p)?.[0], stato, `${m} ${s}`);
  assert.deepEqual(va("calcio", "Over/Under", "Over 1.5", p), ["no", "serve 1 gol"]);
});

test("senza dati non si inventa: corner mancanti, cartellini, partita rinviata, non iniziata o ai supplementari", () => {
  const p = P("Calcio", [1, 0]);
  assert.equal(va("calcio", "Corner", "Over 9.5", p), null);
  assert.equal(va("calcio", "Cartellini", "Over 4.5", p), null);
  assert.equal(va("calcio", "1X2", "A", { ...p, fase: "stop" }), null);
  assert.equal(va("calcio", "1X2", "A", { ...p, fase: "pre" }), null);
  assert.equal(va("calcio", "1X2", "A", { ...p, novanta: false }), null);
  assert.equal(va("calcio", "1X2", "A", null), null);
});

test("corner e cartellini: si dice anche quanti sono", () => {
  const p = P("Calcio", [1, 0], { corner: 7, cartellini: 4 });
  assert.deepEqual(va("calcio", "Corner", "Over 9.5", p), ["no", "7 finora, mancano 3 corner"]);
  assert.deepEqual(va("calcio", "Cartellini", "Over 4.5", p), ["no", "4 finora, manca 1 cartellino"]);
  assert.deepEqual(va("calcio", "Cartellini", "Under 4.5", { ...p, fase: "fine" }), ["won", "4 in tutto"]);
});

test("l'esito della VM vale sempre, anche senza risultato", () => {
  assert.deepEqual(va("calcio", "Cartellini", "Over 4.5", null, "won"), ["won", ""]);
});

test("basket: vincente, handicap, totale e punti di una squadra", () => {
  const p = P("Basket", [60, 50]);
  assert.equal(va("basket", "Testa a testa", "A", p)[0], "si");
  assert.equal(va("basket", "Handicap", "A -12.5", p)[0], "no");
  assert.deepEqual(va("basket", "Totale punti", "Over 110.5", p), ["no", "mancano 1 punti"]);
  assert.deepEqual(va("basket", "Punti squadra", "A over 60.5 punti", p), ["no", "manca 1 punto"]);
  assert.equal(va("basket", "Punti squadra", "A over 59.5 punti", p)[0], "won");
  assert.equal(va("basket", "Punti squadra", "B over 59.5 punti", { ...p, fase: "fine" })[0], "lost");
});

test("pallavolo: set vinti e punti del set in corso", () => {
  const p = P("Pallavolo", [1, 0], { parziali: [[25, 20], [10, 12]] });
  assert.equal(va("volley", "Testa a testa", "A", p)[0], "si");
  assert.equal(va("volley", "Testa a testa", "B", { ...p, punti: [3, 0], fase: "fine", parziali: [[25, 20], [25, 20], [25, 20]] })[0], "lost");
});

test("la partita si cerca prima su ESPN e poi nei file della VM", () => {
  const inizio = new Date(2026, 11, 28, 18, 0).getTime();
  const espn = [{ ...P("Calcio", [2, 0]), id: "espn:1", casa: "Inter Milan", osp: "Lecce", inizio }];
  const vm = { giorno: "2026-12-28", aggiornato: "2026-12-28 18:50", partite: [{ id: 1, quando: "2026-12-28 18:00", partita: "Inter - Lecce", stato: "2T", minuto: 50, gol: [1, 0] }, { id: 2, quando: "2026-12-28 18:00", partita: "Zoman - Soa", stato: "1T", minuto: 30, gol: [0, 0] }] };
  const cerca = cercatore(espn, vm, null, new Date(2026, 11, 28, 18, 52).getTime());
  assert.deepEqual(cerca({ sport: "Calcio", quando: "2026-12-28 18:00", partita: "Inter - Lecce" }).punti, [2, 0]);
  assert.deepEqual(cerca({ sport: "calcio", quando: "2026-12-28 18:00", partita: "Zoman - Soa" }).punti, [0, 0]);
  assert.equal(cerca({ sport: "basket", quando: "2026-12-28 18:00", partita: "Zoman - Soa" }), null);
});

test("il conto: decise, per ora, senza risultato", () => {
  assert.deepEqual(conta(["won", "won", "lost", "si", undefined]), [["won", 2, "prese"], ["lost", 1, "persa"], ["si", 1, "per ora sì"], ["", 1, "senza risultato"]]);
});
