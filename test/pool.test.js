import test from "node:test";
import assert from "node:assert/strict";
import { buildPool, defaultFilters, applyFilters, facets, descrizioneFiltri } from "../js/builder.js";
import { parseClassifiche } from "../js/classifiche.js";

const sec = (id, sport, colonne, righe) => ({ id, sport, colonne, righe });
const FAV = sec("calcio_favorita", "calcio", ["Date", "League", "Home", "Away", "Segno", "Favorita", "Prob %", "Finale %", "Q.Bet365", "Valore %"],
  [["2026-11-28 16:00", "National League", "Boreham Wood", "Gateshead", "1", "Boreham Wood", "85.07", "87.9", "1.09", "-4.2"]]);
const OVER = sec("calcio_over15", "calcio", ["Date", "League", "Home", "Away", "O1.5", "O2.5", "O3.5"],
  [["2026-11-28 17:30", "2. Liga", "FC BW Linz", "Sturm Graz II", "94.23", "83.42", "66.92"]]);
const GOAL = sec("calcio_goal", "calcio", ["Date", "League", "Home", "Away", "Pick", "Prob %", "Q.fair", "Q.Bet365", "Valore %"],
  [["2026-11-28 21:00", "Eredivisie", "Cambuur", "Sparta Rotterdam", "Goal", "80.9", "1.24", "1.4", "13.3"]]);
const SEGNO = sec("calcio_segno1", "calcio", ["Date", "League", "Home", "Away", "Segno", "Finale %", "Q.Bet365", "Valore %"],
  [["2026-11-28 16:00", "National League", "Boreham Wood", "Gateshead", "1", "87.9", "1.09", "-4.2"]]);
const BASSE = sec("calcio_quote_basse", "calcio", ["Data", "Lega", "Casa", "Ospite", "Pick", "Squadra", "Quota", "Prob. modello %"],
  [["2026-11-28 13:00", "2. Bundesliga", "Hertha BSC", "Karlsruher SC", "1", "Hertha BSC", "1.38", "73.24"]]);
const PL = sec("calcio_prime_ultime", "calcio", ["Date", "League", "Home", "H Rk", "Away", "A Rk"],
  [["2026-11-28 13:00", "2. Bundesliga", "Hertha BSC", "1", "Karlsruher SC", "15"], ["2026-11-28 15:00", "Serie A", "Lecce", "18", "Inter", "2"], ["x", "Serie A", "A", "5", "B", "6"]]);
const BASKET = sec("basket_favorite", "basket", ["date", "league", "home_team", "away_team", "favorite", "favorite_team", "favorite_prob", "fair_home", "fair_away"],
  [["2026-11-28 03:30", "NBA", "Utah Jazz", "Denver Nuggets", "2", "Denver Nuggets", "0.8675", "7.5467", "1.1527"]]);
const ALT = sec("basket_linee_alt", "basket", ["date", "league", "home_team", "away_team", "alt_over_line", "alt_over_p", "alt_under_line", "alt_under_p"],
  [["2026-11-28 03:30", "NBA", "Utah Jazz", "Denver Nuggets", "208.5", "0.7982", "243.5", "0.8038"]]);
const VOLLEY = sec("volley_giocate", "volley", ["giornata", "date", "league", "game", "market", "pick", "p", "fair_odds", "odds"],
  [["2026-11-28", "2026-11-28 14:00", "1. Ligi (TR)", "Altinordu - Bahcelievler", "Handicap set", "Bahcelievler -1.5 set", "0.9913", "1.01", ""]]);
const VBASSE = sec("volley_quote_basse", "volley", ["date", "league", "home", "away", "team", "odd"],
  [["2026-11-28 13:00", "Elitserien", "Goteborg", "Hylte", "Hylte", "1.01"]]);
const SCELTE = sec("scelte", "misto", ["Sport", "Data", "Lega", "Partita", "Mercato", "Selezione", "Quota", "Prob %", "Quota equa", "Valore %", "Candidata", "Stato", "In bolletta", "Ref"],
  [["Calcio", "2026-11-28 16:00", "National League", "Boreham Wood - Gateshead", "1X2", "Boreham Wood", "1.10", "88.0", "1.14", "-3.0", "Sì", "Ammessa", "", "bw:1"]]);
const CAND = sec("calcio_candidate", "calcio", ["Data", "Lega", "Partita", "Mercato", "Selezione"], [["2026-11-28 16:00", "X", "A - B", "1X2", "A"]]);
const TUTTE = [SCELTE, FAV, OVER, GOAL, SEGNO, BASSE, PL, BASKET, ALT, VOLLEY, VBASSE, CAND];
const pick = (pool, partita, sel) => pool.find((r) => r.partita === partita && r.selezione === sel);

test("la favorita multi-modello diventa una scelta 1X2 con quota, probabilita' finale e valore", () => {
  const r = pick(buildPool([FAV]), "Boreham Wood - Gateshead", "Boreham Wood");
  assert.deepEqual([r.sport, r.giorno, r.ora, r.lega, r.mercato, r.quota, r.prob, r.valore, r.fonti],
    ["Calcio", "2026-11-28", "16:00", "National League", "1X2", 1.09, 87.9, -4.2, ["Favorita multi-modello"]]);
});

