import test from "node:test";
import assert from "node:assert/strict";
import { METRICHE, parseDati } from "../js/dati.js";
import { buildPool, applyFilters, defaultFilters, descrizioneFiltri } from "../js/builder.js";

const DATI = { id: "calcio_dati", sport: "calcio",
  colonne: ["Date", "League", "Home", "Away", "gph", "gpa", "Pl_H", "Pl_A", "O1.5", "O2.5", "O3.5", "GG %", "xG H", "xG A", "Gol camp."],
  righe: [["2026-11-28 17:30", "2. Liga", "FC BW Linz", "Sturm Graz II", "2.1", "1,9", "12", "12", "94", "70", "40", "60", "1.8", "1.2", "3.1"],
    ["2026-11-28 16:00", "National League", "Boreham Wood", "Gateshead", "1.0", "0.8", "12", "12", "80", "45", "20", "40", "1.1", "0.9", ""]] };
const FAV = { id: "calcio_favorita", sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Favorita", "Q.Bet365", "Prob %"],
  righe: [["2026-11-28 17:30", "2. Liga", "fc bw linz", "Sturm Graz II", "FC BW Linz", "1.5", "70"],
    ["2026-11-28 16:00", "National League", "Boreham Wood", "Gateshead", "Boreham Wood", "1.4", "72"],
    ["2026-11-28 15:00", "Altra", "Senza", "Dati", "Senza", "1.4", "72"]] };

test("parseDati legge le metriche (virgola o punto) per giorno e partita", () => {
  const m = parseDati(DATI);
  const r = m.get("2026-11-28|fc bw linz - sturm graz ii");
  assert.deepEqual([r.gph, r.gpa, r.gm, r.o25], [2.1, 1.9, 3.1, 70]);
  assert.equal(m.get("2026-11-28|boreham wood - gateshead").gm, null);
  assert.ok(METRICHE.some((x) => x.k === "gm"));
});

test("buildPool mette le metriche sulla riga giusta, null dove mancano", () => {
  const pool = buildPool([FAV, DATI], new Map(), {}, new Map(), parseDati(DATI));
  const q = (c) => pool.find((r) => r.partita.toLowerCase().startsWith(c));
  assert.equal(q("fc bw").m_gph, 2.1);
  assert.equal(q("fc bw").m_gm, 3.1);
  assert.equal(q("boreham").m_gm, null);
  assert.equal(q("senza").m_gph, null);
});

test("filtri su gol medi campionato, gph e gpa: senza dato la riga e' esclusa", () => {
  const pool = buildPool([FAV, DATI], new Map(), {}, new Map(), parseDati(DATI));
  const con = (p) => applyFilters(pool, { ...defaultFilters(), escludiInMultipla: false, ...p }).map((r) => r.partita.split(" - ")[0].toLowerCase());
  assert.deepEqual(con({ gmMin: "2,6" }), ["fc bw linz"]);
  assert.deepEqual(con({ gmMax: "3,5" }), ["fc bw linz"]);
  assert.deepEqual(con({ gphMin: "1,5" }), ["fc bw linz"]);
  assert.deepEqual(con({ gpaMin: "0,5" }).sort(), ["boreham wood", "fc bw linz"]);
});

test("descrizioneFiltri descrive i filtri sui gol e li sa togliere", () => {
  const d = descrizioneFiltri({ ...defaultFilters(), gmMin: "2,6", gphMin: "1,5" });
  const g = d.find((x) => /Gol medi campionato/.test(x.testo));
  assert.match(g.testo, /2,6/);
  assert.deepEqual(g.togli, { gmMin: "", gmMax: "" });
  assert.deepEqual(d.find((x) => /gph/i.test(x.testo)).togli, { gphMin: "" });
});

import { esportaScelte, csvExcel } from "../js/builder.js";

test("esportaScelte: tutte le righe con tutte le colonne, numeri con la virgola", () => {
  const pool = buildPool([FAV, DATI], new Map(), {}, new Map(), parseDati(DATI));
  const { colonne, righe } = esportaScelte(pool.slice(0, 2));
  assert.deepEqual(colonne.slice(0, 12), ["Data", "Sport", "Lega", "Partita", "Pos. casa", "Pos. ospite", "Scelta", "Mercato", "Quota", "Prob. %", "Valore %", "Origine"]);
  assert.ok(colonne.includes("gph") && colonne.includes("Gol camp.") && colonne.includes("O2.5 %"));
  assert.equal(righe.length, 2);
  const r = righe.find((x) => x[3].startsWith("fc bw"));
  assert.equal(r[8], "1,5");
  assert.equal(r[colonne.indexOf("gph")], "2,1");
});

test("csvExcel: punto e virgola, BOM e virgolette per Excel italiano", () => {
  const t = csvExcel(["A", "B"], [["x;y", "1,5"], ['di "lui"', ""]]);
  assert.equal(t, '﻿A;B\r\n"x;y";1,5\r\n"di ""lui""";\r\n');
});
