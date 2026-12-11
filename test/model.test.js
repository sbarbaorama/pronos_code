import test from "node:test";
import assert from "node:assert/strict";
import { buildSections, filterRows, toCsv, safeHtml, dateColumn, sortRows, formatCell, label, toggleHidden, defaultHidden, sortOptions, notaSezione } from "../js/model.js";

const feed = {
  giorni: ["2026-11-27", "2026-11-28"],
  sezioni: {
    calcio_over15: { titolo: "Over 1.5", sport: "calcio", colonne: ["Date", "Home", "Away"], righe: [["2026-11-27 18:00", "Inter", "Lecce"]], html: "over.html" },
    basket_favorite: { titolo: "Basket", sport: "basket", colonne: ["date", "home_team"], righe: [], html: null },
  },
};
const pron = {
  progetti: {
    totalcorner: { pronostici: [
      { id: "t1", progetto: "totalcorner", tipo: "singola", sport: "Calcio", quando: "2026-11-27T20:00", giorno: "2026-11-27", evento: "A - B", comp: "Serie A", info: "live",
        scelte: [{ etichetta: "Over 2.5", mercato: "Goal", selezione: "Over 2.5", quota: 1.8, prob: 60 }] },
      { id: "t0", progetto: "totalcorner", tipo: "singola", sport: "Calcio", quando: "2026-11-20T20:00", giorno: "2026-11-20", evento: "X - Y", comp: "Liga", scelte: [{ selezione: "1", quota: 1.5 }] },
    ] },
    betwin: { pronostici: [
      { id: "b1", progetto: "betwin", tipo: "bolletta", sport: "Calcio", quando: "2026-11-28T18:00", giorno: "2026-11-28", evento: "Bolletta prudente", comp: "3 selezioni",
        scelte: [{ etichetta: "Multipla ×3", mercato: "Multipla", selezione: "1 + 1 + X", quota: 3.1, prob: 30 }] },
      { id: "b2", progetto: "betwin", tipo: "singola", sport: "Calcio", quando: "2026-11-27T18:00", giorno: "2026-11-27", evento: "C - D", scelte: [{ selezione: "1", quota: 1.4 }] },
    ] },
  },
};

test("buildSections: sezioni del feed e bollette (solo oggi e domani), niente TotalCorner", () => {
  const s = buildSections(feed, pron);
  assert.deepEqual(s.map((x) => x.id), ["calcio_over15", "basket_favorite", "bollette"]);
  assert.equal(s.find((x) => x.id === "bollette").righe.length, 1);
  assert.equal(s.find((x) => x.id === "bollette").sport, "misto");
});

test("la bolletta senza dettaglio resta una sola gamba", () => {
  const b = buildSections(feed, pron).find((x) => x.id === "bollette");
  assert.deepEqual(b.colonne, ["Data", "Partita", "Lega", "Pronostico", "Quota", "Prob. %"]);
  assert.deepEqual(b.gambe[0], [{ e: "Bolletta prudente", m: "Multipla", s: "1 + 1 + X", o: 3.1 }]);
  assert.deepEqual(b.dettagli[0], []);
});

test("la bolletta con selezioni espone il dettaglio e una gamba per selezione", () => {
  const conSel = { progetti: { betwin: { pronostici: [{ ...pron.progetti.betwin.pronostici[0], selezioni: [
    { evento: "A - B", mercato: "Over/Under", selezione: "Over 1.5", quota: 1.17, quando: "2026-11-28T18:00", esito: null },
    { evento: "C - D", mercato: "Doppia chance", selezione: "1X", quota: 1.36, quando: "2026-11-28T20:00", esito: "won" },
  ] }] } } };
  const b = buildSections(feed, conSel).find((x) => x.id === "bollette");
  assert.deepEqual(b.gambe[0], [{ e: "A - B", m: "Over/Under", s: "Over 1.5", o: 1.17 }, { e: "C - D", m: "Doppia chance", s: "1X", o: 1.36 }]);
  assert.equal(b.dettagli[0].length, 2);
  assert.deepEqual(b.dettagli[0][1], { quando: "2026-11-28 20:00", evento: "C - D", mercato: "Doppia chance", selezione: "1X", quota: "1,36", esito: "won" });
});

test("senza feed né pronostici non ci sono sezioni", () => {
  assert.deepEqual(buildSections(null, null), []);
});

