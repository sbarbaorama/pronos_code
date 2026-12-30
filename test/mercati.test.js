import test from "node:test";
import assert from "node:assert/strict";
import { conMercati, griglia, risultatiEsatti, phi, phiInv, pSet, setDaP, sezioniCalcio, sezioniVolley, sezioniBasket, conOverUnder, conSegni, sceltaOu, OVER_UNDER, MULTI, MULTI_ESITI, gruppiMulti, soloMulti, leggiGruppo } from "../js/mercati.js";
import { buildPool, sceltaDaRiga } from "../js/builder.js";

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

const VM = { p: 0.77964, r: {"3-0": 0.3553, "3-1": 0.2629, "3-2": 0.1614, "2-3": 0.0937, "1-3": 0.0725, "0-3": 0.0541} };
test("pallavolo: dal match al set e ritorno", () => {
  const p = pSet(0.8), s = setDaP(p);
  vicino(s["3-0"] + s["3-1"] + s["3-2"], 0.8, 1e-6);
  vicino(Object.values(s).reduce((a, b) => a + b, 0), 1, 1e-9);
  vicino(pSet(0.5), 0.5, 1e-6);
  // gli stessi numeri della VM (volleybet/model.py): forza dello scambio 0,53
  const v = setDaP(pSet(VM.p));
  for (const k of Object.keys(VM.r)) vicino(v[k], VM.r[k], 0.002);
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

test("risultato esatto: segue il segno previsto, 1-1 solo se la partita è equilibrata", () => {
  const g = griglia(1.6, 1.1), primo = (...p) => risultatiEsatti(g, p)[0][0];
  assert.equal(Math.max(...g.flat()), g[1][1]); // il più probabile in assoluto resta 1-1
  assert.deepEqual(risultatiEsatti(g, [0.5, 0.26, 0.24]).slice(0, 2).map((x) => x[0]), ["2-1", "1-1"]);
  assert.equal(new Set(risultatiEsatti(g, [0.5, 0.26, 0.24]).map((x) => x[0])).size, 3);
  const [c, o] = primo(0.24, 0.26, 0.5).split("-").map(Number);
  assert.ok(c < o);
  assert.equal(primo(0.38, 0.27, 0.35), "1-1");
  assert.equal(primo(0.36, 0.38, 0.26), "1-1");
  assert.equal(primo(0.4, 0.27, 0.33), "2-1");
});

test("multi esiti: gruppi di Sisal, ogni punteggio in un gruppo solo e probabilità con somma 1", () => {
  assert.deepEqual(MULTI_ESITI.map((m) => m.length), [9, 12, 12, 7, 7]);
  const tutti = [...Array(25).keys()].map((k) => `${Math.floor(k / 5)}-${k % 5}`).concat("Altro").sort(), g = griglia(2.2, 0.6);
  MULTI_ESITI.forEach((m, k) => {
    assert.deepEqual(m.flat().sort(), tutti);
    vicino(gruppiMulti(g, k + 1).reduce((a, x) => a + x[1], 0), 1, 1e-9);
  });
  const uno = Object.fromEntries(gruppiMulti(g, 1));
  vicino(uno["1-0 / 2-0 / 2-1"], g[1][0] + g[2][0] + g[2][1], 1e-12);
  let altro = g[4][0] + g[0][4];
  g.forEach((r, i) => r.forEach((p, j) => { if (Math.max(i, j) > 4) altro += p; }));
  vicino(uno["4-0 / 0-4 / Altro"], altro, 1e-12);
});

test("multi esiti: cinque righe per partita con il gruppo più probabile, tutti i gruppi e le scelte nel pool", () => {
  const s = sezioniCalcio([DATI, FAV]).find((x) => x.id === MULTI), c = (r, k) => r[s.colonne.indexOf(k)];
  const inter = s.righe.filter((r) => c(r, "Home") === "Inter");
  // stessi valori nel test di betting_max (tests/test_mercati.py)
  assert.deepEqual(inter.map((r) => [String(c(r, "Multi esiti")), c(r, "Scelta"), c(r, "Prob %")]), [
    ["1", "1-0 / 2-0 / 2-1", 35.9], ["2", "2-0 / 3-0", 25.5], ["3", "1-0 / 2-0", 27.1], ["4", "2-0 / 2-1 / 3-0 / 3-1", 40.8], ["5", "2-0 / 3-0 / 4-0", 31.4]]);
  assert.ok(s.righe.every((r) => r.length === s.colonne.length));
  assert.match(c(inter[0], "Gruppo 3"), /^1-0 \/ 2-0 \/ 2-1: [\d,]+%, quota equa [\d,]+$/);
  assert.equal(leggiGruppo(c(inter[0], "Gruppo 3"))[0], "1-0 / 2-0 / 2-1");
  assert.equal(leggiGruppo(""), null);
  assert.deepEqual([c(inter[0], "Gruppo 9") !== "", c(inter[0], "Gruppo 10"), c(inter[1], "Gruppo 12") !== ""], [true, "", true]);
  const pool = buildPool([s]).filter((r) => r.partita === "Inter - Lecce");
  assert.deepEqual(pool.map((r) => r.mercato), [1, 2, 3, 4, 5].map((n) => `Multi esiti ${n}`));
  assert.ok(pool.every((r) => r.quota === null && r.equa > 1 && r.sport === "Calcio"));
  assert.equal(sceltaDaRiga(s, inter[3], pool), pool[3]);
});

test("multi esiti: una riga per partita con il multi esiti scelto, anche nel conto delle partite in corso", () => {
  const s = sezioniCalcio([DATI, FAV]).find((x) => x.id === MULTI), i = s.colonne.indexOf("Multi esiti");
  const v = soloMulti({ ...s, giorniInCorso: Array(10).fill("2026-12-12") }, 4);
  assert.deepEqual(v.righe.map((r) => [r[2], r[i]]), [["Inter", 4], ["Torino", 4]]);
  assert.equal(v.giorniInCorso.length, 2);
  assert.equal(s.righe.length, 10);
  // 0: per ogni partita il multi esiti col gruppo più probabile
  const m = soloMulti(s, 0), p = s.colonne.indexOf("Prob %");
  assert.deepEqual(m.righe.map((r) => r[2]), ["Inter", "Torino"]);
  for (const r of m.righe) assert.equal(r[p], Math.max(...s.righe.filter((x) => x[2] === r[2]).map((x) => x[p])));
});

test("pallavolo: totale set per partita in scelte del pool, senza handicap set", () => {
  const tv = sec("volley_tutte", ["date", "league", "home", "away", "p_home", "p_away"], [["2026-12-12 18:00", "SuperLega (IT)", "Perugia", "Modena", "0.8", "0.2"]]);
  const [s] = sezioniVolley([tv]);
  const pool = buildPool([s]);
  assert.deepEqual(pool.map((r) => [r.mercato, r.selezione]).sort(), [["Totale set", "Over 3.5 set"]]);
  assert.ok(pool.every((r) => r.sport === "Pallavolo" && r.equa > 1 && r.quota === null));
});

test("pallavolo: le giocate della VM con l'handicap set non arrivano nell'app", () => {
  const g = (...righe) => sec("volley_giocate", ["date", "game", "market", "pick"], righe);
  const s = conMercati([g(["2026-12-12 18:00", "A - B", "Handicap set", "A -1.5 set"], ["2026-12-12 18:00", "C - D", "Vincente", "C"], ["2026-12-12 18:00", "E - F", "Totale set", "Under 3.5 set"])]);
  assert.deepEqual(s.find((x) => x.id === "volley_giocate").righe.map((r) => r[1]), ["C - D", "E - F"]);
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

test("basket: punti e handicap seguono la favorita finale; l'incertezza dei punti unisce totale e scarto", () => {
  const col = ["date", "league", "home_team", "away_team", "favorite_team", "favorite_prob", "margin", "total", "sigma", "sigma_total"];
  const calcola = (fav, prob, margin, sigma = "13", tot = "20") => {
    const [s] = sezioniBasket([sec("basket_favorite", col, [["2026-12-12 02:00", "NBA", "Boston", "Spurs", fav, prob, margin, "230", sigma, tot]])]);
    return Object.fromEntries(s.colonne.map((c, k) => [c, s.righe[0][k]]));
  };
  const r = calcola("Boston", "0.7", "6.8");
  const linea = Number(r["Punti squadra"].match(/over ([\d.]+)/)[1]), m = 13 * phiInv(0.7);
  assert.ok(Math.abs(r["Prob. punti %"] - 100 * phi(((230 + m) / 2 - linea) / (Math.hypot(20, 13) / 2))) < 0.06);
  assert.deepEqual(calcola("Boston", "0.7", "6.8", "", ""), r);       // feed senza le colonne nuove: valori tipici
  const x = calcola("Spurs", "0.62", "1.5");                          // i rating dicono Boston, la probabilita' finale Spurs
  assert.match(x["Punti squadra"], /^Spurs over/);
  assert.match(x.Handicap, /^Boston \+/);
  assert.ok(x["Scarto previsto"] < 0 && x["Punti ospite"] > x["Punti casa"]);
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
  assert.ok(!s.colonne.includes("Corner fatti casa"));   // feed di prima dell'aggiornamento della VM
});

test("corner: fatti e subiti delle due squadre passano dalla VM alla sezione dell'app", async () => {
  const { sezioneCorner, CORNER_SQUADRE } = await import("../js/mercati.js");
  const dati = sec("calcio_dati", ["Date", "League", "Home", "Away"], [["2026-12-12 15:00", "Serie A", "Cagliari", "Venezia"]]);
  const tc = sec("calcio_corner", ["date", "home", "away", "Over", "Prob. over %", "match_id", ...CORNER_SQUADRE],
    [["2026-12-12 15:00", "Cagliari", "Venezia", "Over 6.5 corner", "83", "9", "5.8", "4.0", "", ""]]);
  const s = sezioneCorner([dati, tc]);
  assert.deepEqual(CORNER_SQUADRE.map((c) => s.righe[0][s.colonne.indexOf(c)]), ["5.8", "4.0", "", ""]);
  assert.equal(buildPool([s]).length, 1);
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

test("quote Bet365 di calcio_dati alle scelte che non hanno la loro: Over 2.5, 1X2 delle prime contro ultime", async () => {
  const { parseDati } = await import("../js/dati.js");
  const dati = sec("calcio_dati", ["Date", "League", "Home", "Away", "Q.1", "Q.2", "Q.O1.5", "Q.O2.5"], [["2026-12-12 15:00", "Serie A", "Inter", "Lecce", "1.3", "9", "1.1", "1.6"]]);
  const ov = sec("calcio_over15", ["Date", "League", "Home", "Away", "O1.5", "O2.5", "Q.O1.5"], [["2026-12-12 15:00", "Serie A", "Inter", "Lecce", "88", "65", "1.12"]]);
  const pu = sec("calcio_prime_ultime", ["Date", "League", "Home", "H Rk", "Away", "A Rk"], [["2026-12-12 15:00", "Serie A", "Inter", "1", "Lecce", "18"]]);
  const pool = buildPool([ov, pu], new Map(), {}, new Map(), parseDati(dati));
  const q = (sel) => pool.find((x) => x.selezione === sel);
  assert.equal(q("Over 1.5").quota, 1.12);              // la sua quota resta
  assert.deepEqual([q("Over 2.5").quota, q("Over 2.5").valore], [1.6, 4]);
  assert.equal(q("Inter").quota, 1.3);
});

test("basket: quota dello spread solo se l'handicap scelto e' proprio la linea del bookmaker; favorita con la quota testa a testa", () => {
  const col = ["date", "league", "home_team", "away_team", "favorite", "favorite_team", "favorite_prob", "margin", "total", "mkt_ml_home", "mkt_ml_away", "mkt_spread_home", "mkt_spread_home_odds", "mkt_spread_away_odds"];
  const riga = ["2026-12-12 02:00", "NBA", "Boston Celtics", "San Antonio Spurs", "1", "Boston Celtics", "0.768", "9.979", "236.5", "1.35", "3.2"];
  const hand = (sp, qh) => { const [s] = sezioniBasket([sec("basket_favorite", col, [[...riga, sp, qh, "1.8"]])]); return Object.fromEntries(s.colonne.map((c, k) => [c, s.righe[0][k]])); };
  const h = hand("-2.5", "1.9");
  assert.equal(h["Quota handicap"], "");
  const linea = h.Handicap.split(" ").pop();
  assert.equal(hand(linea, "2.05")["Quota handicap"], 2.05);
  const [s] = sezioniBasket([sec("basket_favorite", col, [[...riga, linea, "2.05", "1.8"]])]);
  const pool = buildPool([s, sec("basket_favorite", col, [[...riga, linea, "2.05", "1.8"]])]);
  assert.equal(pool.find((x) => x.mercato === "Handicap").quota, 2.05);
  assert.equal(pool.find((x) => x.mercato === "Testa a testa").quota, 1.35);
});

test("esatto, primo tempo e corner: quota Bet365 dalla cella Q.altre di calcio_dati", async () => {
  const { parseDati, quoteAltre } = await import("../js/dati.js");
  assert.deepEqual(quoteAltre("E1-0=7;T+0.5=1.33;T-1.5=1.4;C+6.5=1.2;C-13.5=1.3;x;E2-2=1"),
    { "1-0": 7, "Over 0.5 1T": 1.33, "Under 1.5 1T": 1.4, "Over 6.5 corner": 1.2, "Under 13.5 corner": 1.3 });
  const dati = sec("calcio_dati", [...DATI.colonne, "Q.altre"], [[...DATI.righe[0], "E2-0=6.5;T+0.5=1.3"], [...DATI.righe[1], ""]]);
  const s = sezioniCalcio([dati, FAV]);
  const pool = buildPool(s.filter((x) => ["calcio_esatto", "calcio_primo_tempo"].includes(x.id)), new Map(), {}, new Map(), parseDati(dati));
  const q = (m, p) => pool.find((x) => x.mercato === m && x.partita === p);
  assert.equal(q("Risultato esatto", "Inter - Lecce").selezione, "2-0");
  assert.equal(q("Risultato esatto", "Inter - Lecce").quota, 6.5);
  assert.equal(q("Primo tempo", "Inter - Lecce").quota, q("Primo tempo", "Inter - Lecce").selezione === "Over 0.5 1T" ? 1.3 : null);
  assert.equal(q("Risultato esatto", "Torino - Genoa").quota, null);
});

test("calcio: over 2.5 / 3.5, Over 3.5 solo dal 65%, con la quota Bet365 e nel pool", () => {
  const dati = sec("calcio_dati", ["Date", "League", "Home", "Away", "O1.5", "O2.5", "O3.5", "xG H", "xG A", "Q.O2.5", "Q.O3.5"], [
    ["2026-12-12 15:00", "Serie A", "Inter", "Lecce", "85", "62", "38", "2.2", "0.6", "1.7", "2.6"],
    ["2026-12-12 18:00", "Eredivisie", "Ajax", "PSV", "95", "84", "66", "2.4", "2.0", "1.3", "1.75"]]);
  const s = sezioniCalcio([dati]).find((x) => x.id === "calcio_over");
  const riga = (i) => Object.fromEntries(s.colonne.map((c, k) => [c, s.righe[i][k]]));
  assert.equal(s.titolo, "Calcio: over 2.5 / 3.5");
  assert.deepEqual([riga(0).Scelta, riga(0)["Prob %"], riga(0).Quota], ["Over 2.5", 62, 1.7]);
  assert.deepEqual([riga(1).Scelta, riga(1)["Prob %"], riga(1).Quota], ["Over 3.5", 66, 1.75]);
  const pool = buildPool([s]);
  assert.deepEqual(pool.map((r) => [r.mercato, r.selezione, r.quota]), [["Over/Under", "Over 2.5", 1.7], ["Over/Under", "Over 3.5", 1.75]]);
});

test("multigol: probabilita' 2-5 nelle colonne, senza entrare nella scelta", () => {
  const s = sezioniCalcio([DATI]).find((x) => x.id === "calcio_multigol"), g = griglia(2.2, 0.6);
  let p = 0;
  g.forEach((r, i) => r.forEach((q, j) => { if (i + j >= 2 && i + j <= 5) p += q; }));
  vicino(s.righe[0][s.colonne.indexOf("Prob. 2-5 %")], p * 100, 0.05);
  assert.ok(s.righe.every((r) => r.length === s.colonne.length && !/2-5|1-4/.test(r[s.colonne.indexOf("Scelta")])));
});

test("over / under: una voce sola con le scelte delle tre sezioni, senza cambiare il pool", () => {
  const ov = sec("calcio_over15", ["Date", "Country", "League", "Home", "Away", "O1.5", "O2.5", "O3.5", "Modo", "Q.O1.5"], [["2026-12-12 15:00", "Italy", "Serie A", "Inter", "Lecce", "85", "62", "38", "Mix", "1.2"]]);
  const prima = [DATI, { ...ov, html: "over.html" }, ...sezioniCalcio([DATI])], dopo = conOverUnder(prima), s = dopo.find((x) => x.id === OVER_UNDER);
  const v = (c) => s.righe.map((r) => r[s.colonne.indexOf(c)]);
  assert.deepEqual(v("Home"), ["Inter", "Inter", "Inter", "Torino", "Torino"]);
  assert.deepEqual(v("Scelta"), ["Over 1.5", "Over 2.5", "Under 3.5", "Over 2.5", "Under 3.5"]);
  assert.deepEqual(v("Prob %"), [85, 62, 62, 40, 80]);
  assert.deepEqual(v("Prob. U1.5 %"), [15, 15, 15, 30, 30]);
  assert.equal(v("Quota")[0], 1.2);
  assert.equal(s.html, "over.html");
  assert.ok(s.righe.every((r) => r.length === s.colonne.length));
  assert.deepEqual(buildPool(dopo), buildPool(prima));
  const r = sceltaDaRiga(s, s.righe[2]);
  assert.deepEqual([r.partita, r.mercato, r.selezione, r.prob], ["Inter - Lecce", "Over/Under", "Under 3.5", 62]);
  assert.deepEqual(conOverUnder([FAV]), [FAV]);
});

test("over / under: filtro per lato o per linea", () => {
  assert.deepEqual(["", "Over", "Under", "Over 2.5"].map((f) => sceltaOu("Over 2.5", f)), [true, true, false, true]);
  assert.equal(sceltaOu("Over 1.5", "Over 2.5"), false);
});

test("over / under: Over 3.5 in piu' dal 50%, una volta sola per partita e senza cambiare il pool", () => {
  const dati = sec("calcio_dati", ["Date", "League", "Home", "Away", "O1.5", "O2.5", "O3.5", "xG H", "xG A", "Q.O3.5"], [
    ["2026-12-12 15:00", "Serie A", "Inter", "Lecce", "85", "62", "49.9", "2.2", "0.6", "2.6"],
    ["2026-12-12 15:00", "Serie A", "Milan", "Genoa", "90", "72", "50", "2.5", "1.2", "2.1"],
    ["2026-12-12 15:00", "Serie A", "Roma", "Pisa", "95", "84", "66", "2.9", "1.4", "1.6"]]);
  const prima = [dati, ...sezioniCalcio([dati])], dopo = conOverUnder(prima), s = dopo.find((x) => x.id === OVER_UNDER);
  const r35 = s.righe.filter((r) => r[s.colonne.indexOf("Scelta")] === "Over 3.5").map((r) => ["Home", "League", "Prob %", "Quota", "Quota equa"].map((c) => r[s.colonne.indexOf(c)]));
  assert.deepEqual(r35, [["Milan", "Serie A", 50, 2.1, 2], ["Roma", "Serie A", 66, 1.6, 1.52]]);
  assert.deepEqual(s.righe.filter((r) => r[2] === "Milan").map((r) => r[s.colonne.indexOf("Scelta")]), ["Over 2.5", "Over 3.5", "Under 3.5"]);
  assert.ok(s.righe.every((r) => r.length === s.colonne.length));
  assert.deepEqual(buildPool(dopo), buildPool(prima));
});

test("segno 1 e segno 2 in due sezioni, ognuna con la sua origine", () => {
  const s12 = { ...sec("calcio_segno1", ["Date", "League", "Home", "Away", "Segno", "Finale %", "Q.Bet365"], [
    ["2026-12-12 15:00", "Serie A", "Inter", "Lecce", "1", "72", "1.4"], ["2026-12-12 18:00", "Serie A", "Pisa", "Napoli", "2", "66", "1.6"]]),
    titolo: "Segno 1 oltre la soglia", html: "sign.html" };
  const out = conSegni([FAV, s12, DATI]);
  assert.deepEqual(out.map((s) => s.id), ["calcio_favorita", "calcio_segno1", "calcio_segno2", "calcio_dati"]);
  assert.deepEqual(out.slice(1, 3).map((s) => [s.titolo, s.html, s.righe.map((r) => r[2])]),
    [["Segno 1 oltre la soglia", "sign.html", ["Inter"]], ["Segno 2 oltre la soglia", "sign.html", ["Pisa"]]]);
  assert.deepEqual(buildPool(out.slice(1, 3)).map((r) => [r.selezione, r.prob, r.quota, r.fonti]), [["Inter", 72, 1.4, ["Segno 1"]], ["Napoli", 66, 1.6, ["Segno 2"]]]);
});

test("segno 2: la sezione resta, vuota, nei giorni senza partite; senza segno 1 non cambia niente", () => {
  const s1 = sec("calcio_segno1", ["Date", "Home", "Away", "Segno"], [["2026-12-12 15:00", "Inter", "Lecce", "1"]]);
  assert.deepEqual(conSegni([s1]).map((s) => s.righe.length), [1, 0]);
  assert.deepEqual(conSegni([{ ...s1, colonne: [], righe: [] }]).map((s) => s.id), ["calcio_segno1", "calcio_segno2"]);
  assert.deepEqual(conSegni([FAV]), [FAV]);
});

// le stesse righe e gli stessi valori nel test di betting_max (tests/test_mercati.py)
test("probabilita' uniche: media fra xG e quote, uguali in ogni sezione e nell'archivio della VM", async () => {
  const { modelloCalcio, conProbabilitaUniche, sezioniCalcio, righe } = await import("../js/mercati.js");
  const d = { Date: "2026-12-28 21:45", League: "Primeira Liga", Home: "FC Porto", Away: "Nacional", "O1.5": "80.2", "O2.5": "57.8", "O3.5": "35.4", "GG %": "39.9", "xG H": "2.37", "xG A": "0.54",
    "Q.1": "1.09", "Q.X": "11", "Q.2": "19", "Q.O1.5": "1.08", "Q.U1.5": "7", "Q.O2.5": "1.36", "Q.U2.5": "3.1", "Q.O3.5": "1.91", "Q.U3.5": "1.91", "Q.GG": "2.3", "Q.NG": "1.57" };
  const m = modelloCalcio(d);
  assert.ok(m.unica);
  const luogo = ["2026-12-28 21:45", "FC Porto", "Nacional"];
  const s = [{ id: "calcio_dati", colonne: Object.keys(d), righe: [Object.values(d)] }, { id: "calcio_over15", colonne: ["Date", "Home", "Away", "O1.5"], righe: [[...luogo, "90"], ["2026-12-28 15:00", "Altra", "Partita", "85"]] },
    { id: "calcio_goal", colonne: ["Date", "Home", "Away", "Pick", "Prob %", "Q.fair", "Q.Bet365", "Valore %"], righe: [[...luogo, "Goal", "55", "1.82", "2.3", "26.5"]] }];
  const u = conProbabilitaUniche(s), per = (id) => righe([...u, ...sezioniCalcio(u)].find((x) => x.id === id))[0];
  assert.deepEqual([per("calcio_doppia")["Prob. 1X %"], ...["O1.5", "O2.5", "O3.5", "GG %"].map((c) => Number(per("calcio_dati")[c])), per("calcio_primo_tempo")["Prob. O0.5 1T %"], per("calcio_esatto")["Prob %"]], [94.6, 83.1, 62.6, 41.6, 39.6, 75.3, 14.2]);
  assert.equal(per("calcio_over")["Prob. O2.5 %"], Number(per("calcio_dati")["O2.5"]));
  assert.equal(per("calcio_over15")["O1.5"], per("calcio_dati")["O1.5"]);
  assert.equal(u[1].righe[1][3], "85"); // senza dati resta quella della VM
  // Goal sotto il 50%: la scelta passa a No Goal, con la sua quota
  const g = per("calcio_goal");
  assert.equal(g.Pick, "No Goal"); assert.equal(g["Q.Bet365"], "1.57"); assert.equal(Number(g["Prob %"]), Math.round((100 - per("calcio_dati")["GG %"]) * 10) / 10);
  // rifarlo non cambia niente
  assert.deepEqual(conProbabilitaUniche(u), u);
});

test("corner: i nomi italiani di TotalCorner si abbinano alle partite dell'app", async () => {
  const { sezioneCorner } = await import("../js/mercati.js");
  const dati = { id: "calcio_dati", colonne: ["Date", "League", "Home", "Away"], righe: [["2026-12-19 18:30", "Bundesliga", "RB Leipzig", "Borussia Dortmund"], ["2026-12-19 15:30", "Bundesliga", "FSV Mainz 05", "1. FC Köln"]] };
  const tc = { id: "calcio_corner", colonne: ["date", "home", "away", "Over"], righe: [["2026-12-19 18:30", "RB Lipsia", "Borussia Dortmund", "Over 6.5 corner"], ["2026-12-19 15:30", "Mainz", "Colonia", "Over 6.5 corner"]] };
  assert.equal(sezioneCorner([dati, tc]).righe.length, 2);
});
