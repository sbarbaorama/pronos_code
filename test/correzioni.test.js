import test from "node:test";
import assert from "node:assert/strict";
import { legFromRow, riepilogo, sameLeg, gambaPulita, importo } from "../js/slip.js";
import { sceltaDaRiga, gambaDa, applyFilters, defaultFilters, descrizioneFiltri, migliorePerPartita, buildPool } from "../js/builder.js";
import { sortRows, formatCell, statoDati, nomeGiorno } from "../js/model.js";
import { slipParams, buildUrl, MAX_GAMBE } from "../js/bankbet.js";
import { nuovaBolletta } from "../js/salvate.js";

const sec = (id, sport, colonne, riga) => ({ id, titolo: "Titolo sezione", sport, colonne, righe: [riga] });
const FAV = sec("calcio_favorita", "calcio", ["Date", "League", "Home", "Away", "Favorita", "Finale %", "Q.Bet365", "Valore %"], ["2026-11-28 18:00", "Serie A", "Inter", "Lecce", "Inter", "71", "1.42", "0.8"]);
const SEGNO = sec("calcio_segno1", "calcio", ["Date", "League", "Home", "Away", "Segno", "Finale %", "Q.Bet365"], ["2026-11-28 18:00", "Serie A", "Inter", "Lecce", "1", "71", "1.42"]);
const OVER = sec("calcio_over15", "calcio", ["Date", "League", "Home", "Away", "O1.5", "O2.5", "Q.O1.5"], ["2026-11-28 18:00", "Serie A", "Inter", "Lecce", "85", "60", "1.2"]);
const PL = sec("calcio_prime_ultime", "calcio", ["Date", "League", "Home", "H Rk", "Away", "A Rk"], ["2026-11-28 18:00", "Serie A", "Inter", "1", "Lecce", "18"]);
const VOL = sec("volley_giocate", "volley", ["giornata", "date", "league", "game", "market", "pick", "p", "fair_odds", "odds"], ["2026-11-28", "2026-11-28 14:00", "1. Ligi (TR)", "A - B", "Handicap set", "B -1.5 set", "0.91", "1.1", ""]);
const ALT = sec("basket_linee_alt", "basket", ["date", "league", "home_team", "away_team", "alt_over_line", "alt_over_p", "alt_under_line", "alt_under_p"], ["2026-11-28 03:30", "NBA", "Jazz", "Suns", "208.5", "0.79", "243.5", "0.81"]);
const CAND = sec("calcio_candidate", "calcio", ["Data", "Lega", "Partita", "Mercato", "Selezione", "Quota", "Prob %"], ["2026-11-28 18:00", "Serie A", "Inter - Lecce", "1X2", "Inter", "1.45", "70"]);
const leg = (s, pool = []) => gambaDa(sceltaDaRiga(s, s.righe[0], pool));
const base = ({ e, m, s, o }) => ({ e, m, s, o });

test("la gamba presa da una sezione ha partita, mercato, scelta e quota giusti", () => {
  assert.deepEqual(base(leg(FAV)), { e: "Inter - Lecce", m: "1X2", s: "Inter", o: 1.42 });
  assert.deepEqual(base(leg(SEGNO)), { e: "Inter - Lecce", m: "1X2", s: "Inter", o: 1.42 });
  assert.deepEqual(base(leg(OVER)), { e: "Inter - Lecce", m: "Over/Under", s: "Over 1.5", o: 1.2 });
  assert.deepEqual(base(leg(PL)), { e: "Inter - Lecce", m: "1X2", s: "Inter", o: 0 });
  assert.deepEqual(base(leg(VOL)), { e: "A - B", m: "Handicap set", s: "B -1.5 set", o: 0 });
  assert.deepEqual(base(leg(ALT)), { e: "Jazz - Suns", m: "Totale punti", s: "Under 243.5", o: 0 });
  assert.deepEqual(base(leg(CAND)), { e: "Inter - Lecce", m: "1X2", s: "Inter", o: 1.45 });
});

test("la gamba porta probabilita', orario, sport e lega", () => {
  const g = leg(FAV);
  assert.deepEqual([g.p, g.q, g.sp, g.l], [71, "2026-11-28 18:00", "Calcio", "Serie A"]);
});

test("la stessa scelta presa da una sezione o dal costruttore e' la stessa gamba, con i valori del pool", () => {
  const pool = buildPool([FAV, SEGNO, PL]);
  assert.ok(sameLeg(leg(FAV), leg(SEGNO)));
  assert.equal(leg(PL, pool).o, 1.42); // la quota manca nella sezione ma c'e' nel pool
  assert.ok(sameLeg(leg(PL, pool), gambaDa(pool[0])));
});

test("una riga non riconosciuta usa le colonne generiche", () => {
  const s = sec("nuova", "calcio", ["Date", "Home", "Away", "Pick", "Q.Bet365"], ["2026-11-28 18:00", "A", "B", "X", "3.1"]);
  assert.deepEqual(base(leg(s)), { e: "A - B", m: "Titolo sezione", s: "X", o: 3.1 });
  assert.equal(legFromRow("t", ["date", "game", "market", "pick"], ["2026-11-28 12:00", "A - B", "M", "A"]).e, "A - B");
});

