import test from "node:test";
import assert from "node:assert/strict";
import { elenchi, esportaOggi, conBollino, delGiorno, TITOLI } from "../js/oggi.js";
import { annota, partite } from "../js/consenso.js";
import { csvExcel } from "../js/builder.js";
import { normalizza } from "../js/strategia.js";

const S = (ref, mercato, selezione, x = {}) => ({ ref, partita: ref, sport: "Calcio", lega: "Serie A", quando: "2026-12-05 18:00", giorno: "2026-12-05",
  mercato, selezione, fonti: ["Segno 1"], prob: 75, quota: 1.5, valore: 12.5, ...x });
const pool = annota([
  S("Inter - Lecce", "1X2", "Inter", { fonti: ["Segno 1", "Favorita multi-modello", "Candidate 10:30"] }),
  S("Roma - Como", "1X2", "Roma", { prob: 80, quota: 1.2, valore: -4 }),
  S("Roma - Como", "Doppia chance", "X2", { prob: 60, quota: 1.3, valore: -22 }),
  S("Pisa - Bari", "Over/Under", "Over 1.5", { prob: 90, quota: 1.15, valore: 3.5, quando: "2026-12-05 15:00" }),
]);
const e = elenchi({ pool, partite: partite(pool), pref: { squadre: ["Pisa"], leghe: [] }, strategia: normalizza({ probMin: 65, valoreMin: 0 }) });

test("elenchi: consigli dalla strategia, poi partite, preferiti e contrasti", () => {
  assert.deepEqual(e.consigli.map((r) => r.partita), ["Inter - Lecce", "Pisa - Bari"]);
  assert.deepEqual(e.prossime.map((p) => p.partita), ["Pisa - Bari", "Inter - Lecce", "Roma - Como"]);
  assert.deepEqual(e.preferiti.map((p) => p.partita), ["Pisa - Bari"]);
  assert.deepEqual(e.contro.map((p) => p.partita), ["Roma - Como"]);
});

test("conBollino tiene solo i consigli con quel bollino", () => {
  assert.deepEqual(conBollino(e.consigli, "probabile").map((r) => r.partita), ["Pisa - Bari"]);
  assert.deepEqual(conBollino(e.consigli, "accordo").map((r) => r.partita), ["Inter - Lecce"]);
  assert.equal(conBollino(e.consigli, "").length, 2);
});

test("esportaOggi: una riga per scelta con elenco, posizione e motivo; contrasti tutti", () => {
  const { colonne, righe } = esportaOggi(e, "Prudente");
  assert.equal(colonne[0], "Elenco di Oggi");
  const di = (t) => righe.filter((r) => r[0] === t);
  assert.equal(righe.length, 2 + 3 + 1 + 2);
  assert.deepEqual(di("Consigli (Prudente)")[0], ["Consigli (Prudente)", 1, "2026-12-05 18:00", "Calcio", "Serie A", "Inter - Lecce", "Inter", "1X2", "1,5", "75", "12,5", 3,
    "Valore +13% · 3 sezioni d'accordo", "", "Segno 1 + Favorita multi-modello + Candidate 10:30"]);
  assert.deepEqual(di(TITOLI.prossime).map((r) => [r[1], r[5], r[6]]), [[1, "Pisa - Bari", "Over 1.5"], [2, "Inter - Lecce", "Inter"], [3, "Roma - Como", "Roma"]]);
  assert.deepEqual(di(TITOLI.contro).map((r) => [r[1], r[6], r[13]]), [[1, "Roma", "Doppia chance: X2"], [1, "X2", "1X2: Roma"]]);
  assert.match(csvExcel(colonne, righe), /^﻿Elenco di Oggi;Posizione;/);
});

test("delGiorno: solo oggi, solo domani o tutti", () => {
  const adesso = new Date(2026, 11, 5, 9, 0);
  const l = [{ giorno: "2026-12-05" }, { quando: "2026-12-06 20:45" }, { giorno: "2026-12-07" }];
  assert.equal(delGiorno(l, "", adesso).length, 3);
  assert.deepEqual(delGiorno(l, "oggi", adesso), [l[0]]);
  assert.deepEqual(delGiorno(l, "domani", adesso), [l[1]]);
  const g = elenchi({ pool, partite: partite(pool), pref: { squadre: [], leghe: [] }, strategia: normalizza({ probMin: 65, valoreMin: 0 }), giorno: "domani", adesso });
  assert.equal(g.consigli.length + g.prossime.length, 0);
});

test("Oggi: le partite in corso hanno il loro elenco e restano in Oggi dopo mezzanotte", () => {
  const p = (quando) => ({ quando, giorno: quando.slice(0, 10), partita: quando, lega: "", ref: quando, scelte: [] });
  const l = [p("2026-12-04 21:00"), p("2026-12-04 23:00"), p("2026-12-05 18:00")], adesso = new Date(2026, 11, 5, 0, 30);
  assert.deepEqual(delGiorno(l, "oggi", adesso), [l[1], l[2]]);
  assert.deepEqual(delGiorno(l, "domani", adesso), []);
  const e = elenchi({ pool: [], partite: l.slice(1), pref: { squadre: [], leghe: [] }, strategia: normalizza({}), giorno: "oggi", adesso });
  assert.deepEqual(e.inCorso, [l[1]]);
  assert.deepEqual(e.prossime, [l[2]]);
});