test("filterRows filtra per giorno e per testo", () => {
  const sec = buildSections(feed, pron)[0];
  assert.equal(filterRows(sec, { day: "2026-11-27", q: "" }).length, 1);
  assert.equal(filterRows(sec, { day: "2026-11-28", q: "" }).length, 0);
  assert.equal(filterRows(sec, { day: "", q: "lecce" }).length, 1);
  assert.equal(filterRows(sec, { day: "", q: "roma" }).length, 0);
});

test("dateColumn trova la colonna della data", () => {
  assert.equal(dateColumn(["Lega", "Data", "x"]), 1);
  assert.equal(dateColumn(["a", "b"]), -1);
});

test("toCsv mette tra virgolette virgole e apici", () => {
  assert.equal(toCsv(["a", "b"], [["x,y", 'say "hi"'], ["1", ""]]), 'a,b\n"x,y","say ""hi"""\n1,\n');
});

test("safeHtml tiene solo grassetto, corsivo e code", () => {
  assert.equal(safeHtml("<b>Inter</b> <script>x()</script> <i>1</i>\n"), "<b>Inter</b> &lt;script&gt;x()&lt;/script&gt; <i>1</i>\n");
});

const R = (v) => v.map((x, i) => ({ riga: x, i }));

test("sortRows ordina i numeri come numeri, vuoti sempre in fondo", () => {
  const rows = R([["a", "10"], ["b", "9.5"], ["c", ""], ["d", "100"]]);
  assert.deepEqual(sortRows(rows, 1, "asc").map((x) => x.riga[0]), ["b", "a", "d", "c"]);
  assert.deepEqual(sortRows(rows, 1, "desc").map((x) => x.riga[0]), ["d", "a", "b", "c"]);
});

test("sortRows ordina date e testi (senza maiuscole/accenti) e non modifica l'originale", () => {
  const rows = R([["2026-11-28 10:00", "Zeta"], ["2026-11-27 18:00", "àlfa"], ["2026-11-27 09:00", "Beta"]]);
  assert.deepEqual(sortRows(rows, 0, "asc").map((x) => x.i), [2, 1, 0]);
  assert.deepEqual(sortRows(rows, 1, "asc").map((x) => x.riga[1]), ["àlfa", "Beta", "Zeta"]);
  assert.equal(rows[0].i, 0);
});

test("sortRows senza colonna lascia l'ordine", () => {
  const rows = R([["b"], ["a"]]);
  assert.deepEqual(sortRows(rows, -1, "asc").map((x) => x.i), [0, 1]);
});

test("formatCell: date, quote, probabilita', fiducia e testo", () => {
  assert.deepEqual(formatCell("Date", "2026-11-27 18:00"), { text: "27/11 18:00", cls: "date" });
  assert.deepEqual(formatCell("Quota", "1.2"), { text: "1,20", cls: "num quota" });
  assert.deepEqual(formatCell("favorite_prob", "0.7"), { text: "70%", cls: "num prob" });
  assert.deepEqual(formatCell("Prob %", "68.25"), { text: "68,3%", cls: "num prob" });
  assert.deepEqual(formatCell("Fiducia", "alta"), { text: "ALTA", cls: "badge alta" });
  assert.deepEqual(formatCell("Home", "Inter"), { text: "Inter", cls: "forte squadra" });
  assert.deepEqual(formatCell("Segno", "1"), { text: "1", cls: "forte pick" });
  assert.deepEqual(formatCell("Nota", "xG da classifica"), { text: "xG da classifica", cls: "testo" });
  assert.deepEqual(formatCell("Quota", ""), { text: "", cls: "num quota" });
});

test("label rende leggibili i nomi delle colonne", () => {
  assert.equal(label("home_team"), "Casa");
  assert.equal(label("Away"), "Ospite");
  assert.equal(label("League"), "Lega");
  assert.equal(label("date"), "Data");
  assert.equal(label("alt_over_line"), "Alt over line");
  assert.equal(label("Prob %"), "Prob %");
});

test("toggleHidden nasconde e rimostra senza modificare l'elenco", () => {
  const a = ["Modo"];
  const b = toggleHidden(a, "Date");
  assert.deepEqual(b, ["Modo", "Date"]);
  assert.deepEqual(toggleHidden(b, "Modo"), ["Date"]);
  assert.deepEqual(a, ["Modo"]);
});

