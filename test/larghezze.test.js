import test from "node:test";
import assert from "node:assert/strict";
import { imposta, regole, limita, MIN, MAX } from "../js/larghezze.js";

test("imposta cambia una colonna senza toccare l'originale; null la riporta automatica", () => {
  const a = { calcio_favorita: { Home: 200 } };
  const b = imposta(a, "calcio_favorita", "Away", 260.4);
  assert.deepEqual(b, { calcio_favorita: { Home: 200, Away: 260 } });
  assert.deepEqual(a, { calcio_favorita: { Home: 200 } });
  assert.deepEqual(imposta(b, "calcio_favorita", "Away", null), a);
  assert.deepEqual(imposta(a, "calcio_favorita", "Home", null), {});
});

test("le larghezze restano tra il minimo e il massimo", () => {
  assert.deepEqual([limita(3), limita(5000), limita(123.6)], [MIN, MAX, 124]);
});

test("regole: solo le colonne con larghezza, nella posizione giusta, nome della tabella al sicuro", () => {
  const css = regole('a"b', [["Home", 3], ["Away", 4]], { Away: 250 });
  assert.equal(css, 'table[data-tab="a\\"b"]>*>tr>:nth-child(4){width:250px;min-width:250px;max-width:250px}');
  assert.equal(regole("x", [["Home", 2]], {}), "");
});
