import test from "node:test";
import assert from "node:assert/strict";
import { contrasta, annota, partite } from "../js/consenso.js";
import { proponi } from "../js/auto.js";
import { esitoBolletta, esitoGamba, indiceEsiti, rendimento, fasce, conEsiti, riepilogoMie } from "../js/storico.js";
import { inPreferiti, commuta } from "../js/preferiti.js";

const S = (mercato, selezione, x = {}) => ({ ref: "calcio|2026-11-28|inter - lecce", partita: "Inter - Lecce", sport: "Calcio", lega: "Serie A", quando: "2026-11-28 18:00", giorno: "2026-11-28", mercato, selezione, fonti: ["A"], prob: 60, quota: 1.5, valore: 0, ...x });

test("contrasta: scelte incompatibili sulla stessa partita", () => {
  const c = (a, b) => contrasta(S(...a), S(...b));
  assert.ok(c(["1X2", "Inter"], ["1X2", "Lecce"]));
  assert.ok(c(["1X2", "Inter"], ["Doppia chance", "X2"]));
  assert.ok(!c(["1X2", "Inter"], ["Doppia chance", "1X"]));
  assert.ok(c(["Over/Under", "Over 2.5"], ["Over/Under", "Under 1.5"]));
  assert.ok(!c(["Over/Under", "Over 1.5"], ["Over/Under", "Under 3.5"]));
  assert.ok(c(["Goal/No Goal", "Goal"], ["Goal/No goal", "No Goal"]));
  assert.ok(c(["Testa a testa", "Inter"], ["Testa a testa", "Lecce"]));
  assert.ok(!c(["1X2", "Inter"], ["Over/Under", "Over 1.5"]));
  assert.ok(!contrasta(S("1X2", "Inter"), S("1X2", "Lecce", { ref: "altra" })));
});

test("annota mette consenso (sezioni d'accordo) e contrasti su ogni scelta", () => {
  const pool = annota([S("1X2", "Inter", { fonti: ["Segno 1", "Favorita multi-modello", "Candidate 10:30"] }), S("Doppia chance", "X2"), S("Over/Under", "Over 1.5")]);
  assert.equal(pool[0].consenso, 3);
  assert.deepEqual(pool[0].contrasti, ["Doppia chance: X2"]);
  assert.deepEqual(pool[2].contrasti, []);
});

test("partite raggruppa le scelte e le ordina per orario", () => {
  const p = partite([S("1X2", "Inter"), S("Over/Under", "Over 1.5", { prob: 80 }), S("1X2", "Roma", { ref: "z", partita: "Roma - Como", quando: "2026-11-28 12:00" })]);
  assert.deepEqual(p.map((x) => [x.partita, x.scelte.length]), [["Roma - Como", 1], ["Inter - Lecce", 2]]);
  assert.equal(p[1].scelte[0].selezione, "Over 1.5");
});

const POOL = Array.from({ length: 12 }, (_, i) => S("1X2", `T${i}`, { ref: `r${i}`, partita: `T${i} - U${i}`, quota: 1.2 + i * 0.05, prob: 85 - i * 3 }));

test("proponi: quota vicina all'obiettivo, numero di gambe giusto, una scelta per partita", () => {
  const out = proponi(POOL, { obiettivo: 3, gambe: 4, probMin: 50 });
  assert.equal(out.length, 3);
  for (const b of out) {
    assert.equal(b.scelte.length, 4);
    assert.equal(new Set(b.scelte.map((r) => r.ref)).size, 4);
    assert.equal(b.vicina, b.quota >= 2.7 && b.quota <= 3.45, `quota ${b.quota}`); // "vicina" dice il vero
  }
  assert.ok(out[0].vicina); // le altre usano i pronostici rimasti, con quote piu' alte: segnate come lontane
  const tuttiIPronostici = out.flatMap((b) => b.scelte);
  assert.equal(new Set(tuttiIPronostici).size, tuttiIPronostici.length); // nessun pronostico in due proposte
});

