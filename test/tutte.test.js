import test from "node:test";
import assert from "node:assert/strict";
import { daXg, tuttePartite, rigaClassifica } from "../js/tutte.js";

test("daXg: 1X2 e over 1.5 da due Poisson", () => {
  const x = daXg(1.5, 1.0);
  assert.ok(Math.abs(x.p1 + x.px + x.p2 - 100) < 0.2);
  assert.ok(x.p1 > x.p2);
  assert.equal(x.o15, Math.round((1 - Math.exp(-2.5) * (1 + 2.5)) * 1000) / 10);
  assert.equal(daXg(null, 1), null);
});

const sec = (id, colonne, righe) => ({ id, colonne, righe });
const SEZ = [
  sec("calcio_dati", ["Date", "League", "Home", "Away", "Pos. casa", "Pos. ospite", "O1.5", "xG H", "xG A"], [
    ["2026-12-08 20:00", "🇮🇹 Serie A (IT)", "Inter", "Lecce", "1", "18", "80.5", "2.1", "0.7"],
    ["2026-12-08 18:00", "🇮🇹 Serie A (IT)", "Roma", "Como", "", "", "70", "1.2", "1.1"]]),
  sec("calcio_favorita", ["Date", "Home", "Away", "Segno", "Q.Bet365", "Ens 1%", "Ens X%", "Ens 2%"], [["2026-12-08 20:00", "Inter", "Lecce", "1", "1.25", "75", "15", "10"]]),
  sec("calcio_over15", ["Date", "Home", "Away", "Q.O1.5"], [["2026-12-08 18:00", "Roma", "Como", "1.30"]]),
];
const POOL = [{ ref: "r1", partita: "Inter - Lecce", quando: "2026-12-08 20:00", giorno: "2026-12-08", sport: "Calcio", lega: "Serie A", scelte: [{ selezione: "Inter", mercato: "1X2", prob: 75 }] }];

test("tuttePartite calcio: modello dove c'e', stime segnate dove l'app calcola", () => {
  const [roma, inter] = tuttePartite("calcio", SEZ, POOL);
  assert.equal(inter.partita, "Inter - Lecce");
  assert.deepEqual([inter.v.p1, inter.v.px, inter.v.p2], [75, 15, 10]);
  assert.equal(inter.v.q1, 1.25);
  assert.ok(!inter.stima.has("q1") && inter.stima.has("qx") && inter.stima.has("qo15"));
  assert.equal(inter.v.qx, 6.67);
  assert.deepEqual([inter.v.posC, inter.v.posO], [1, 18]);
  assert.equal(inter.pron.sel, "Inter");
  assert.ok(roma.stima.has("p1") && roma.stima.has("q1"));
  assert.equal(roma.v.qo15, 1.3);
  assert.ok(!roma.stima.has("qo15"));
  assert.equal(roma.pron.stima, true);
  assert.equal(roma.pron.sel, "Over 1.5");
});

test("tuttePartite calcio: le probabilita' anche dalla sezione Segno 2", () => {
  const s2 = sec("calcio_segno2", ["Date", "Home", "Away", "Segno", "Q.Bet365", "1 %", "X %", "2 %"], [["2026-12-08 18:00", "Roma", "Como", "2", "1.55", "15", "20", "65"]]);
  const roma = tuttePartite("calcio", [...SEZ, s2], POOL).find((r) => r.partita === "Roma - Como");
  assert.deepEqual([roma.v.p1, roma.v.px, roma.v.p2, roma.v.q2], [15, 20, 65, 1.55]);
});

test("tuttePartite calcio: punti e partite giocate dalla classifica, anche via posizione", () => {
  const cl = { calcio: { leghe: [{ paese: "Italy", lega: "Serie A", righe: [
    { pos: 1, squadra: "Inter", pt: 30, g: 12, v: 9, n: 3, p: 0, gf: 25, gs: 6, casa: { v: 5, n: 1, p: 0 }, fuori: { v: 4, n: 2, p: 0 }, forma: "VVVNV" },
    { pos: 18, squadra: "US Lecce", pt: 8, g: 12, v: 1, n: 5, p: 6, gf: 7, gs: 20, casa: { v: 1, n: 2, p: 3 }, fuori: { v: 0, n: 3, p: 3 }, forma: "PPNPN" }] }] } };
  const inter = tuttePartite("calcio", SEZ, POOL, cl).find((r) => r.partita === "Inter - Lecce");
  assert.deepEqual([inter.cl.c.pt, inter.cl.c.g, inter.cl.c.forma], [30, 12, "VVVNV"]);
  assert.deepEqual([inter.cl.o.pos, inter.cl.o.pt], [18, 8]); // "Lecce" non e' "US Lecce": trovata dalla posizione
});

