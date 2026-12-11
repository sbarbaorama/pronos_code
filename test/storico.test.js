import test from "node:test";
import assert from "node:assert/strict";

test("perMercato: centrati e previsti dei mercati calcolati dall'app; fuori dalle fasce dei modelli della VM", async () => {
  const { perMercato, fasce } = await import("../js/storico.js");
  const it = (esito) => ({ progetto: "mercati", tipo: "singola", scelte: [{ mercato: "Corner", prob: 85, esito }] });
  const pron = { progetti: { mercati: { pronostici: [it("won"), it("lost")], rendimento: { 30: { mercati: {
    Corner: { etichetta: "Corner", chiusi: 10, centrati: 8, previsti: 84.1 }, "Doppia chance": { etichetta: "Doppia chance", chiusi: 20, centrati: 15, previsti: 80 } } } } } } };
  assert.deepEqual(perMercato(pron, "30").map((x) => [x.mercato, x.pct, x.previsti]), [["Doppia chance", 75, 80], ["Corner", 80, 84.1]]);
  assert.deepEqual(perMercato(pron, "7"), []);
  assert.deepEqual(fasce(pron), []);
});