test("over 1.5/2.5/3.5, goal, quote basse e prime contro ultime", () => {
  const o = buildPool([OVER]);
  assert.deepEqual(o.map((r) => [r.selezione, r.prob, r.quota]), [["Over 1.5", 94.23, null], ["Over 2.5", 83.42, null], ["Over 3.5", 66.92, null]]);
  assert.equal(o[0].mercato, "Over/Under");
  const g = buildPool([GOAL])[0];
  assert.deepEqual([g.mercato, g.selezione, g.prob, g.equa, g.quota, g.valore], ["Goal/No Goal", "Goal", 80.9, 1.24, 1.4, 13.3]);
  const b = buildPool([BASSE])[0];
  assert.deepEqual([b.mercato, b.selezione, b.quota, b.prob], ["1X2", "Hertha BSC", 1.38, 73.24]);
  const pl = buildPool([PL]);
  assert.deepEqual(pl.map((r) => [r.partita, r.selezione, r.posC, r.posO]), [["Hertha BSC - Karlsruher SC", "Hertha BSC", 1, 15], ["Lecce - Inter", "Inter", 18, 2]]);
});

test("basket e pallavolo: probabilita' in percentuale, quota equa della favorita", () => {
  const b = buildPool([BASKET])[0];
  assert.deepEqual([b.sport, b.mercato, b.selezione, b.prob, b.equa, b.quota], ["Basket", "Testa a testa", "Denver Nuggets", 86.75, 1.153, null]);
  assert.deepEqual(buildPool([ALT]).map((r) => [r.mercato, r.selezione, r.prob]), [["Totale punti", "Over 208.5", 79.82], ["Totale punti", "Under 243.5", 80.38]]);
  const v = buildPool([VOLLEY])[0];
  assert.deepEqual([v.sport, v.partita, v.mercato, v.selezione, v.prob, v.equa, v.quota], ["Pallavolo", "Altinordu - Bahcelievler", "Handicap set", "Bahcelievler -1.5 set", 99.13, 1.01, null]);
  const q = buildPool([VBASSE])[0];
  assert.deepEqual([q.partita, q.selezione, q.quota, q.prob], ["Goteborg - Hylte", "Hylte", 1.01, null]);
});

test("la stessa scelta in piu' sezioni resta una sola, con tutte le origini e i valori delle candidate", () => {
  const pool = buildPool(TUTTE);
  const bw = pool.filter((r) => r.partita === "Boreham Wood - Gateshead" && r.selezione === "Boreham Wood");
  assert.equal(bw.length, 1);
  assert.deepEqual([bw[0].quota, bw[0].prob, bw[0].candidata], [1.1, 88, true]);
  assert.deepEqual(bw[0].fonti, ["Candidate 10:30", "Favorita multi-modello", "Segno 1", ]);
});

test("le sezioni Candidate per sport non si contano due volte; le sezioni sconosciute sono ignorate", () => {
  assert.equal(buildPool([CAND, sec("boh", "calcio", ["a"], [["1"]])]).length, 0);
});

test("le posizioni in classifica arrivano dalla mappa delle classifiche", () => {
  const { mappa } = parseClassifiche({ colonne: ["Paese", "Lega", "Pos", "Squadra"], righe: [["England", "National League", "2", "Boreham Wood"], ["England", "National League", "20", "Gateshead"]] });
  const r = pick(buildPool([FAV], mappa), "Boreham Wood - Gateshead", "Boreham Wood");
  assert.deepEqual([r.posC, r.posO], [2, 20]);
});

test("filtro per origine e conteggi delle origini", () => {
  const pool = buildPool(TUTTE);
  const f = defaultFilters();
  assert.ok(applyFilters(pool, { ...f, fonti: ["Goal / No Goal"] }, []).every((r) => r.fonti.includes("Goal / No Goal")));
  assert.equal(applyFilters(pool, { ...f, fonti: ["Goal / No Goal"] }, []).length, 1);
  assert.deepEqual(facets(pool).fonti.find(([n]) => n === "Candidate 10:30"), ["Candidate 10:30", 1]);
});

test("descrizioneFiltri elenca solo i filtri attivi, con testo chiaro e come toglierli", () => {
  const f = { ...defaultFilters(), quotaMin: "1.2", quotaMax: "1.4", probMin: "70", casaMax: "4", ospMin: "11", sports: ["Calcio"], escludiInMultipla: true };
  const d = descrizioneFiltri(f);
  assert.deepEqual(d.map((x) => x.testo), ["Sport: Calcio", "Quota 1,20 – 1,40", "Probabilità da 70%", "Casa: fino alla 4ª", "Ospite: dalla 11ª"]);
  assert.deepEqual(d[1].togli, { quotaMin: "", quotaMax: "", senzaQuota: false });
  assert.deepEqual(descrizioneFiltri(defaultFilters()), []);
  assert.equal(descrizioneFiltri({ ...defaultFilters(), escludiInMultipla: false })[0].testo, "Mostra tutte le scelte delle partite già in multipla");
});

test("ogni scelta ha l'origine principale per l'ordinamento", () => {
  assert.equal(buildPool([SCELTE, FAV])[0].fonte, "Candidate 10:30");
});
