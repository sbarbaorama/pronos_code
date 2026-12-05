import test from "node:test";
import assert from "node:assert/strict";
import { elenchi, esportaOggi, TITOLI } from "../js/oggi.js";
import { annota, partite } from "../js/consenso.js";
import { csvExcel } from "../js/builder.js";

const S = (ref, mercato, selezione, x = {}) => ({ ref, partita: ref, sport: "Calcio", lega: "Serie A", quando: "2026-12-05 18:00", giorno: "2026-12-05",
  mercato, selezione, fonti: ["Segno 1"], prob: 75, quota: 1.5, valore: 12.5, ...x });
const pool = annota([
  S("Inter - Lecce", "1X2", "Inter", { fonti: ["Segno 1", "Favorita multi-modello", "Candidate 10:30"] }),
  S("Roma - Como", "1X2", "Roma", { prob: 80, quota: 1.2, valore: -4 }),
  S("Roma - Como", "Doppia chance", "X2", { prob: 60, quota: 1.3, valore: -22 }),
  S("Pisa - Bari", "Over/Under", "Over 1.5", { prob: 90, quota: 1.15, valore: 3.5, quando: "2026-12-05 15:00" }),
]);
const e = elenchi({ pool, partite: partite(pool), pref: { squadre: ["Pisa"], leghe: [] }, tipi: {}, criteri: { probMin: 65, valoreMin: null, evitaContrasti: true } });

test("elenchi: gli stessi criteri della pagina, interi", () => {
  assert.deepEqual(e.consigliate.map((r) => r.partita), ["Inter - Lecce", "Pisa - Bari"]);
  assert.deepEqual(e.prossime.map((p) => p.partita), ["Pisa - Bari", "Inter - Lecce", "Roma - Como"]);
  assert.deepEqual(e.preferiti.map((p) => p.partita), ["Pisa - Bari"]);
  assert.deepEqual(e.valore.map((r) => r.partita), ["Inter - Lecce", "Pisa - Bari"]);
  assert.deepEqual(e.sicure.map((r) => r.partita), ["Pisa - Bari", "Inter - Lecce"]);
  assert.deepEqual(e.accordo.map((r) => r.partita), ["Inter - Lecce"]);
  assert.deepEqual(e.contro.map((p) => p.partita), ["Roma - Como"]);
});

test("esportaOggi: una riga per scelta con elenco e posizione; per i contrasti tutte le scelte in contrasto", () => {
  const { colonne, righe } = esportaOggi(e);
  assert.equal(colonne[0], "Elenco di Oggi");
  const di = (k) => righe.filter((r) => r[0] === TITOLI[k]);
  assert.equal(righe.length, 2 + 3 + 1 + 2 + 2 + 1 + 2);
  assert.deepEqual(di("consigliate")[0], ["Scommesse consigliate", 1, "2026-12-05 18:00", "Calcio", "Serie A", "Inter - Lecce", "Inter", "1X2", "1,5", "75", "12,5", 3, "", "Segno 1 + Favorita multi-modello + Candidate 10:30"]);
  assert.deepEqual(di("prossime").map((r) => [r[1], r[5], r[6]]), [[1, "Pisa - Bari", "Over 1.5"], [2, "Inter - Lecce", "Inter"], [3, "Roma - Como", "Roma"]]);
  assert.deepEqual(di("contro").map((r) => [r[1], r[6], r[12]]), [[1, "Roma", "Doppia chance: X2"], [1, "X2", "1X2: Roma"]]);
  assert.match(csvExcel(colonne, righe), /^﻿Elenco di Oggi;Posizione;/);
});