test("tuttePartite volley: una riga per partita anche con nomi diversi tra le fonti, vincente con probabilita' dalla quota", () => {
  const p = (ref, partita, scelte) => ({ ref, partita, quando: "2026-12-08 18:00", giorno: "2026-12-08", sport: "Pallavolo", lega: "Sultanlar Ligi", scelte });
  const righe = tuttePartite("volley", [], [
    p("a", "Fenerbahce Women - Eczacibasi Women", [{ selezione: "Fenerbahce Women", mercato: "Vincente", quota: 1.5 }]),
    p("b", "Fenerbahce W - Eczacibasi W", [{ selezione: "Fenerbahce W", mercato: "Testa a testa", prob: null, quota: null }]),
  ]);
  assert.equal(righe.length, 1);
  assert.equal(righe[0].vinc.quota, 1.5);
  assert.equal(righe[0].vinc.prob, 66.67);
  assert.equal(righe[0].vinc.stimaP, true);
  assert.equal(righe[0].pron, righe[0].vinc);
});

test("tuttePartite basket: vincente e over/under in colonne separate, punti totali dal modello", () => {
  const sez = [sec("basket_favorite", ["date", "home_team", "away_team", "total"], [["2026-12-08 20:30", "Lakers", "Celtics", "221.4"]])];
  const [r] = tuttePartite("basket", sez, [{ ref: "k", partita: "Lakers - Celtics", quando: "2026-12-08 20:30", giorno: "2026-12-08", sport: "Basket", lega: "NBA",
    scelte: [{ selezione: "Over 215.5", mercato: "Totale punti", prob: 70, quota: 1.4 }, { selezione: "Lakers", mercato: "Vincente", prob: 62 }] }]);
  assert.equal(r.vinc.sel, "Lakers");
  assert.equal(r.vinc.stimaQ, true);
  assert.equal(r.vinc.quota, 1.61);
  assert.equal(r.ou.sel, "Over 215.5");
  assert.equal(r.v.tot, 221.4);
});

test("rigaClassifica calcio: campionato a nome esatto, in coppa nessuna classifica di campionato", () => {
  const riga = (pos, squadra) => ({ pos, squadra, pt: 30 - pos, g: 12, v: 1, n: 1, p: 1, gf: 10, gs: 5, casa: { v: 1, n: 0, p: 0 }, fuori: { v: 0, n: 1, p: 1 }, forma: "" });
  const cl = { calcio: { leghe: [
    { paese: "England", lega: "Premier League", righe: [riga(1, "Arsenal"), riga(2, "Chelsea")] },
    { paese: "England", lega: "Championship", righe: [riga(3, "Leeds")] },
    { paese: "Scotland", lega: "Championship", righe: [riga(4, "Dunfermline")] }] } };
  const r = (lega, sq, pos = null) => { const x = rigaClassifica(cl, "calcio", lega, sq, pos); return x && `${x.lega.paese} ${x.lega.lega} ${x.pos}`; };
  assert.equal(r("🏴 Championship (ENG)", "Leeds"), "England Championship 3");
  assert.equal(r("🏴 Championship (SCO)", "Dunfermline"), "Scotland Championship 4");
  assert.equal(r("🇪🇺 UEFA Champions League (EU)", "Arsenal"), null);
  assert.equal(r("🏴 FA Cup (ENG)", "Chelsea", 2), null);
  assert.equal(r("🏴 Premier League Cup (ENG)", "Arsenal"), null); // contiene "Premier League" ma e' un'altra competizione
  assert.equal(r("Premier League", "Chelsea").startsWith("England Premier League 2"), true);
  const alias = new Map([["calcio|fa cup|arsenal fc", { lega: "Premier League", squadra: "Arsenal" }]]);
  assert.equal(rigaClassifica({ ...cl, alias }, "calcio", "FA Cup", "Arsenal FC").pos, 1); // abbinamento a mano: vince sempre
});

