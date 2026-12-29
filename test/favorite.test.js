import test from "node:test";
import assert from "node:assert/strict";
import { sezioneFavorite, contaFavorite, conviene } from "../js/favorite.js";
import { buildPool } from "../js/builder.js";

const COL = ["giornata", "date", "league", "home", "away", "p_home", "p_away", "favorite", "favorite_prob", "q_home", "q_away", "q_book_home", "q_book_away"];
const riga = (casa, osp, p, qc, qo) => ["2026-12-30", "2026-12-30 18:00", "SuperLega", casa, osp, String(p), String(1 - p), "", "", qc, qo, "Bet365", "Pinnacle"];
const tutte = (...righe) => ({ id: "volley_tutte", sport: "volley", titolo: "", colonne: COL, righe });

test("passano solo le favorite dall'80% con quota fino a 1,45 e probabilita' x quota almeno 1", () => {
  assert.deepEqual([conviene(90, 1.16), conviene(90, 1.1), conviene(79.9, 1.4), conviene(85, 1.5), conviene(80, 1.25), conviene(90, null)], [true, false, false, false, true, false]);
  const s = sezioneFavorite([tutte(riga("A", "B", 0.9, "1.16", "5"), riga("C", "D", 0.15, "4", "1.3"), riga("E", "F", 0.9, "1.05", "9"), riga("G", "H", 0.95, "", "9"), riga("I", "L", "", "1.2", "4"))]);
  assert.deepEqual(s.righe.map((r) => r.slice(2)), [["C", "D", "D", 85, 1.3, 1.18, "Pinnacle"], ["A", "B", "A", 90, 1.16, 1.12, "Bet365"]]); // prima quella che rende di piu'
  assert.equal(sezioneFavorite([]), null);
  assert.deepEqual(sezioneFavorite([tutte()]).righe, []); // la sezione resta, vuota
});

test("in «Crea bolletta» e' la stessa scelta di «Favorite del giorno», contata una volta", () => {
  const giocate = { id: "volley_giocate", sport: "volley", titolo: "", colonne: ["date", "league", "game", "market", "pick", "p", "fair_odds", "odds"], righe: [["2026-12-30 18:00", "SuperLega", "A - B", "Vincente", "A", "0.9", "1.11", "1.16"]] };
  const pool = buildPool([giocate, sezioneFavorite([tutte(riga("A", "B", 0.9, "1.16", "5"), riga("C", "D", 0.15, "4", "1.3"))])]);
  assert.deepEqual(pool.map((r) => [r.partita, r.mercato, r.selezione, r.quota, r.fonti.length]).sort(), [["A - B", "Testa a testa", "A", 1.16, 1], ["C - D", "Testa a testa", "D", 1.3, 1]]);
});

test("il conto usa solo le partite nuove, chiuse e dentro la regola", () => {
  const r = (giorno, prob, quota, esito, sport = "Pallavolo", tipo = "vincente") => ["mercati", "", sport, "", giorno, "A - B", "L", [[tipo, "Testa a testa", "A", prob, quota, esito, ""]]];
  const mese = { righe: [r("2026-12-30", 90, 1.2, 1), r("2026-12-31", 85, 1.3, 0), r("2026-12-29", 90, 1.2, 1), r("2026-12-30", 70, 1.4, 1), r("2026-12-30", 90, 1.2, null), r("2026-12-30", 90, 1.2, 2),
    r("2026-12-30", 90, 1.2, 1, "Basket"), r("2026-12-30", 90, 1.2, 1, "Pallavolo", "handicap_set")] };
  assert.deepEqual(contaFavorite([mese, null]), { n: 2, prese: 1, resa: 0.6 });
  assert.deepEqual(contaFavorite([]), { n: 0, prese: 0, resa: null });
});
