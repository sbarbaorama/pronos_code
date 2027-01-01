import test from "node:test";
import assert from "node:assert/strict";
import { conMercati, CARTELLINI, altraQuota } from "../js/mercati.js";
import { buildPool } from "../js/builder.js";
import { sezioneVoce, esitiFasce, altraDellaLinea } from "../js/linee.js";
import { passa, consigli, normalizza } from "../js/strategia.js";
import { formatCell } from "../js/model.js";
import { esitoDi } from "../js/tipi.js";
import { archivio, inFila } from "../js/archivio.js";

const vm = { id: CARTELLINI, titolo: "Calcio: cartellini", sport: "calcio",
  colonne: ["date", "league", "home", "away", "fixture_id", "Arbitro", "Media arbitro", "Cartellini attesi", "Over", "Prob. over %", "Under", "Prob. under %", "Prob. O3.5 %", "Prob. O4.5 %", "Prob. O5.5 %", "Quota O2.5", "Quota U4.5"],
  righe: [["2026-12-30 18:00", "Championship", "Wrexham", "Blackburn", 7, "R Ricardo", 4.7, 4.2, "Over 2.5 cartellini", 79.4, "Under 5.5 cartellini", 74.8, 61.1, 41.7, 25.2, 1.35, 1.8],
    ["2026-12-30 20:00", "Premiership", "Celtic", "Hearts", 8, "", "", 3, "", "", "Under 4.5 cartellini", 80, 35, 20, 9, "", ""]] };
const sec = conMercati([vm]).find((s) => s.id === CARTELLINI), pool = buildPool([sec]);

test("cartellini: una scelta per lato, con la quota della sua linea", () => {
  assert.deepEqual(sec.colonne.slice(0, 5), ["Date", "League", "Home", "Away", "Arbitro"]);
  assert.deepEqual(pool.map((r) => [r.partita, r.selezione, r.prob, r.quota, r.valore]), [["Wrexham - Blackburn", "Over 2.5 cartellini", 79.4, 1.35, 7.2],
    ["Wrexham - Blackburn", "Under 5.5 cartellini", 74.8, null, null], ["Celtic - Hearts", "Under 4.5 cartellini", 80, null, null]]);
  assert.equal(esitoDi(pool[0]), "Over");
});

test("cartellini: la vista di una linea ha tutte le partite, dalla piu' probabile", () => {
  const v = sezioneVoce(sec, { colonne: ["Date", "Home", "Away"], righe: [] }, "Under 4.5"), c = (n) => v.righe.map((r) => r[v.colonne.indexOf(n)]);
  assert.deepEqual([c("Home"), c("Prob %"), c("Quota"), c("Arbitro")], [["Celtic", "Wrexham"], [80, 58.3], ["", 1.8], ["", "R Ricardo"]]);
});

test("cartellini in prova: fuori dai consigli finche' non si scelgono per nome", () => {
  const s = normalizza({ valoreMin: null }), si = { ...s, tipi: { Calcio: ["Cartellini"] } };
  assert.equal(consigli(pool, s).length, 0);
  assert.equal(passa(pool[0], s, true), true);   // nella sua sezione si vedono
  assert.equal(consigli(pool, { ...s, tipi: { Basket: [] } }).length, 0);
  assert.equal(consigli(pool, si).length, 1);
});

test("cartellini: esiti nelle fasce e nell'archivio", () => {
  const e = esitiFasce([{ righe: [["mercati", "singola", "Calcio", "2026-12-29T19:00", "2026-12-29", "A - B", "L", [["cart_o35", "Cartellini", "Over 3.5 cartellini", 61, 1.6, 1, "5 cartellini"], ["cart_u35", "Cartellini", "Under 3.5 cartellini", 39, 2.2, 0, "5 cartellini"]]]] }]);
  assert.deepEqual([e["Over 3.5 cartellini"], e["Under 3.5 cartellini"]], [[[0, 0], [1, 1], [0, 0]], [[0, 0], [0, 0], [1, 0]]]);
  const it = (scelte, risultato) => ({ tipo: "singola", sport: "Calcio", quando: "2026-12-29T19:00", giorno: "2026-12-29", evento: "A - B", comp: "L", risultato, scelte });
  const a = archivio({ progetti: { mercati: { pronostici: [it([{ chiave: "under25", mercato: "Over/Under", selezione: "Under 2.5", prob: 60, esito: "won" }], "1-0"),
    it([{ chiave: "cart_o35", mercato: "Cartellini", selezione: "Over 3.5 cartellini", prob: 61, esito: "won" }], "5 cartellini")] } } }, "2026-12-30");
  assert.equal(a.partite[0].risultato, "1-0");
  assert.equal(inFila(a).find((r) => r.mercato === "Cartellini").risultato, "5 cartellini");
});

test("cartellini: dove manca Bet365 c'e' la quota di un altro bookmaker, fuori dal valore", () => {
  const i = vm.colonne.length, con = { ...vm, colonne: [...vm.colonne, "Altre quote"], righe: vm.righe.map((r, k) => [...r, k ? "" : "O3.5=1.52 Betano;U5.5=1.3 Pinnacle"]) };
  assert.deepEqual([altraQuota(con.righe[0][i], "Over", "3.5"), altraQuota(con.righe[0][i], "Under", "3.5"), altraQuota("", "Over", "3.5")], [{ quota: 1.52, libro: "Betano" }, null, null]);
  const s = conMercati([con]).find((x) => x.id === CARTELLINI), p = buildPool([s]);
  assert.deepEqual(p.slice(0, 2).map((r) => [r.selezione, r.quota, r.altra ?? null, r.valore]), [["Over 2.5 cartellini", 1.35, null, 7.2], ["Under 5.5 cartellini", null, { quota: 1.3, libro: "Pinnacle" }, null]]);
  const v = sezioneVoce(s, { colonne: ["Date", "Home", "Away"], righe: [] }, "Over 3.5"), riga = v.righe.find((r) => r.includes("Wrexham"));
  assert.deepEqual([altraDellaLinea(v, riga), altraDellaLinea(s, s.righe[0])], [{ quota: 1.52, libro: "Betano" }, null]);
  assert.equal(formatCell("Altre quote", "O3.5=1.52 Betano;U5.5=1.3 Pinnacle").text, "Over 3.5: 1,52 Betano · Under 5.5: 1,30 Pinnacle");
});
