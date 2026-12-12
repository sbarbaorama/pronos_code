import test from "node:test";
import assert from "node:assert/strict";
import { elencoLeghe, filtraSezione, filtraPerLega, paeseDi, nomeNudo } from "../js/leghe.js";

const sec = (id, sport, colonne, righe, extra = {}) => ({ id, sport, colonne, righe, ...extra });
const FAV = sec("calcio_favorita", "calcio", ["Date", "League", "Home", "Away"], [
  ["2026-12-12 15:00", "🇮🇹 Serie A (IT)", "Inter", "Lecce"],
  ["2026-12-12 18:00", "🇮🇹 Serie A (IT)", "Roma", "Milan"],
  ["2026-12-12 20:00", "🇹🇷 Süper Lig (TR)", "Galatasaray", "Fenerbahce"]]);
const GOAL = sec("calcio_goal", "calcio", ["Date", "League", "Home", "Away"], [["2026-12-12 15:00", "🇮🇹 Serie A (IT)", "Inter", "Lecce"]]);
const VOLLEY = sec("volley_tutte", "volley", ["date", "league", "home", "away"], [["2026-12-12 16:00", "Efeler Ligi (TR)", "Ziraat", "Halkbank"]]);

test("elenco dei campionati: partite diverse per campionato, per sport e paese", () => {
  const e = elencoLeghe([FAV, GOAL, VOLLEY, sec("classifiche", "calcio", ["League"], [["X"]])]);
  assert.deepEqual(e.map((x) => [x.sport, x.lega, x.n]), [
    ["calcio", "🇮🇹 Serie A (IT)", 2], ["calcio", "🇹🇷 Süper Lig (TR)", 1], ["volley", "Efeler Ligi (TR)", 1]]);
  assert.equal(e[1].paese, "Turchia");
});

test("un campionato scelto senza partite resta nell'elenco, a zero", () => {
  const e = elencoLeghe([GOAL], ["🏴 Premier League (ENG)"]);
  assert.deepEqual(e.at(-1), { sport: "", lega: "🏴 Premier League (ENG)", paese: "Inghilterra", n: 0 });
});

test("filtro: righe e scelte solo dei campionati scelti; senza scelta resta tutto", () => {
  const scelti = new Set(["🇹🇷 Süper Lig (TR)"]);
  assert.deepEqual(filtraSezione(FAV, scelti).righe.map((r) => r[2]), ["Galatasaray"]);
  assert.equal(filtraSezione(FAV, new Set()), FAV);
  const bollette = sec("bollette", "misto", ["Data", "Lega"], [["x", "2 selezioni"]], { gambe: [[]] });
  assert.equal(filtraSezione(bollette, scelti), bollette);
  assert.deepEqual(filtraPerLega([{ lega: "🇮🇹 Serie A (IT)" }, { lega: "🇹🇷 Süper Lig (TR)" }], scelti), [{ lega: "🇹🇷 Süper Lig (TR)" }]);
});

test("paese e nome senza bandiera", () => {
  assert.equal(paeseDi("Serie A (IT)"), "Italia");
  assert.equal(paeseDi("NBA"), "");
  assert.equal(nomeNudo("🇹🇷 Süper Lig (TR)"), "Süper Lig");
});