test("proponi con eventi liberi: proposte con numeri di eventi diversi, se vicine all'obiettivo", () => {
  // due scelte da 1,34 o tre da 1,22 portano a quota 1,8: con due eventi la probabilita' e' piu' alta, ma anche il 3 va proposto
  const p = (ref, quota, prob) => ({ ref, partita: ref, quota, prob, valore: null, contrasti: [] });
  const pool = [p("a", 1.34, 80), p("b", 1.34, 80), p("c", 1.22, 85), p("d", 1.22, 85), p("e", 1.22, 85), p("f", 1.34, 79), p("g", 1.34, 79)];
  const out = proponi(pool, { obiettivo: 1.8, gambe: 0, probMin: 50 });
  const n = out.map((b) => b.scelte.length);
  assert.ok(n.includes(2) && n.includes(3), String(n));
  assert.ok(out.every((b) => b.vicina));
  const usate = out.flatMap((b) => b.scelte); assert.equal(new Set(usate).size, usate.length); // nessun pronostico ripetuto
  assert.ok(proponi(pool, { obiettivo: 1.8, gambe: 2, probMin: 50 }).every((b) => b.scelte.length === 2));
});

test("proponi: rispetta probabilita' minima, quote mancanti, scelte in contrasto e casi impossibili", () => {
  assert.ok(proponi(POOL, { obiettivo: 2, gambe: 2, probMin: 70 }).every((b) => b.scelte.every((r) => r.prob >= 70)));
  assert.deepEqual(proponi(POOL.map((r) => ({ ...r, quota: null })), { obiettivo: 2, gambe: 2 }), []);
  assert.deepEqual(proponi(POOL.slice(0, 1), { obiettivo: 2, gambe: 2 }), []);
  const lontana = proponi(POOL, { obiettivo: 500, gambe: 2, probMin: 50 });
  assert.equal(lontana[0].vicina, false);
  assert.ok(proponi(POOL, { obiettivo: 3, gambe: 0, probMin: 50 }).length > 0); // 0 = numero libero
  assert.equal(proponi(POOL.map((r) => ({ ...r, contrasti: ["x"] })), { obiettivo: 2, gambe: 2, evitaContrasti: true }).length, 0);
});

test("proponi resta veloce con molte scelte", () => {
  const grande = Array.from({ length: 1500 }, (_, i) => S("1X2", `T${i}`, { ref: `r${i % 300}`, partita: `P${i % 300}`, quota: 1.1 + (i % 17) / 20, prob: 50 + (i % 45) }));
  const t = Date.now();
  assert.equal(proponi(grande, { obiettivo: 10, gambe: 0 }).length, 3);
  assert.ok(Date.now() - t < 1500);
});

const PRON = { progetti: {
  betwin: { rendimento: { 30: { pronostici: 10, chiusi: 8, centrati: 6, profitto: 1.2, roi: 15, serie: [1, 1.2] } }, pronostici: [
    { tipo: "singola", giorno: "2026-11-27", quando: "2026-11-27T18:00", evento: "Inter - Lecce", risultato: "2-0", scelte: [{ mercato: "1X2", selezione: "Inter", quota: 1.4, prob: 72, esito: "won" }] },
    { tipo: "singola", giorno: "2026-11-27", quando: "2026-11-27T18:00", evento: "Roma - Como", scelte: [{ mercato: "1X2", selezione: "Roma", quota: 1.4, prob: 75, esito: "lost" }] },
    { tipo: "bolletta", giorno: "2026-11-27", evento: "Bolletta", scelte: [{ prob: 30, esito: "won", quota: 3 }], selezioni: [{ evento: "Pisa - Bari", mercato: "Over/Under", selezione: "Over 1.5", quando: "2026-11-27T20:00", esito: "won" }] }] },
  totalcorner: { rendimento: { 30: { segnali: 5, scelte: { over: { etichetta: "Over 0.5", chiusi: 4, centrati: 3 } } } }, pronostici: [] },
  volleybet: null } };

