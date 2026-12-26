import test from "node:test";
import assert from "node:assert/strict";
import { nascondiFinite, separaInCorso, quanteInCorso, iniziata, finita, inCorso } from "../js/model.js";

const ADESSO = new Date(2026, 10, 28, 17, 15);
const sec = (colonne, righe, extra = {}) => ({ id: "calcio_favorita", sport: "calcio", colonne, righe, gambe: null, ...extra });

test("nascondiFinite toglie le partite iniziate da 2 ore (Date, Data o date), tiene quelle in corso e le future", () => {
  const s = sec(["Date", "Home"], [["2026-11-28 17:30", "Futura"], ["2026-11-28 17:15", "Inizia ora"], ["2026-11-28 15:16", "In corso"], ["2026-11-28 15:15", "Due ore fa"], ["2026-11-28 14:00", "Passata"], ["2026-11-27 20:45", "Ieri"]]);
  assert.deepEqual(nascondiFinite(s, ADESSO).righe.map((r) => r[1]), ["Futura", "Inizia ora", "In corso"]);
  assert.deepEqual(nascondiFinite(sec(["Data", "x"], [["2026-11-28 18:00", "a"], ["2026-11-28 09:00", "b"]]), ADESSO).righe.map((r) => r[1]), ["a"]);
  assert.deepEqual(nascondiFinite(sec(["date", "x"], [["2026-11-29T01:00", "a"], ["2026-11-28 02:00", "b"]]), ADESSO).righe.map((r) => r[1]), ["a"]);
});

test("nascondiFinite lascia stare righe senza ora, sezioni senza data, bollette e classifiche", () => {
  const senzaOra = sec(["Date", "x"], [["2026-11-20", "a"]]);
  assert.equal(nascondiFinite(senzaOra, ADESSO).righe.length, 1);
  const noData = sec(["Squadra", "x"], [["a", "b"]]);
  assert.equal(nascondiFinite(noData, ADESSO), noData);
  const bol = sec(["Date", "x"], [["2026-11-20 10:00", "a"]], { gambe: [[]] });
  assert.equal(nascondiFinite(bol, ADESSO), bol);
  const cl = sec(["Date", "x"], [["2026-11-20 10:00", "a"]], { id: "classifiche_volley" });
  assert.equal(nascondiFinite(cl, ADESSO), cl);
  const originale = sec(["Date", "x"], [["2026-11-20 10:00", "a"]]);
  nascondiFinite(originale, ADESSO);
  assert.equal(originale.righe.length, 1);
});

test("in corso: dall'inizio a 2 ore dopo, anche oltre la mezzanotte; senza ora non si sa", () => {
  assert.equal(inCorso("2026-11-28 17:16", ADESSO), false);
  assert.equal(inCorso("2026-11-28 17:15", ADESSO), true);
  assert.equal(inCorso("2026-11-28 15:15", ADESSO), false);
  assert.equal(inCorso("2026-11-28 23:00", new Date(2026, 10, 29, 0, 30)), true);
  assert.equal(finita("2026-11-28 23:00", new Date(2026, 10, 29, 1, 0)), true);
  assert.equal(inCorso("2026-11-28", ADESSO), false);
  assert.equal(iniziata("2026-11-28 16:00", ADESSO), true); // per la multipla conta l'inizio
});

test("separaInCorso conta le partite in corso e le toglie solo se richiesto, anche da Tutte le partite", () => {
  const righe = [["2026-11-28 17:30", "Futura"], ["2026-11-28 16:00", "In corso"], ["2026-11-29 15:00", "Domani"]];
  const s = sec(["Date", "Home"], righe, { tutte: ["f", "c", "d"] });
  const via = separaInCorso(s, true, ADESSO), tutte = separaInCorso(s, false, ADESSO);
  assert.deepEqual([via.righe.map((r) => r[1]), via.tutte], [["Futura", "Domani"], ["f", "d"]]);
  assert.equal(tutte.righe.length, 3);
  assert.deepEqual([quanteInCorso(via), quanteInCorso(tutte), quanteInCorso(via, "2026-11-28"), quanteInCorso(via, "2026-11-29")], [1, 1, 1, 0]);
  const bol = sec(["Data", "x"], [["2026-11-28 16:00", "a"]], { gambe: [[]] });
  assert.equal(separaInCorso(bol, true, ADESSO), bol);
});
