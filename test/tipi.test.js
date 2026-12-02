import test from "node:test";
import assert from "node:assert/strict";
import { ok, conTipi, mercatiPerSport, cambia, descrivi } from "../js/tipi.js";

const R = (sport, mercato) => ({ sport, mercato });
const POOL = [R("Calcio", "1X2"), R("Calcio", "Over/Under"), R("Calcio", "1X2"), R("Pallavolo", "Testa a testa"), R("Pallavolo", "Handicap set"), R("Basket", "Totale punti")];

test("conTipi: sport assente = tutto, elenco = solo quei mercati, vuoto = escluso; maiuscole ignorate", () => {
  const tipi = { Calcio: ["1x2"], Pallavolo: ["Testa a testa"] };
  assert.deepEqual(conTipi(POOL, tipi).map((r) => `${r.sport}:${r.mercato}`), ["Calcio:1X2", "Calcio:1X2", "Pallavolo:Testa a testa", "Basket:Totale punti"]);
  assert.deepEqual(conTipi(POOL, { ...tipi, Basket: [] }).filter((r) => r.sport === "Basket"), []);
  assert.equal(conTipi(POOL, {}), POOL);
  assert.equal(conTipi(POOL, undefined), POOL);
  assert.ok(ok({ Calcio: ["Goal/No Goal"] }, R("Calcio", "Goal/No goal")));
});

test("mercatiPerSport conta i mercati di ogni sport, dal piu' frequente", () => {
  const m = mercatiPerSport(POOL);
  assert.deepEqual(m.Calcio, [["1X2", 2], ["Over/Under", 1]]);
  assert.deepEqual(Object.keys(m).sort(), ["Basket", "Calcio", "Pallavolo"]);
});

test("cambia: accende e spegne i mercati, tutti e nessuno; spento l'ultimo si torna a tutti", () => {
  let t = cambia({}, "Calcio", "1X2");
  assert.deepEqual(t, { Calcio: ["1X2"] });
  t = cambia(t, "Calcio", "Over/Under");
  assert.deepEqual(t, { Calcio: ["1X2", "Over/Under"] });
  assert.deepEqual(cambia(t, "Calcio", "1x2"), { Calcio: ["Over/Under"] });
  assert.deepEqual(cambia({ Calcio: ["1X2"] }, "Calcio", "1X2"), {});
  assert.deepEqual(cambia(t, "Basket", "nessuno"), { ...t, Basket: [] });
  assert.deepEqual(cambia({ Basket: [] }, "Basket", "Totale punti"), { Basket: ["Totale punti"] });
  assert.deepEqual(cambia(t, "Calcio", "tutti"), {});
  assert.deepEqual(t, { Calcio: ["1X2", "Over/Under"] }); // l'originale non cambia
});

test("descrivi riassume la scelta", () => {
  assert.equal(descrivi({ Calcio: ["1X2"], Pallavolo: ["Testa a testa"], Basket: [] }), "Calcio: 1X2 · Pallavolo: Testa a testa · Basket escluso");
  assert.equal(descrivi({}), "");
});