test("rendimento: una riga per progetto, anche TotalCorner; progetti vuoti saltati", () => {
  const r = rendimento(PRON, "30");
  assert.deepEqual(r.map((x) => [x.nome, x.chiusi, x.centrati, x.roi]), [["Calcio (Betwin)", 8, 6, 15], ["TotalCorner live", 4, 3, null]]);
  assert.deepEqual(rendimento(null, "30"), []);
});

test("fasce: previsto contro reale, solo singole chiuse", () => {
  assert.deepEqual(fasce(PRON), [{ da: 70, a: 80, n: 2, centrati: 1, reale: 50, previsto: 73.5 }]);
});

test("gli esiti delle bollette salvate arrivano dai pronostici chiusi, con l'esito a mano che vince", () => {
  const idx = indiceEsiti(PRON);
  const g = (e, m, s, x = {}) => ({ e, m, s, o: 1.5, ...x });
  assert.equal(esitoGamba(g("inter - lecce", "1X2", "Inter", { q: "2026-11-27 18:00" }), idx), "won");
  assert.equal(esitoGamba(g("Inter - Lecce", "1X2", "Inter", { q: "2026-11-20 18:00" }), idx), null); // altra data
  assert.equal(esitoGamba(g("Pisa - Bari", "Over/Under", "Over 1.5", { q: "2026-11-27 20:00" }), idx), "won");
  assert.equal(esitoGamba(g("Inter - Lecce", "1X2", "Inter"), idx), null); // senza data non si indovina
  assert.equal(esitoGamba(g("Inter - Lecce", "1X2", "Inter", { x: "lost" }), idx), "lost");
  assert.equal(esitoBolletta(["won", "won"]), "won");
  assert.equal(esitoBolletta(["won", null, "lost"]), "lost");
  assert.equal(esitoBolletta(["won", null]), null);
  assert.equal(esitoBolletta(["won", "void"]), "won");
  assert.equal(esitoBolletta(["void"]), "void");
  assert.equal(esitoBolletta([]), null);
});

test("riepilogoMie: contano tutte le bollette salvate, inviate o no; gli eventi rimborsati valgono quota 1", () => {
  const b = (gambe, puntata, inviata = "x") => ({ gambe, quota: null, puntata, inviata });
  const l = conEsiti([b([{ e: "1", o: 2, x: "won" }, { e: "2", o: 1.5, x: "void" }], 10), b([{ e: "3", o: 3, x: "lost" }], 5), b([{ e: "4", o: 3 }], 5), b([{ e: "5", o: 3, x: "won" }], 5, null)], new Map());
  assert.deepEqual(riepilogoMie(l), { salvate: 4, inviate: 3, chiuse: 3, vinte: 2, perse: 1, aperte: 1, giocato: 20, utile: 15, roi: 75 });
});

test("preferiti: squadre e campionati, senza badare a maiuscole", () => {
  let p = commuta({ squadre: [], leghe: [] }, "squadre", "Inter");
  assert.ok(inPreferiti(p, S("1X2", "x", { partita: "INTER - Lecce" })));
  assert.ok(!inPreferiti(p, S("1X2", "x", { partita: "Interlaken - Lecce" })));
  p = commuta(p, "squadre", "inter");
  assert.ok(!inPreferiti(p, S("1X2", "x")));
  assert.ok(inPreferiti(commuta(p, "leghe", "serie a"), S("1X2", "x", { lega: "🇮🇹 Serie A (IT)" })));
});

import { leghePartite, legaDi, partitaDi, buildSections } from "../js/model.js";

