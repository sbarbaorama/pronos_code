import test from "node:test";
import assert from "node:assert/strict";
import { poolFromSection, defaultFilters, applyFilters, facets, legOf, stessaPartita } from "../js/builder.js";

const COLONNE = ["Sport", "Data", "Lega", "Partita", "Mercato", "Selezione", "Quota", "Prob %", "Quota equa",
  "Valore %", "Candidata", "Stato", "In bolletta", "Ref"];
const R = (sport, data, lega, partita, mercato, sel, quota, prob, equa, valore, cand, stato, inb, ref) =>
  [sport, data, lega, partita, mercato, sel, quota, prob, equa, valore, cand, stato, inb, ref];
const SEC = { colonne: COLONNE, righe: [
  R("Calcio", "2026-11-28 15:00", "Serie A", "Inter - Genoa", "Doppia chance", "1X", "1.20", "88.0", "1.14", "5.6", "Sì", "Ammessa", "", "bw:1"),
  R("Calcio", "2026-11-28 15:00", "Serie A", "Inter - Genoa", "Over/Under", "Over 1.5", "1.30", "80.0", "1.25", "4.0", "Sì", "Ammessa", "", "bw:1"),
  R("Calcio", "2026-11-28 20:45", "Liga", "Real - Betis", "Over/Under", "Over 1.5", "1.45", "72.0", "1.39", "4.4", "Sì", "quota fuori intervallo", "", "bw:2"),
  R("Calcio", "2026-11-29 18:00", "Liga", "Girona - Elche", "Doppia chance", "X2", "1.80", "55.0", "1.82", "-1.0", "No", "probabilità bassa", "", "bw:3"),
  R("Basket", "2026-11-29 01:00", "NBA", "Suns - Mavs", "Testa a testa", "Suns", "1.35", "74.0", "1.35", "-0.1", "Sì", "Ammessa", "", "bb:1"),
  R("Pallavolo", "2026-11-28 19:00", "Italia A1", "Perugia - Trento", "Testa a testa", "Perugia", "", "93.0", "1.08", "", "Sì", "Ammessa", "", "vb:1"),
] };
const pool = poolFromSection(SEC);
const nomi = (rows) => rows.map((r) => `${r.partita}|${r.selezione}`);

test("poolFromSection legge le colonne per nome e converte i numeri", () => {
  assert.equal(pool.length, 6);
  const r = pool[0];
  assert.deepEqual([r.sport, r.giorno, r.ora, r.lega, r.partita, r.mercato, r.selezione, r.quota, r.prob, r.equa, r.valore, r.candidata, r.stato, r.ref],
    ["Calcio", "2026-11-28", "15:00", "Serie A", "Inter - Genoa", "Doppia chance", "1X", 1.2, 88, 1.14, 5.6, true, "Ammessa", "bw:1"]);
  assert.equal(pool[5].quota, null);
  assert.equal(pool[5].valore, null);
  assert.equal(pool[3].candidata, false);
  assert.deepEqual(poolFromSection({ colonne: [], righe: [] }), []);
});

test("filtri su sport, giorno e fascia oraria", () => {
  const f = defaultFilters();
  assert.equal(applyFilters(pool, { ...f, sports: ["Basket"] }).length, 1);
  assert.equal(applyFilters(pool, { ...f, giorno: "2026-11-28" }).length, 4);
  assert.equal(applyFilters(pool, { ...f, giorno: "2026-11-28", da: "19:00" }).length, 2);
  assert.equal(applyFilters(pool, { ...f, giorno: "2026-11-28", a: "15:00" }).length, 2);
});

test("filtro campionato: contiene, senza maiuscole, piu' voci separate da virgola", () => {
  const f = defaultFilters();
  assert.equal(applyFilters(pool, { ...f, lega: "serie" }).length, 2);
  assert.equal(applyFilters(pool, { ...f, lega: "liga, nba" }).length, 3);
});

test("filtro quota: tra min e max; senza quota esclusa a meno di richiederla", () => {
  const f = defaultFilters();
  assert.deepEqual(nomi(applyFilters(pool, { ...f, quotaMin: "1.25", quotaMax: "1.40" })).sort(),
    ["Inter - Genoa|Over 1.5", "Suns - Mavs|Suns"].sort());
  const con = applyFilters(pool, { ...f, quotaMin: "1.00", senzaQuota: true });
  assert.ok(con.some((r) => r.quota === null));
  assert.ok(!applyFilters(pool, { ...f, quotaMin: "1.00" }).some((r) => r.quota === null));
  assert.equal(applyFilters(pool, { ...f, quotaMax: "1,30" }).length, 2);          // virgola italiana accettata
});

