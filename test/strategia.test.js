import test from "node:test";
import assert from "node:assert/strict";
import { BASE, PREDEFINITE, SENZA_MAX, normalizza, passa, applica, consigli, descrivi, bollini, iniziali } from "../js/strategia.js";

const R = (x = {}) => ({ ref: "a", partita: "A - B", sport: "Calcio", mercato: "1X2", selezione: "A", prob: 75, quota: 1.5, valore: 12.5, consenso: 1, contrasti: [], ...x });
const S = (x = {}) => normalizza({ ...BASE, ...x });

test("passa: probabilita', quota (anche senza massimo), valore, accordo, contrasti, tipi e quota mancante", () => {
  assert.ok(passa(R(), S()));
  assert.ok(!passa(R({ prob: 60 }), S()));
  assert.ok(!passa(R({ prob: null }), S()));
  assert.ok(passa(R({ prob: null }), S({ probMin: 0, valoreMin: null })));
  assert.ok(!passa(R({ prob: 95 }), S({ probMax: 90 })));
  assert.ok(!passa(R({ quota: 1.6 }), S({ quotaMax: 1.5 })));
  assert.ok(passa(R({ quota: 8, valore: 500 }), S({ quotaMax: SENZA_MAX })));
  assert.ok(!passa(R({ quota: 1.02 }), S()));
  assert.ok(!passa(R({ valore: -1 }), S()));
  assert.ok(passa(R({ valore: -1 }), S({ valoreMin: null })));
  assert.ok(!passa(R({ valore: null }), S()));
  assert.ok(!passa(R(), S({ consensoMin: 2 })));
  assert.ok(passa(R({ consenso: 3 }), S({ consensoMin: 3 })));
  assert.ok(!passa(R({ contrasti: ["x"] }), S()));
  assert.ok(passa(R({ contrasti: ["x"] }), S({ evitaContrasti: false })));
  assert.ok(!passa(R(), S({ tipi: { Calcio: ["Over/Under"] } })));
  assert.ok(!passa(R({ quota: null, valore: null }), S({ valoreMin: null })));
  assert.ok(passa(R({ quota: null, valore: null }), S({ valoreMin: null, soloConQuota: false })));
});

test("consigli: una per partita, la migliore secondo l'ordine scelto, dalla migliore", () => {
  const pool = [R({ ref: "a", selezione: "x", prob: 70, quota: 1.8, valore: 26 }), R({ ref: "a", selezione: "y", prob: 90, quota: 1.15, valore: 3.5 }),
    R({ ref: "b", prob: 80, quota: 1.4, valore: 12 }), R({ ref: "c", prob: 60, quota: 3, valore: 80 })];
  const sel = (o) => consigli(pool, S({ probMin: 65, valoreMin: null, ordine: o })).map((r) => `${r.ref}${r.selezione}`);
  assert.deepEqual(sel("resa"), ["ax", "bA"]);
  assert.deepEqual(sel("prob"), ["ay", "bA"]);
  assert.deepEqual(sel("valore"), ["ax", "bA"]);
  assert.equal(applica(pool, S({ probMin: 0, valoreMin: null })).length, 4);
});

test("normalizza rimette in ordine valori mancanti o sbagliati", () => {
  const s = normalizza({ probMin: "150", probMax: 20, quotaMin: 0.5, quotaMax: 99, valoreMin: "", consensoMin: 0, ordine: "boh", nome: " " });
  assert.deepEqual([s.probMin, s.probMax, s.quotaMin, s.quotaMax, s.valoreMin, s.consensoMin, s.ordine, s.nome], [100, 100, 1, SENZA_MAX, null, 1, "resa", "La mia strategia"]);
});

test("descrivi e bollini parlano chiaro", () => {
  assert.deepEqual(descrivi(S({ probMin: 70, quotaMin: 1.2, quotaMax: 1.4, valoreMin: null, tipi: { Calcio: ["1X2"] } })),
    ["Prob. ≥ 70%", "Quota 1,20–1,40", "senza contrasti", "Calcio: 1X2"]);
  assert.deepEqual(descrivi(S()), ["Prob. ≥ 65%", "Quota ≥ 1,05", "Valore ≥ 0%", "senza contrasti"]);
  assert.deepEqual(bollini(R({ prob: 85, valore: 6.4, consenso: 3 })).map((b) => b[1]), ["Molto probabile", "Valore +6%", "3 sezioni d'accordo"]);
  assert.deepEqual(bollini(R()), [["valore", "Valore +13%"]]);
});

test("iniziali: la strategia dell'utente nasce dai criteri di prima, piu' le predefinite", () => {
  const s = iniziali({ auto: { probMin: "70", valoreMin: "", evitaContrasti: false }, tipi: { Basket: [] } });
  assert.equal(s.attiva, "La mia strategia");
  assert.deepEqual([s.elenco[0].probMin, s.elenco[0].valoreMin, s.elenco[0].evitaContrasti, s.elenco[0].tipi], [70, 0, false, { Basket: [] }]);
  assert.deepEqual(s.elenco.slice(1).map((x) => x.nome), PREDEFINITE.map((x) => x.nome));
  assert.equal(iniziali().elenco[0].probMin, 65);
});