test("tuttePartite volley: tutte le partite della VM, quota del bookmaker dove c'è, altrimenti calcolata e segnata", () => {
  const tv = sec("volley_tutte", ["giornata", "date", "league", "home", "away", "p_home", "p_away", "favorite", "favorite_prob", "q_home", "q_away", "q_book_home", "q_book_away", "match_id"], [
    ["2026-12-08", "2026-12-08 18:00", "Sultanlar Ligi (TR)", "Fenerbahce Women", "Eczacibasi Women", "0.62", "0.38", "Fenerbahce Women", "0.62", "", "", "", "", "1"],
    ["2026-12-08", "2026-12-08 20:30", "SuperLega (IT)", "Perugia", "Modena", "0.2", "0.8", "Modena", "0.8", "4.1", "1.22", "bet365.it", "bet365.it", "2"],
  ]);
  const pool = [{ ref: "a", partita: "Fenerbahce W - Eczacibasi W", quando: "2026-12-08 18:00", giorno: "2026-12-08", sport: "Pallavolo", lega: "Sultanlar Ligi",
    scelte: [{ selezione: "Fenerbahce W", mercato: "Testa a testa", prob: null, quota: null }] }];
  const righe = tuttePartite("volley", [tv], pool);
  assert.equal(righe.length, 2);
  const [fb, pg] = righe;
  assert.equal(fb.ref, "a");                                   // la riga del pool resta una sola
  assert.deepEqual([fb.v.p1, fb.v.p2, fb.v.q1], [62, 38, 1.61]);
  assert.ok(fb.stima.has("q1") && fb.stima.has("q2"));          // nessuna quota del bookmaker: calcolate
  assert.equal(fb.vinc.prob, 62);                               // probabilita' del modello, non dalla quota
  assert.equal(fb.vinc.stimaQ, true);
  assert.equal(pg.ref, null);                                   // partita senza giocate: riga nuova
  assert.deepEqual([pg.v.q1, pg.v.q2], [4.1, 1.22]);
  assert.ok(!pg.stima.has("q1") && !pg.stima.has("q2"));
  assert.deepEqual([pg.vinc.sel, pg.vinc.prob, pg.vinc.quota, pg.vinc.stimaQ], ["Modena", 80, 1.22, false]);
});

test("tuttePartite volley: anche le partite senza giocata hanno la scelta per la multipla, con la quota vera o senza", () => {
  const tv = sec("volley_tutte", ["giornata", "date", "league", "home", "away", "p_home", "p_away", "q_home", "q_away"], [
    ["2026-12-08", "2026-12-08 20:30", "SuperLega (IT)", "Perugia", "Modena", "0.2", "0.8", "4.1", "1.22"],
    ["2026-12-08", "2026-12-08 18:00", "PlusLiga (PL)", "Jastrzebski", "Zawiercie", "0.6", "0.4", "", ""],
  ]);
  const [a, b] = tuttePartite("volley", [tv], []).sort((x, y) => x.partita.localeCompare(y.partita));
  assert.deepEqual([a.vinc.scelta.selezione, a.vinc.scelta.mercato, a.vinc.scelta.prob, a.vinc.scelta.quota], ["Jastrzebski", "Testa a testa", 60, null]);
  assert.equal(a.vinc.scelta.equa, 1.67);                     // la quota calcolata non diventa la quota della gamba
  assert.deepEqual([b.vinc.scelta.selezione, b.vinc.scelta.quota, b.vinc.scelta.sport, b.vinc.scelta.giorno], ["Modena", 1.22, "Pallavolo", "2026-12-08"]);
});