test("buildSections toglie i doppioni (stessa partita: vale l'ultima riga) e le sezioni dismesse", () => {
  const vecchio = { giorni: ["2026-11-28"], sezioni: {
    calcio_1x2: { titolo: "1X2", sport: "calcio", colonne: ["Date"], righe: [["2026-11-28 18:00"]], html: null },
    calcio_modello_book: { titolo: "Mercato", sport: "calcio", colonne: ["Date"], righe: [["2026-11-28 18:00"]], html: null },
    basket_favorite: { titolo: "Basket", sport: "basket", colonne: ["date", "home_team", "away_team", "favorite_team"], html: null, righe: [
      ["2026-11-28 03:30", "Utah", "Denver", "Denver"], ["2026-11-28 02:00", "Boston", "Atlanta", "Boston"],
      ["2026-11-28 03:30", "Utah", "Denver", "Utah"]] } } };
  const s = buildSections(vecchio, null);
  assert.deepEqual(s.map((x) => x.id), ["basket_favorite"]);
  assert.deepEqual(s[0].righe.map((r) => r[1] + ":" + r[3]), ["Utah:Utah", "Boston:Boston"]);
});

test("formatCell: classifica con verde per le prime e rosso per le ultime", () => {
  assert.deepEqual(formatCell("H Rk", "2"), { text: "2", cls: "num rk rk-alta" });
  assert.deepEqual(formatCell("A Rk", "4"), { text: "4", cls: "num rk rk-alta" });
  assert.deepEqual(formatCell("A Rk", "7"), { text: "7", cls: "num rk" });
  assert.deepEqual(formatCell("A Rk", "11"), { text: "11", cls: "num rk rk-bassa" });
  assert.deepEqual(formatCell("H Rk", ""), { text: "", cls: "num rk" });
});

test("formatCell: forma recente come sequenza di W, D, L", () => {
  assert.deepEqual(formatCell("H Form", "WLWDW"), { text: "WLWDW", cls: "forma" });
  assert.deepEqual(formatCell("A Form", "w-l d"), { text: "WLD", cls: "forma" });
  assert.deepEqual(formatCell("A Form", ""), { text: "", cls: "forma" });
});

test("formatCell: Goal e No Goal hanno colori diversi", () => {
  assert.deepEqual(formatCell("Pick", "Goal"), { text: "Goal", cls: "forte pick goal" });
  assert.deepEqual(formatCell("Pick", "No Goal"), { text: "No Goal", cls: "forte pick nogoal" });
  assert.deepEqual(formatCell("Pick", "Over 1.5"), { text: "Over 1.5", cls: "forte pick" });
});

test("defaultHidden nasconde le colonne tecniche solo nelle sezioni larghe e solo se esistono", () => {
  const cols = ["Date", "Home", "Away", "Segno", "Ens 1%", "Q1", "xG H", "Modo", "Fiducia"];
  assert.deepEqual(defaultHidden("calcio_favorita", cols), ["Ens 1%", "Q1", "xG H", "Modo"]);
  assert.deepEqual(defaultHidden("calcio_favorita", ["Date", "Home"]), []);
  assert.deepEqual(defaultHidden("sezione_sconosciuta", cols), []);
});

test("sortOptions offre l'ordine originale e due versi per ogni colonna visibile", () => {
  const cols = ["Date", "Home", "Prob %"];
  const o = sortOptions(cols, ["Home"]);
  assert.deepEqual(o.map((x) => x.value), ["-1", "0:asc", "0:desc", "2:asc", "2:desc"]);
  assert.equal(o[0].label, "Ordine originale");
  assert.equal(o[1].label, "Data ▲");
  assert.equal(o[4].label, "Prob % ▼");
});

test("notaSezione: la forma e' spiegata in prime contro ultime, il volley segnala le quote mancanti", () => {
  assert.equal(notaSezione("calcio_prime_ultime", "calcio"), "Il risultato dell'ultima partita giocata è quello più a sinistra.");
  assert.match(notaSezione("volley_giocate", "volley"), /quote/);
  assert.equal(notaSezione("calcio_favorita", "calcio"), "");
});

