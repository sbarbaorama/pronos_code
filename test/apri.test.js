import test from "node:test";
import assert from "node:assert/strict";
import { aperte, modo } from "../js/apri.js";

test("la finestra di BankBet gia' aperta si riusa", () => {
  const mano = { id: "a", davanti: false }, nostra = { id: "b", davanti: true };
  assert.equal(modo("app", []).come, "app");
  assert.equal(modo("scheda", [mano, nostra]).come, "nome");
  assert.deepEqual(modo("scheda", [mano]), { come: "consegna", id: "a" });
  assert.equal(modo("scheda", []).come, "nome");
  assert.equal(modo(null, []).come, "app");
});

test("chiede chi e' aperto e non aspetta oltre", async () => {
  const c = { postMessage({ da }) { setTimeout(() => { c.onmessage({ data: { tipo: "io", a: "altro", id: "x" } }); c.onmessage({ data: { tipo: "io", a: da, id: "y" } }); }, 1); } };
  assert.deepEqual((await aperte(c)).map((f) => f.id), ["y"]);
  assert.deepEqual(await aperte({ postMessage() {} }, 20), []);
});