test("sameLeg: stessa scelta in giorni diversi non e' la stessa gamba", () => {
  const a = { e: "A - B", m: "1X2", s: "A", o: 1, q: "2026-11-28 20:00" };
  assert.ok(!sameLeg(a, { ...a, q: "2026-11-29 20:00" }));
  assert.ok(sameLeg(a, { e: "A - B", m: "1X2", s: "A", o: 2 }));
});

test("riepilogo: quota, probabilita' combinata, valore e vincita; null dove manca un dato", () => {
  const r = riepilogo([{ e: "A", o: 1.5, p: 80 }, { e: "B", o: 2, p: 50 }], 10);
  assert.deepEqual([r.quota, r.prob, r.valore, r.vincita, r.utile], [3, 40, 20, 30, 20]);
  const m = riepilogo([{ e: "A", o: 1.5, p: 80 }, { e: "B", o: 0 }], 10);
  assert.deepEqual([m.quota, m.prob, m.valore, m.vincita, m.senzaQuota, m.senzaProb], [null, null, null, null, 1, 1]);
  assert.equal(riepilogo([], 10).quota, null);
  // due scelte sulla stessa partita sono correlate: la probabilita' non si moltiplica
  assert.equal(riepilogo([{ e: "A", o: 1.5, p: 80 }, { e: "A", o: 2, p: 50 }]).prob, null);
  assert.equal(riepilogo([{ e: "A", o: 1.5, p: 80, q: "2026-11-28 18:00" }, { e: "A", o: 2, p: 50 }]).doppie, true);
  assert.equal(riepilogo([{ e: "A", o: 1.5, p: 80, q: "2026-11-28 18:00" }, { e: "A", o: 2, p: 50, q: "2026-11-29 18:00" }]).doppie, false);
});

test("filtri xG: senza dato la scelta e' esclusa e il filtro e' descritto", () => {
  const pool = [{ partita: "A", m_xgh: 1.8, m_xga: 0.6, prob: 1 }, { partita: "B", m_xgh: null, m_xga: null, prob: 1 }, { partita: "C", m_xgh: 1.1, m_xga: 1.4, prob: 1 }];
  const con = (p) => applyFilters(pool, { ...defaultFilters(), ...p }).map((r) => r.partita);
  assert.deepEqual(con({ xghMin: "1,5" }), ["A"]);
  assert.deepEqual(con({ xgaMin: "1" }), ["C"]);
  assert.deepEqual(descrizioneFiltri({ ...defaultFilters(), xghMin: "1.5" })[0], { testo: "xG casa da 1,5", togli: { xghMin: "" } });
});

test("una scelta in multipla resta visibile; le altre della stessa partita si nascondono", () => {
  const pool = [{ partita: "A", mercato: "1X2", selezione: "1", prob: 60 }, { partita: "A", mercato: "1X2", selezione: "X", prob: 20 }, { partita: "B", mercato: "1X2", selezione: "1", prob: 50 }];
  const out = applyFilters(pool, defaultFilters(), [{ e: "A", m: "1X2", s: "1" }]);
  assert.deepEqual(out.map((r) => r.partita + r.selezione), ["A1", "B1"]);
});

test("migliorePerPartita sceglie per criterio, non per ordine di visualizzazione", () => {
  const rows = [{ ref: "a", selezione: "x", prob: 60, quota: 2, valore: 20 }, { ref: "a", selezione: "y", prob: 80, quota: 1.2, valore: -4 }, { ref: "b", selezione: "z", prob: null, quota: null, valore: null }];
  assert.deepEqual(migliorePerPartita(rows, "prob").map((r) => r.selezione), ["y", "z"]);
  assert.deepEqual(migliorePerPartita(rows, "valore").map((r) => r.selezione), ["x", "z"]);
});

test("la fiducia si ordina per livello, non in ordine alfabetico", () => {
  const rows = ["MEDIA", "ALTA", "BASSA", ""].map((x, i) => ({ riga: [x], i }));
  assert.deepEqual(sortRows(rows, 0, "asc").map((r) => r.riga[0]), ["BASSA", "MEDIA", "ALTA", ""]);
  assert.deepEqual(sortRows(rows, 0, "desc").map((r) => r.riga[0]), ["ALTA", "MEDIA", "BASSA", ""]);
});

test("probabilita' con il %, valore con il segno", () => {
  assert.deepEqual(formatCell("Finale %", "71"), { text: "71%", cls: "num prob" });
  assert.deepEqual(formatCell("O2.5", "60.25"), { text: "60,3%", cls: "num prob" });
  assert.deepEqual(formatCell("Valore %", "4.5"), { text: "+4,5%", cls: "num pos" });
  assert.deepEqual(formatCell("Valore %", "-4"), { text: "-4%", cls: "num neg" });
  assert.deepEqual(formatCell("Valore %", ""), { text: "", cls: "testo" });
});