test("filtri probabilita', valore, mercato, selezione, stato e testo", () => {
  const f = defaultFilters();
  assert.equal(applyFilters(pool, { ...f, probMin: "80" }).length, 3);
  assert.equal(applyFilters(pool, { ...f, probMin: "70", probMax: "80" }).length, 3);
  assert.equal(applyFilters(pool, { ...f, valoreMin: "4" }).length, 3);
  assert.equal(applyFilters(pool, { ...f, mercati: ["Doppia chance"] }).length, 2);
  assert.equal(applyFilters(pool, { ...f, selezioni: ["Over 1.5"] }).length, 2);
  assert.equal(applyFilters(pool, { ...f, soloCandidate: true }).length, 5);
  assert.equal(applyFilters(pool, { ...f, soloAmmesse: true }).length, 4);
  assert.equal(applyFilters(pool, { ...f, q: "perugia" }).length, 1);
});

test("una scelta per partita: la piu' probabile", () => {
  const out = applyFilters(pool, { ...defaultFilters(), unaPerPartita: true });
  assert.equal(out.length, 5);
  assert.equal(out.find((r) => r.ref === "bw:1").selezione, "1X");
});

test("escludi le partite gia' nella multipla (di default)", () => {
  const legs = [{ e: "Inter - Genoa", m: "Over/Under", s: "Over 1.5", o: 1.3 }];
  assert.deepEqual(nomi(applyFilters(pool, defaultFilters(), legs)).filter((x) => x.startsWith("Inter")), ["Inter - Genoa|Over 1.5"]);
  assert.equal(applyFilters(pool, { ...defaultFilters(), escludiInMultipla: false }, legs).length, 6);
});

test("ordinamento: probabilita' decrescente di base, vuoti sempre in fondo", () => {
  const out = applyFilters(pool, defaultFilters());
  assert.deepEqual(out.map((r) => r.prob), [93, 88, 80, 74, 72, 55]);
  const perQuota = applyFilters(pool, { ...defaultFilters(), sort: { col: "quota", dir: "asc" } });
  assert.deepEqual(perQuota.map((r) => r.quota), [1.2, 1.3, 1.35, 1.45, 1.8, null]);
  const perValore = applyFilters(pool, { ...defaultFilters(), sort: { col: "valore", dir: "desc" } });
  assert.equal(perValore[perValore.length - 1].valore, null);
});

test("facets: campionati, mercati e selezioni con il numero di scelte, dal piu' frequente", () => {
  const f = facets(pool);
  assert.equal(f.leghe[0][1], 2);
  assert.deepEqual(f.leghe.find(([n]) => n === "Serie A"), ["Serie A", 2]);
  assert.deepEqual(f.leghe.map((x) => x[0]).sort(), ["Italia A1", "Liga", "NBA", "Serie A"]);
  assert.deepEqual(f.selezioni[0], ["Over 1.5", 2]);
  assert.ok(f.mercati.some(([m, n]) => m === "Doppia chance" && n === 2));
});

test("legOf costruisce la gamba della multipla; stessaPartita segnala i doppioni", () => {
  assert.deepEqual(legOf(pool[1]), { e: "Inter - Genoa", m: "Over/Under", s: "Over 1.5", o: 1.3 });
  assert.deepEqual(legOf(pool[5]), { e: "Perugia - Trento", m: "Testa a testa", s: "Perugia", o: 0 });
  const legs = [legOf(pool[0]), legOf(pool[1]), legOf(pool[2])];
  assert.deepEqual(stessaPartita(legs), ["Inter - Genoa"]);
  assert.deepEqual(stessaPartita([legOf(pool[0]), legOf(pool[2])]), []);
});

const SECPOS = { colonne: [...COLONNE, "Pos. casa", "Pos. ospite"], righe: [
  [...SEC.righe[0], "1", "17"], [...SEC.righe[2], "3", "4"], [...SEC.righe[3], "15", "18"], [...SEC.righe[4], "", ""],
] };
const poolPos = poolFromSection(SECPOS);

test("poolFromSection legge le posizioni in classifica, null se mancano", () => {
  assert.deepEqual(poolPos.map((r) => [r.posC, r.posO]), [[1, 17], [3, 4], [15, 18], [null, null]]);
  assert.deepEqual([pool[0].posC, pool[0].posO], [null, null]);
});

test("filtri posizione: entro la X-esima (<=) o dalla Y-esima in poi (>=), separati per casa e ospite", () => {
  const f = defaultFilters();
  assert.deepEqual(nomi(applyFilters(poolPos, { ...f, casaMax: "4" })), ["Inter - Genoa|1X", "Real - Betis|Over 1.5"]);
  assert.deepEqual(nomi(applyFilters(poolPos, { ...f, ospMin: "11" })), ["Inter - Genoa|1X", "Girona - Elche|X2"]);
  assert.deepEqual(nomi(applyFilters(poolPos, { ...f, casaMax: "4", ospMin: "11" })), ["Inter - Genoa|1X"]);
  assert.deepEqual(nomi(applyFilters(poolPos, { ...f, casaMin: "10", ospMin: "10" })), ["Girona - Elche|X2"]);
});

test("con un filtro di posizione attivo le scelte senza classifica restano fuori", () => {
  const f = defaultFilters();
  assert.equal(applyFilters(poolPos, f).length, 4);
  assert.equal(applyFilters(poolPos, { ...f, ospMax: "30" }).length, 3);
});
