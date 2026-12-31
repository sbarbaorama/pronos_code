import test from "node:test";
import assert from "node:assert/strict";
import { magliaDi } from "../js/maglie.js";

const dati = { calcio: { "inter": 3, "arsenal|premier league": 5, arsenal: ["#fff", "#000"] }, volley: { trento: ["#00f", "#fff"] } };

test("maglie: la squadra si trova senza guardare maiuscole e accenti", () => {
  assert.equal(magliaDi("calcio", "INTER", "", dati), 3);
  assert.equal(magliaDi("calcio", "Ìnter", "Serie A", dati), 3);
});
test("maglie: con lo stesso nome vale quella del campionato", () => {
  assert.equal(magliaDi("calcio", "Arsenal", "Premier League", dati), 5);
  assert.deepEqual(magliaDi("calcio", "Arsenal", "Primera", dati), ["#fff", "#000"]);
});
test("maglie: la squadra femminile usa quella del club, chi non c'è resta senza", () => {
  assert.deepEqual(magliaDi("volley", "Trento Women", "", dati), ["#00f", "#fff"]);
  assert.equal(magliaDi("calcio", "Sconosciuta", "", dati), null);
  assert.equal(magliaDi("tennis", "Inter", "", dati), null);
});