test("statoDati: fresco solo se il feed e' di oggi", () => {
  const now = new Date(2026, 10, 28, 12, 0);
  const f = (g, d) => statoDati({ generato: g, giorni: [d] }, now);
  assert.deepEqual(f("2026-11-28 08:10:00", "2026-11-28"), { vecchio: false, testo: "Aggiornato oggi alle 08:10" });
  assert.deepEqual(f("2026-11-27 08:10:00", "2026-11-27"), { vecchio: true, testo: "Dati di ieri, ore 08:10" });
  assert.deepEqual(f("2026-11-20 08:10:00", "2026-11-20"), { vecchio: true, testo: "Dati del 20/11, ore 08:10" });
  assert.deepEqual(statoDati(null, now), { vecchio: true, testo: "In attesa della VM" });
});

test("nomeGiorno usa la data vera, non la posizione nel feed", () => {
  const now = new Date(2026, 10, 28, 12, 0);
  assert.deepEqual(["2026-11-28", "2026-11-29", "2026-11-27", "2026-12-03"].map((d) => nomeGiorno(d, now)), ["Oggi", "Domani", "Ieri", "03/12"]);
});

test("BankBet: una gamba sola e' una singola con mercato e scelta; la multipla porta sport e probabilita'", () => {
  const now = new Date(2026, 10, 28);
  const g = { e: "Inter - Lecce", m: "1X2", s: "Inter", o: 1.42, p: 71, sp: "Calcio", l: "Serie A", q: "2026-11-29 18:00" };
  const s = slipParams([g], now);
  assert.deepEqual([s.ev, s.mkt, s.sel, s.odds, s.prob, s.sport, s.comp, s.date, s.legs], ["Inter - Lecce", "1X2", "Inter", "1.42", "71", "Calcio", "Serie A", "2026-11-29", ""]);
  const m = slipParams([g, { ...g, e: "Roma - Como", o: 2, p: 50 }], now);
  assert.deepEqual([m.sport, m.prob, m.odds], ["Calcio", "35.5", "2.84"]);
  assert.deepEqual(JSON.parse(m.legs)[0], { e: "Inter - Lecce", m: "1X2", s: "Inter", o: 1.42 });
  assert.equal(MAX_GAMBE, 20);
});

test("la bolletta salvata tiene anche probabilita', orario, sport, origine e puntata", () => {
  const g = { e: "A - B", m: "1X2", s: "A", o: 1.4, p: 70, q: "2026-11-28 18:00", sp: "Calcio", l: "Serie A", f: ["Segno 1"], boh: 1 };
  const b = nuovaBolletta([g], "x", new Date(2026, 10, 28), "id", 5);
  assert.deepEqual(b.gambe[0], { e: "A - B", m: "1X2", s: "A", o: 1.4, p: 70, q: "2026-11-28 18:00", sp: "Calcio", l: "Serie A", f: ["Segno 1"] });
  assert.equal(b.puntata, 5);
  assert.deepEqual(gambaPulita({ e: "A", m: "M", s: "", o: "x" }), { e: "A", m: "M", s: "", o: 0 });
});

test("il valore si calcola quando la sezione non lo da' ma quota e probabilita' ci sono", () => {
  const r = buildPool([OVER]).find((x) => x.selezione === "Over 1.5");
  assert.equal(r.valore, 2);
  assert.equal(buildPool([OVER]).find((x) => x.selezione === "Over 2.5").valore, null);
  assert.equal(buildPool([FAV])[0].valore, 0.8); // quello della VM resta
});

test("importo accetta le forme italiane e rifiuta il resto", () => {
  assert.deepEqual(["10", "10,50", "10 €", "€ 7.5", "1.250,00", 5].map(importo), [10, 10.5, 10, 7.5, 1250, 5]);
  assert.deepEqual(["", "0", "-3", "abc", null, undefined].map(importo), [null, null, null, null, null, null]);
});

test("la puntata arriva nel link di BankBet, per singole e multiple; senza puntata il parametro manca", () => {
  const g = { e: "A - B", m: "1X2", s: "A", o: 1.5 }, now = new Date(2026, 10, 28);
  const q = (legs, p) => new URLSearchParams(buildUrl(slipParams(legs, now, p)).split("#new?")[1]).get("stake");
  assert.equal(q([g], "10,50"), "10.50");
  assert.equal(q([g, { ...g, e: "C - D" }], "10 €"), "10.00");
  assert.equal(q([g], ""), null);
});

test("prime contro ultime: probabilita', quota e valore della riga anche se la partita non e' in Favorita", () => {
  const s = sec("calcio_prime_ultime", "calcio", ["Date", "League", "Home", "H Rk", "Away", "A Rk", "Segno", "Finale %", "Q.Bet365", "Valore %"],
    ["2026-12-29 20:45", "Championship", "Watford", "20", "Wolves", "2", "2", "58.4", "1.57", "-8.3"]);
  const [r] = buildPool([s]);
  assert.deepEqual([r.selezione, r.prob, r.quota, r.valore, r.fonti.length], ["Wolves", 58.4, 1.57, -8.3, 1]);
  assert.equal(buildPool([PL])[0].prob, null); // VM non aggiornata: nessuna colonna, nessun errore
  assert.equal(buildPool([PL, FAV])[0].prob, 71);
});