test("il campionato di una selezione arriva dalle sezioni dello stesso giorno, anche con la partita gia' iniziata", () => {
  const m = leghePartite([
    { id: "calcio_goal", colonne: ["Date", "League", "Home", "Away"], righe: [["2026-11-28 18:00", "🇮🇹 Serie A (IT)", "Inter", "Lecce"]] },
    { id: "volley_giocate", colonne: ["giornata", "date", "league", "game"], righe: [["2026-11-28", "2026-11-28 14:00", "SuperLega", "Trento - Modena"]] },
    { id: "scelte", colonne: ["Sport", "Data", "Lega", "Partita"], righe: [["Calcio", "2026-11-29 15:00", "Liga", "Betis - Elche"]] },
    { id: "bollette", colonne: ["Data", "Partita", "Lega"], righe: [["2026-11-28", "Bolletta", "3 selezioni"]], gambe: [[]] }]);
  assert.equal(legaDi(m, { quando: "2026-11-28 18:00", evento: "inter - lecce" }), "🇮🇹 Serie A (IT)");
  assert.equal(legaDi(m, { quando: "2026-11-28T14:00", evento: "Trento - Modena" }), "SuperLega");
  assert.equal(legaDi(m, { quando: "2026-11-29 15:00", evento: "Betis - Elche" }), "Liga");
  assert.equal(legaDi(m, { quando: "2026-11-30 18:00", evento: "Inter - Lecce" }), "");
  assert.equal(legaDi(m, { quando: "2026-11-28", evento: "Bolletta" }), "");
  assert.equal(legaDi(m, { quando: "2026-11-28 03:00", evento: "X - Y", ref: "bb:espn-1" }), "NBA");
});

test("partitaDi: la selezione di una bolletta trova la sua partita", () => {
  const p = [{ ref: "a", partita: "Inter - Lecce", quando: "2026-11-28 18:00" }, { ref: "b", partita: "Inter - Lecce", quando: "2026-11-29 18:00" },
    { ref: "c", partita: "Barcelona - Real Madrid", quando: "2026-11-28 18:30" }, { ref: "d", partita: "Barcelona - Real Madrid", quando: "2026-11-28 21:00" }];
  assert.equal(partitaDi(p, { quando: "2026-11-28T18:15", evento: "inter - lecce" }).ref, "a");
  assert.equal(partitaDi(p, { quando: "2026-11-28 21:00", evento: "Barcelona - Real Madrid" }).ref, "d"); // calcio e basket lo stesso giorno
  assert.equal(partitaDi(p, { quando: "2026-11-28 20:00", evento: "Barcelona - Real Madrid" }), null);
  assert.equal(partitaDi(p, { quando: "2026-11-30 18:00", evento: "Inter - Lecce" }), null);
});

test("il dettaglio della bolletta conserva il riferimento della VM", () => {
  const s = buildSections({ giorni: [], sezioni: {} }, { progetti: { mista: { pronostici: [{ tipo: "bolletta", giorno: "2026-11-28", scelte: [{}], selezioni: [{ evento: "X - Y", ref: "bb:1" }] }] } } });
  assert.equal(s[0].dettagli[0][0].ref, "bb:1");
});

test("i contrasti contano solo tra scelte da 50% in su o senza probabilita'", () => {
  const c = (a, b) => annota([S("Over/Under", "Over 3.5", { prob: a }), S("Over/Under", "Under 2.5", { prob: b })]).map((r) => r.contrasti.length);
  assert.deepEqual(c(29, 55), [0, 0]);
  assert.deepEqual(c(49.9, 50), [0, 0]);
  assert.deepEqual(c(50, 50), [1, 1]);
  assert.deepEqual(c(null, 70), [1, 1]);
  assert.deepEqual(c(null, 30), [0, 0]);
});

import { consigliate } from "../js/auto.js";

test("consigliate: stessi criteri delle bollette, una per partita, dalla resa migliore", () => {
  const R = (ref, prob, quota, x = {}) => S("1X2", ref + prob, { ref, prob, quota, valore: Math.round((prob * quota - 100) * 10) / 10, contrasti: [], ...x });
  const pool = [R("a", 70, 1.5), R("a", 80, 1.4), R("b", 75, 1.5), R("c", 90, 1.05), R("d", 60, 2), R("e", 80, null), R("f", 80, 1.6, { contrasti: ["x"] })];
  const con = (o, n) => consigliate(pool, o, n).map((r) => r.selezione);
  assert.deepEqual(con({ probMin: 65 }), ["b75", "a80"]);                       // c ha valore negativo, d e' sotto il 65%, e senza quota, f in contrasto
  assert.deepEqual(con({ probMin: 65, evitaContrasti: false }), ["f80", "b75", "a80"]);
  assert.deepEqual(con({ probMin: 65, valoreMin: -10 }), ["b75", "a80", "c90"]); // chiesto dall'utente
  assert.deepEqual(con({ probMin: 65 }, 1), ["b75"]);
  assert.deepEqual(con({ probMin: 99 }), []);
});

