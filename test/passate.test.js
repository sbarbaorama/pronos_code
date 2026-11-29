import test from "node:test";
import assert from "node:assert/strict";
import { nascondiIniziate } from "../js/model.js";

const ADESSO = new Date(2026, 10, 28, 17, 15);
const sec = (colonne, righe, extra = {}) => ({ id: "calcio_favorita", sport: "calcio", colonne, righe, gambe: null, ...extra });

test("nascondiIniziate toglie le partite gia' iniziate (Date, Data o date) e tiene le future", () => {
  const s = sec(["Date", "Home"], [["2026-11-28 17:30", "Futura"], ["2026-11-28 17:15", "Inizia ora"], ["2026-11-28 14:00", "Passata"], ["2026-11-27 20:45", "Ieri"]]);
  assert.deepEqual(nascondiIniziate(s, ADESSO).righe.map((r) => r[1]), ["Futura"]);
  assert.deepEqual(nascondiIniziate(sec(["Data", "x"], [["2026-11-28 18:00", "a"], ["2026-11-28 09:00", "b"]]), ADESSO).righe.map((r) => r[1]), ["a"]);
  assert.deepEqual(nascondiIniziate(sec(["date", "x"], [["2026-11-29T01:00", "a"], ["2026-11-28 02:00", "b"]]), ADESSO).righe.map((r) => r[1]), ["a"]);
});

test("nascondiIniziate lascia stare righe senza ora, sezioni senza data, bollette e classifiche", () => {
  const senzaOra = sec(["Date", "x"], [["2026-11-20", "a"]]);
  assert.equal(nascondiIniziate(senzaOra, ADESSO).righe.length, 1);
  const noData = sec(["Squadra", "x"], [["a", "b"]]);
  assert.equal(nascondiIniziate(noData, ADESSO), noData);
  const bol = sec(["Date", "x"], [["2026-11-20 10:00", "a"]], { gambe: [[]] });
  assert.equal(nascondiIniziate(bol, ADESSO), bol);
  const cl = sec(["Date", "x"], [["2026-11-20 10:00", "a"]], { id: "classifiche_volley" });
  assert.equal(nascondiIniziate(cl, ADESSO), cl);
  const originale = sec(["Date", "x"], [["2026-11-20 10:00", "a"]]);
  nascondiIniziate(originale, ADESSO);
  assert.equal(originale.righe.length, 1);
});
