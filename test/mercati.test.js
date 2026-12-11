import test from "node:test";
import assert from "node:assert/strict";
import { griglia, phi, phiInv, pSet, setDaP, sezioniCalcio, sezioniVolley, sezioniBasket } from "../js/mercati.js";
import { buildPool } from "../js/builder.js";

const sec = (id, colonne, righe) => ({ id, sport: id.split("_")[0], colonne, righe });
const vicino = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} invece di ${b}`);

test("griglia: somma 1, Dixon-Coles alza 0-0 e 1-1 rispetto a due Poisson", () => {
  const g = griglia(1.4, 1.1), p0 = griglia(1.4, 1.1, { rho: 0 });
  vicino(g.flat().reduce((a, b) => a + b, 0), 1, 1e-9);
  assert.ok(g[0][0] > p0[0][0] && g[1][1] > p0[1][1] && g[1][0] < p0[1][0]);
  assert.equal(griglia(0, 1), null);
});

test("normale: phi e inversa", () => {
  vicino(phi(0), 0.5, 1e-7); vicino(phi(1.96), 0.975, 1e-4); vicino(phiInv(0.975), 1.96, 1e-3);
});

test("pallavolo: dal match al set e ritorno", () => {
  const p = pSet(0.8), s = setDaP(p);
  vicino(s["3-0"] + s["3-1"] + s["3-2"], 0.8, 1e-6);
  vicino(Object.values(s).reduce((a, b) => a + b, 0), 1, 1e-9);
  vicino(pSet(0.5), 0.5, 1e-6);
});

const DATI = sec("calcio_dati", ["Date", "League", "Home", "Away", "O1.5", "O2.5", "O3.5", "xG H", "xG A"], [
  ["2026-12-12 15:00", "Serie A", "Inter", "Lecce", "85", "62", "38", "2.2", "0.6"],
  ["2026-12-12 18:00", "Serie A", "Torino", "Genoa", "70", "40", "20", "1.0", "0.9"]]);
const FAV = sec("calcio_favorita", ["Date", "Home", "Away", "Ens 1%", "Ens X%", "Ens 2%"], [["2026-12-12 15:00", "Inter", "Lecce", "72", "18", "10"]]);

test("calcio: doppia chance dal modello 1X2 della VM, under dalla VM, multigol / primo tempo / esatto dagli xG", () => {
  const s = Object.fromEntries(sezioniCalcio([DATI, FAV]).map((x) => [x.id, x]));
  const riga = (id, i) => Object.fromEntries(s[id].colonne.map((c, k) => [c, s[id].righe[i][k]]));
  assert.deepEqual([riga("calcio_doppia", 0).Scelta, riga("calcio_doppia", 0)["Prob %"]], ["1X", 90]);
  assert.deepEqual([riga("calcio_under", 0).Scelta, riga("calcio_under", 0)["Prob %"]], ["Under 3.5", 62]); // nessuna al 65%: la piu' probabile
  assert.deepEqual([riga("calcio_under", 1).Scelta, riga("calcio_under", 1)["Prob %"]], ["Under 3.5", 80]); // la linea piu' bassa al 65%
  assert.match(riga("calcio_multigol", 0).Scelta, /^Multigol \d-\d$/);
  assert.equal(riga("calcio_esatto", 0).Scelta, "2-0");
  assert.ok(riga("calcio_primo_tempo", 1)["Prob. X 1T %"] > 40);
});

test("pallavolo: handicap e totale set per partita, in scelte del pool", () => {
  const tv = sec("volley_tutte", ["date", "league", "home", "away", "p_home", "p_away"], [["2026-12-12 18:00", "SuperLega (IT)", "Perugia", "Modena", "0.8", "0.2"]]);
  const [s] = sezioniVolley([tv]);
  const pool = buildPool([s]);
  assert.deepEqual(pool.map((r) => [r.mercato, r.selezione]).sort(), [["Handicap set", "Perugia -1.5 set"], ["Totale set", "Over 3.5 set"]].sort());
  assert.ok(pool.every((r) => r.sport === "Pallavolo" && r.equa > 1 && r.quota === null));
});

test("basket: handicap al 65% e punti della favorita al 75%, con le deviazioni dai numeri della VM", () => {
  const bf = sec("basket_favorite", ["date", "league", "home_team", "away_team", "favorite_prob", "margin", "total"], [["2026-12-12 02:00", "NBA", "Boston Celtics", "San Antonio Spurs", "0.768", "9.979", "236.5"]]);
  const [s] = sezioniBasket([bf]);
  const r = Object.fromEntries(s.colonne.map((c, k) => [c, s.righe[0][k]]));
  assert.match(r.Handicap, /^Boston Celtics -\d+\.5$/);
  assert.ok(r["Prob. handicap %"] >= 65 && r["Prob. handicap %"] < 72);
  assert.match(r["Punti squadra"], /^Boston Celtics over \d+\.5 punti$/);
  assert.ok(r["Prob. punti %"] >= 75 && r["Prob. punti %"] < 80);
});

test("corner: restano le partite dell'app, con i suoi nomi; abbreviazioni e traduzioni solo se l'altra squadra coincide", async () => {
  const { sezioneCorner } = await import("../js/mercati.js");
  const dati = sec("calcio_dati", ["Date", "League", "Home", "Away"], [
    ["2026-12-12 18:30", "Premier League", "Manchester City", "Chelsea"],
    ["2026-12-12 20:45", "Ligue 1", "Angers", "Strasbourg"],
    ["2026-12-12 16:00", "Super Lig", "Erzurumspor FK", "Kasımpaşa"],
    ["2026-12-12 15:00", "Serie A", "Cagliari", "Venezia"]]);
  const col = ["date", "league", "home", "away", "Linea book", "Corner attesi", "Over", "Prob. over %", "Under", "Prob. under %", "Prob. O8.5 %", "Prob. O9.5 %", "Prob. O10.5 %"];
  const r = (d, h, a) => [d, "x", h, a, "9.5", "9.8", "Over 6.5 corner", "83", "Under 13.5 corner", "84", "70", "52", "35"];
  const tc = sec("calcio_corner", col, [r("2026-12-12 18:30", "Man City", "Chelsea"), r("2026-12-12 20:45", "Angers", "Strasburgo"),
    r("2026-12-12 16:05", "Erzurumspor FK", "Kasimpasa"), r("2026-12-12 15:00", "Cagliari Primavera", "Lecce Primavera"), r("2026-12-12 18:30", "KF Teuta", "FC Dinamo City")]);
  const t = [], s = sezioneCorner([dati, tc], t);
  assert.deepEqual(t.map((x) => x[0]), ["Manchester City - Chelsea", "Angers - Strasbourg", "Erzurumspor FK - Kasımpaşa"]);
  const pool = buildPool([s]);
  assert.equal(pool.length, 6);
  assert.ok(pool.every((x) => x.mercato === "Corner" && x.partita !== "Man City - Chelsea"));
});

test("doppia chance e under: quota del bookmaker dove c'e' (colonne Q.* di calcio_dati), con il valore", () => {
  const dati = sec("calcio_dati", [...DATI.colonne, "Q.1X", "Q.U3.5"], [[...DATI.righe[0], "1.25", ""], [...DATI.righe[1], "", "1.3"]]);
  const s = sezioniCalcio([dati, FAV]);
  const pool = buildPool(s.filter((x) => ["calcio_doppia", "calcio_under"].includes(x.id)));
  const q = (m, p) => pool.find((x) => x.mercato === m && x.partita === p);
  assert.deepEqual([q("Doppia chance", "Inter - Lecce").quota, q("Doppia chance", "Inter - Lecce").valore], [1.25, 12.5]);
  assert.equal(q("Doppia chance", "Torino - Genoa").quota, null);
  assert.equal(q("Over/Under", "Torino - Genoa").quota, 1.3);
  assert.equal(q("Over/Under", "Inter - Lecce").quota, null);
});