test("conTutteVolley: partite diverse con le stesse prime parole restano separate; serve anche lo stesso orario", () => {
  const tv = sec("volley_tutte", ["date", "league", "home", "away", "p_home", "p_away"], [
    ["2026-12-08 18:00", "Divizia A1 (RO)", "CSM Bucuresti", "Dinamo Bucuresti", "0.7", "0.3"],
    ["2026-12-08 18:00", "Divizia A1 (RO)", "CSM Targoviste", "Dinamo Ploiesti", "0.4", "0.6"],
    ["2026-12-08 20:00", "Sultanlar Ligi (TR)", "Fenerbahce Women", "Eczacibasi Women", "0.6", "0.4"],
  ]);
  const pool = [{ ref: "a", partita: "Fenerbahce W - Eczacibasi W", quando: "2026-12-08 18:00", giorno: "2026-12-08", sport: "Pallavolo", lega: "Sultanlar Ligi",
    scelte: [{ selezione: "Fenerbahce W", mercato: "Testa a testa", prob: 61, quota: 1.5 }] }];
  const righe = tuttePartite("volley", [tv], pool);
  assert.equal(righe.length, 4);                                // Fenerbahce alle 18 e alle 20 sono partite diverse
  assert.deepEqual(righe.filter((r) => r.partita.startsWith("CSM")).map((r) => r.v.p1), [70, 40]);
});

test("tuttePartite calcio: anche le partite senza scelta della VM hanno la scelta per la multipla", () => {
  const [roma] = tuttePartite("calcio", SEZ, POOL);
  assert.deepEqual([roma.pron.scelta.mercato, roma.pron.scelta.selezione, roma.pron.scelta.quota, roma.pron.scelta.sport, roma.pron.scelta.partita],
    ["Over/Under", "Over 1.5", 1.3, "Calcio", "Roma - Como"]);
  // segno dagli xG, senza quota del bookmaker: nome della squadra come le scelte della VM, quota da inserire
  const solo = [sec("calcio_dati", ["Date", "League", "Home", "Away", "xG H", "xG A"], [["2026-12-08 15:00", "Serie A", "Napoli", "Pisa", "2.6", "0.4"]])];
  const [n] = tuttePartite("calcio", solo, []);
  assert.deepEqual([n.pron.sel, n.pron.scelta.selezione, n.pron.scelta.mercato, n.pron.scelta.quota], ["1", "Napoli", "1X2", null]);
  assert.ok(n.pron.scelta.equa > 1);
});

test("tuttePartite calcio: i mercati calcolati dall'app non fanno da pronostico", () => {
  const pool = [{ ...POOL[0], scelte: [{ selezione: "1X", mercato: "Doppia chance", prob: 90, fonti: ["Doppia chance"] }, { selezione: "Over 6.5 corner", mercato: "Corner", prob: 85, fonti: ["Corner"] }, ...POOL[0].scelte] }];
  const [, inter] = tuttePartite("calcio", SEZ, pool);
  assert.equal(inter.pron.sel, "Inter");
});

test("basket e pallavolo: handicap, punti, set e quote basse come colonne in piu'", () => {
  const p = (sport, partita, quando) => ({ ref: "r", partita, quando, giorno: quando.slice(0, 10), sport, lega: "L", scelte: [] });
  const [b] = tuttePartite("basket", [
    sec("basket_handicap", ["date", "league", "home_team", "away_team", "Handicap", "Prob. handicap %", "Punti squadra"], [["2026-12-29 02:00", "NBA", "Celtics", "Cavs", "Celtics -10.5", 66, "Celtics over 110.5 punti"]]),
    sec("basket_linee_alt", ["date", "home_team", "away_team", "alt_over_line", "alt_over_p"], [["2026-12-29 02:00", "Celtics", "Cavs", "209.5", "0.7978"]])], [p("Basket", "Celtics - Cavs", "2026-12-29 02:00")]);
  assert.deepEqual([b.extra.Handicap, b.extra["Punti squadra"], b.extra["Linea over"], b.extra["Prob. linea over %"], b.extra["Linea under"]], ["Celtics -10.5", "Celtics over 110.5 punti", "209.5", 79.8, ""]);
  const v = tuttePartite("volley", [sec("volley_set", ["date", "home", "away", "Totale set"], [["2026-12-29 16:00", "Fenerbahce W", "Aris", "Over 3.5 set"]]),
    sec("volley_quote_basse", ["date", "home", "away", "team", "odd"], [["2026-12-29 19:00", "Milon", "Paok", "Milon", "1.12"]])],
    [p("Pallavolo", "Fenerbahce Women - Aris", "2026-12-29 16:00"), p("Pallavolo", "Milon - Paok", "2026-12-29 19:00")]);
  assert.deepEqual([v[0].extra["Totale set"], v[0].extra["Quota bassa"], v[1].extra["Totale set"], v[1].extra["Quota bassa"]], ["Over 3.5 set", "", "", "1.12"]);
});