test("le bollette usano le stesse scelte di consigliate quando le partite sono quelle", () => {
  const R = (ref, prob, quota) => S("1X2", ref, { ref, partita: ref, prob, quota, valore: 5, contrasti: [] });
  const pool = [R("a", 80, 1.4), R("b", 75, 1.5), R("c", 30, 4)];
  const b = proponi(pool, { obiettivo: 2.1, gambe: 2, probMin: 65 })[0];
  assert.deepEqual(b.scelte.map((r) => r.ref).sort(), consigliate(pool, { probMin: 65 }).map((r) => r.ref).sort());
});

test("proponi: un pronostico dominante va in una sola proposta; la stessa partita puo' tornare con un altro pronostico", () => {
  const R = (ref, sel, prob, quota) => S("1X2", sel, { ref, partita: ref, prob, quota, valore: 0, contrasti: [] });
  const pool = [R("star", "A", 95, 1.3), R("star", "B", 66, 1.6), R("x", "1", 80, 1.5), R("y", "1", 78, 1.55), R("z", "1", 76, 1.6), R("w", "1", 74, 1.65), R("v", "1", 72, 1.7)];
  const out = proponi(pool, { obiettivo: 2, gambe: 2, probMin: 65 });
  const chiavi = out.flatMap((b) => b.scelte.map((r) => `${r.ref}:${r.selezione}`));
  assert.equal(out.length, 3);
  assert.equal(chiavi.filter((k) => k === "star:A").length, 1);
  assert.equal(new Set(chiavi).size, chiavi.length);
  assert.deepEqual(proponi(pool.slice(0, 3), { obiettivo: 2, gambe: 2, probMin: 65 }).length, 1); // finite le scelte, meno proposte
});

import { simula, fasciaDi } from "../js/storico.js";
import { passa as passaStrategia, normalizza } from "../js/strategia.js";

test("simula: la strategia sui singoli chiusi, a 1 unita'; fasciaDi trova la fascia storica", () => {
  const pron = { progetti: { betwin: { pronostici: [
    { tipo: "singola", sport: "Calcio", scelte: [{ mercato: "1X2", selezione: "A", prob: 80, quota: 1.5, esito: "won" }] },
    { tipo: "singola", sport: "Calcio", scelte: [{ mercato: "1X2", selezione: "B", prob: 82, quota: 1.4, esito: "lost" }] },
    { tipo: "singola", sport: "Calcio", scelte: [{ mercato: "Over/Under", selezione: "Over 1.5", prob: 90, quota: 1.2, esito: "void" }] },
    { tipo: "singola", sport: "Calcio", scelte: [{ mercato: "1X2", selezione: "C", prob: 55, quota: 2, esito: "won" }] },
    { tipo: "singola", sport: "Pallavolo", scelte: [{ mercato: "Testa a testa", selezione: "D", prob: 90, quota: null, esito: "won" }] },
    { tipo: "bolletta", sport: "Calcio", scelte: [{ prob: 90, quota: 3, esito: "won" }] }] } } };
  const s = normalizza({ probMin: 75, valoreMin: null });
  assert.deepEqual(simula(pron, (r) => passaStrategia(r, s)), { pronostici: 3, chiusi: 2, centrati: 1, pct: 50, utile: -0.5, roi: -25 });
  assert.deepEqual(simula(pron, (r) => passaStrategia(r, normalizza({ probMin: 75, tipi: { Calcio: ["1X2"] }, valoreMin: null }))).pronostici, 2);
  const f = [{ da: 70, a: 80, n: 10 }, { da: 90, a: 100, n: 3 }];
  assert.deepEqual([fasciaDi(f, 75)?.da, fasciaDi(f, 100)?.da, fasciaDi(f, 85), fasciaDi(f, null)], [70, 90, null, null]);
});