test("la colonna Selezione delle candidate e' evidenziata come pronostico", () => {
  assert.deepEqual(formatCell("Selezione", "Over 1.5"), { text: "Over 1.5", cls: "forte pick" });
});

test("Quota equa non e' una quota da evidenziare", () => {
  assert.deepEqual(formatCell("Quota equa", "1.22"), { text: "1,22", cls: "num" });
  assert.equal(formatCell("Quota", "1.22").cls, "num quota");
});

test("le colonne Pos. casa / Pos. ospite sono evidenziate come le posizioni in classifica", () => {
  assert.deepEqual(formatCell("Pos. casa", "3"), { text: "3", cls: "num rk rk-alta" });
  assert.deepEqual(formatCell("Pos. ospite", "15"), { text: "15", cls: "num rk rk-bassa" });
  assert.deepEqual(formatCell("Pos. ospite", ""), { text: "", cls: "num rk" });
});

test("nomeLega: bandiera al posto della sigla; sigla dove la bandiera manca o non si disegna", async () => {
  const { nomeLega } = await import("../js/model.js");
  assert.equal(nomeLega("🇵🇱 TAURON Liga Women (PL)"), "🇵🇱 TAURON Liga Women");
  assert.equal(nomeLega("🇧🇷 Serie A (BR)"), "🇧🇷 Serie A");
  assert.equal(nomeLega("🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League (ENG)"), "🇬🇧 Premier League (ENG)");
  // senza bandiera ma con la sigla (la pallavolo arriva cosi'): la bandiera si aggiunge dalla sigla
  assert.equal(nomeLega("Serie A (IT)"), "🇮🇹 Serie A");
  assert.equal(nomeLega("Divizia A1 Women (RO)"), "🇷🇴 Divizia A1 Women");
  assert.equal(nomeLega("Championship (SCO)"), "🇬🇧 Championship (SCO)");
  assert.equal(nomeLega("Serie A"), "Serie A");                 // nessuna sigla: resta com'e'
});

test("legaClassifica: bandiera dal paese delle classifiche", async () => {
  const { legaClassifica } = await import("../js/bandiere.js");
  assert.equal(legaClassifica({ paese: "Italy", lega: "Serie A" }), "🇮🇹 Serie A");
  assert.equal(legaClassifica({ paese: "Europe", lega: "CEV Champions League" }), "🇪🇺 CEV Champions League");
  assert.equal(legaClassifica({ paese: "", lega: "Lega X" }), "Lega X");
});

import { diCoppa, quanteCoppe } from "../js/model.js";
test("filtro Senza coppe: toglie le partite con «cup», «coppa»... nel nome della competizione", () => {
  const sec = { colonne: ["Date", "League", "Home"], righe: [
    ["2026-12-09 20:00", "🏴 FA Cup (ENG)", "Arsenal"], ["2026-12-09 18:00", "Serie A", "Inter"],
    ["2026-12-10 18:00", "🇪🇺 CEV Cup (EU)", "Kaposvar"], ["2026-12-10 20:00", "Coppa Italia", "Roma"]] };
  assert.deepEqual(filterRows(sec, { senzaCoppe: true }).map((x) => x.i), [1]);
  assert.deepEqual(filterRows(sec, { senzaCoppe: true, day: "2026-12-10" }).map((x) => x.i), []);
  assert.equal(filterRows(sec).length, 4);
  assert.equal(quanteCoppe(sec), 3);
  assert.equal(quanteCoppe(sec, "2026-12-09"), 1);
  assert.equal(quanteCoppe({ colonne: ["Data", "Partita"], righe: [] }), null);
  assert.equal(filterRows({ colonne: ["Data", "Partita"], righe: [["d", "A - B"]] }, { senzaCoppe: true }).length, 1); // senza campionato non filtra
  for (const l of ["Challenge Cup Women", "🇮🇹 Coppa Italia (IT)", "Supercoppa Italiana", "🇪🇸 Copa del Rey (ES)", "Copa Libertadores",
    "🇩🇪 DFB-Pokal (DE)", "ÖFB Pokal", "🇵🇹 Taça de Portugal (PT)", "Taca da Liga", "EuroCup"]) assert.ok(diCoppa(l), l);
  for (const l of ["Premier League", "Serie A", "Superliga", "UEFA Champions League", "Primeira Liga"]) assert.ok(!diCoppa(l), l);
});
