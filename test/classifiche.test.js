import test from "node:test";
import assert from "node:assert/strict";
import { parseClassifiche, tabella, posizioni, aggiungiPosizioni, rigaSquadraGen, nomiCambiati } from "../js/classifiche.js";

const COL = ["Paese", "Lega", "Pos", "Squadra", "Pt", "G", "V", "N", "P", "GF", "GS", "DR",
  "Casa G", "Casa V", "Casa N", "Casa P", "Casa GF", "Casa GS", "Fuori G", "Fuori V", "Fuori N", "Fuori P", "Fuori GF", "Fuori GS", "Forma"];
const SEC = { colonne: COL, righe: [
  ["Italy", "Serie A", "1", "Inter", "25", "10", "8", "1", "1", "22", "10", "12", "5", "4", "1", "0", "12", "4", "5", "4", "0", "1", "10", "6", "WWW"],
  ["Italy", "Serie A", "2", "Lecce", "20", "10", "6", "2", "2", "15", "12", "3", "5", "2", "1", "2", "6", "9", "5", "4", "1", "0", "9", "3", "WDL"],
  ["Austria", "Bundesliga", "1", "Inter", "9", "5", "3", "0", "2", "7", "4", "3", "3", "1", "0", "2", "3", "4", "2", "2", "0", "0", "4", "0", "LWW"],
] };

test("parseClassifiche raggruppa per paese e lega e legge i numeri", () => {
  const { leghe } = parseClassifiche(SEC);
  assert.deepEqual(leghe.map((l) => [l.paese, l.lega, l.righe.length]), [["Italy", "Serie A", 2], ["Austria", "Bundesliga", 1]]);
  assert.deepEqual(leghe[0].righe[1], { pos: 2, squadra: "Lecce", pt: 20, g: 10, v: 6, n: 2, p: 2, gf: 15, gs: 12, dr: 3,
    casa: { g: 5, v: 2, n: 1, p: 2, gf: 6, gs: 9 }, fuori: { g: 5, v: 4, n: 1, p: 0, gf: 9, gs: 3 }, forma: "WDL" });
});

test("tabella di casa e fuori ricalcola punti, differenza reti e posizione", () => {
  const { leghe } = parseClassifiche(SEC);
  const casa = tabella(leghe[0], "casa");
  assert.deepEqual(casa.map((r) => [r.pos, r.squadra, r.pt, r.dr]), [[1, "Inter", 13, 8], [2, "Lecce", 7, -3]]);
  const fuori = tabella(leghe[0], "fuori");
  assert.deepEqual(fuori.map((r) => [r.squadra, r.pt, r.v]), [["Inter", 12, 4], ["Lecce", 13, 4]].sort((a, b) => b[1] - a[1]));
  assert.equal(tabella(leghe[0], "totale")[0].squadra, "Inter");
});

test("posizioni cerca lega e squadre senza badare a maiuscole e distingue le leghe omonime", () => {
  const { mappa } = parseClassifiche(SEC);
  assert.deepEqual(posizioni(mappa, "serie a", "LECCE", "inter"), [2, 1]);
  assert.deepEqual(posizioni(mappa, "Serie A", "Milan", "Inter"), [null, 1]);
  assert.deepEqual(posizioni(mappa, "Mondiale", "Inter", "Lecce"), [null, null]);
});

test("aggiungiPosizioni aggiunge due colonne alle sezioni di calcio con Home/Away o Partita", () => {
  const { mappa } = parseClassifiche(SEC);
  const a = aggiungiPosizioni({ sport: "calcio", colonne: ["Date", "League", "Home", "Away"], righe: [["d", "Serie A", "Lecce", "Inter"]] }, mappa);
  assert.deepEqual(a.colonne, ["Date", "League", "Home", "Away", "Pos. casa", "Pos. ospite"]);
  assert.deepEqual(a.righe[0], ["d", "Serie A", "Lecce", "Inter", "2", "1"]);
  const b = aggiungiPosizioni({ sport: "calcio", colonne: ["Data", "Lega", "Partita"], righe: [["d", "Serie A", "Inter - Lecce"]] }, mappa);
  assert.deepEqual(b.righe[0].slice(3), ["1", "2"]);
  const c = aggiungiPosizioni({ sport: "calcio", colonne: ["Data", "Lega", "Casa", "Ospite"], righe: [["d", "Serie A", "Milan", "Inter"]] }, mappa);
  assert.deepEqual(c.righe[0].slice(4), ["", "1"]);
});

test("aggiungiPosizioni lascia stare basket, volley e le sezioni che hanno gia' le posizioni", () => {
  const { mappa } = parseClassifiche(SEC);
  const basket = { sport: "basket", colonne: ["league", "home_team", "away_team"], righe: [["NBA", "A", "B"]] };
  assert.equal(aggiungiPosizioni(basket, mappa), basket);
  const gia = { sport: "calcio", colonne: ["League", "Home", "H Rk", "Away", "A Rk"], righe: [] };
  assert.equal(aggiungiPosizioni(gia, mappa), gia);
});

test("aggiungiPosizioni funziona anche sulle sezioni miste (scelte): vuote per basket e volley", () => {
  const { mappa } = parseClassifiche(SEC);
  const s = { sport: "misto", colonne: ["Sport", "Data", "Lega", "Partita"], righe: [["Calcio", "d", "Serie A", "Inter - Lecce"], ["Basket", "d", "NBA", "A - B"]] };
  const out = aggiungiPosizioni(s, mappa);
  assert.deepEqual(out.righe.map((r) => r.slice(4)), [["1", "2"], ["", ""]]);
});

test("le colonne delle posizioni vanno subito dopo la partita, non in fondo", () => {
  const { mappa } = parseClassifiche(SEC);
  const o = aggiungiPosizioni({ sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Prob %"], righe: [["d", "Serie A", "Lecce", "Inter", "70"]] }, mappa);
  assert.deepEqual(o.colonne, ["Date", "League", "Home", "Away", "Pos. casa", "Pos. ospite", "Prob %"]);
  assert.deepEqual(o.righe[0], ["d", "Serie A", "Lecce", "Inter", "2", "1", "70"]);
});

test("parseClassifiche legge la data di aggiornamento di ogni campionato", () => {
  const col = [...COL, "Aggiornata"];
  const { leghe } = parseClassifiche({ colonne: col, righe: [[...SEC.righe[0], "2026-11-20"], [...SEC.righe[1], "2026-11-20"], [...SEC.righe[2], "2026-11-28"]] });
  assert.deepEqual(leghe.map((l) => l.aggiornata), ["2026-11-20", "2026-11-28"]);
  assert.equal(parseClassifiche(SEC).leghe[0].aggiornata, "");
});

import { parseClassificheGen, posizioniSquadre } from "../js/classifiche.js";

test("parseClassificheGen (NBA, pallavolo): una tabella per lega con le colonne del feed", () => {
  const sec = { colonne: ["Paese", "Lega", "Pos", "Squadra", "V", "P", "Forma", "Aggiornata"], righe: [
    ["USA", "NBA Est", "1", "Boston", "10", "2", "WWL", "2026-11-28"], ["USA", "NBA Est", "2", "Miami", "8", "4", "LWW", "2026-11-28"],
    ["USA", "NBA Ovest", "1", "Utah", "7", "5", "WWW", "2026-11-27"]] };
  const { leghe } = parseClassificheGen(sec);
  assert.deepEqual(leghe.map((l) => [l.id, l.paese, l.lega, l.aggiornata, l.righe.length]), [["USA|NBA Est", "USA", "NBA Est", "2026-11-28", 2], ["USA|NBA Ovest", "USA", "NBA Ovest", "2026-11-27", 1]]);
  assert.deepEqual(leghe[0].colonne, ["Pos", "Squadra", "V", "P", "Forma"]);
  assert.deepEqual(leghe[0].righe[1], ["2", "Miami", "8", "4", "LWW"]);
  assert.deepEqual(parseClassificheGen(undefined).leghe, []);
});

test("rigaSquadraGen: per la partita di campionato prende il campionato, non la coppa", () => {
  const sec = { colonne: ["Paese", "Lega", "Pos", "Squadra", "V", "P"], righe: [
    ["Europe", "Champions League Women", "15", "Budowlani Łódź Women", "0", "4"],
    ["Poland", "TAURON Liga Women", "3", "Budowlani Łódź Women", "9", "2"],
    ["Poland", "TAURON Liga Women", "4", "Chemik Police Women", "8", "3"]] };
  const { leghe } = parseClassificheGen(sec);
  const pos = (lega, sq, alias) => { const x = rigaSquadraGen(leghe, "volley", lega, sq, alias); return x && `${x.lega.lega} ${x.riga[0]}`; };
  assert.equal(pos("🇵🇱 TAURON Liga Women (PL)", "Budowlani Łódź Women"), "TAURON Liga Women 3");
  assert.equal(pos("Champions League Women", "Budowlani Łódź Women"), "Champions League Women 15");
  assert.equal(pos("Liga sconosciuta", "Chemik Police Women"), "TAURON Liga Women 4");
  const alias = new Map([["volley|tauron liga women|budowlani w", { lega: "TAURON Liga Women", squadra: "Budowlani Łódź Women" }]]);
  assert.equal(pos("TAURON Liga Women (PL)", "Budowlani W", alias), "TAURON Liga Women 3");
  assert.equal(pos("TAURON Liga Women", "Nessuna"), null);
});

test("rigaSquadraGen e posizioniSquadre: in coppa la classifica della coppa o nessuna, mai quella del campionato", () => {
  const sec = { colonne: ["Paese", "Lega", "Pos", "Squadra", "V", "P"], righe: [
    ["Europe", "CEV Champions League", "2", "Fino Kaposvar SE", "4", "2"],
    ["Europe", "Champions League Women", "15", "Budowlani Łódź Women", "0", "4"],
    ["Poland", "TAURON Liga Women", "3", "Budowlani Łódź Women", "9", "2"],
    ["Italy", "SuperLega", "2", "Cucine Lube Civitanova", "9", "2"],
    ["Netherlands", "Eredivisie", "2", "Lycurgus Groningen", "9", "2"]] };
  const { leghe, mappa } = parseClassificheGen(sec);
  const pos = (lega, sq) => { const x = rigaSquadraGen(leghe, "volley", lega, sq); return x && `${x.lega.lega} ${x.riga[0]}`; };
  assert.equal(pos("🇪🇺 CEV Champions League (EU)", "Cucine Lube Civitanova"), null); // non e' nella tabella della coppa
  assert.equal(pos("🇪🇺 CEV Cup (EU)", "Fino Kaposvar SE"), null); // CEV Cup non e' la Champions League
  assert.equal(pos("🇪🇺 CEV Cup (EU)", "Lycurgus Groningen"), null);
  assert.equal(pos("Europe: Champions League", "Fino Kaposvar SE"), "CEV Champions League 2"); // "CEV" e paese davanti non contano
  assert.equal(pos("Europe: Champions League", "Budowlani Łódź Women"), "Champions League Women 15");
  assert.equal(pos("Coppa Italia", "Cucine Lube Civitanova"), null);
  assert.equal(pos("🇮🇹 SuperLega (IT)", "Cucine Lube Civitanova"), "SuperLega 2");
  const extra = { volley: mappa };
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "🇪🇺 CEV Champions League (EU)", "Cucine Lube Civitanova", "Fino Kaposvar SE"), [null, 2]);
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "🇪🇺 CEV Cup (EU)", "Fino Kaposvar SE", "Lycurgus Groningen"), [null, null]);
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "Liga", "Cucine Lube Civitanova", "Lycurgus Groningen"), [2, 2]);
});

test("pallavolo a gironi: il girone vale come la competizione, anche per gli abbinamenti salvati", () => {
  const sec = { colonne: ["Paese", "Lega", "Pos", "Squadra", "V", "P"], righe: [
    ["Europe", "Champions League Women · Group B", "1", "Igor Gorgonzola Novara Women", "2", "0"],
    ["Europe", "Champions League Women · Group B", "3", "Rzeszow Women", "1", "1"],
    ["Europe", "Champions League Women · Migliori terze", "1", "Rzeszow Women (Group B)", "1", "1"],
    ["Europe", "CEV Champions League · CEV Champions League 26/27, Pool B", "3", "Perugia Volley", "1", "1"],
    ["Italy", "Serie A1 Women", "1", "Igor Gorgonzola Novara Women", "9", "1"]] };
  const { leghe, mappa } = parseClassificheGen(sec);
  const pos = (lega, sq, alias) => { const x = rigaSquadraGen(leghe, "volley", lega, sq, alias); return x && `${x.lega.lega} ${x.riga[0]}`; };
  // senza abbinamento: la partita di Champions trova la squadra nel suo girone, quella di campionato il campionato
  assert.equal(pos("Europe: Champions League Women", "Igor Gorgonzola Novara Women"), "Champions League Women · Group B 1");
  assert.equal(pos("🇮🇹 Serie A1 Women (IT)", "Igor Gorgonzola Novara Women"), "Serie A1 Women 1");
  // abbinamento salvato sulla vecchia tabella unica "Champions League Women"
  const vecchio = new Map([["volley|europe: champions league women|novara w", { lega: "Champions League Women", squadra: "Igor Gorgonzola Novara Women" }]]);
  assert.equal(pos("Europe: Champions League Women", "Novara W", vecchio), "Champions League Women · Group B 1");
  // abbinamento salvato sul girone di un'altra stagione
  const altra = new Map([["volley|europe: champions league|perugia", { lega: "CEV Champions League · CEV Champions League 25/26, Pool D", squadra: "Perugia Volley" }]]);
  assert.equal(pos("Europe: Champions League", "Perugia", altra), "CEV Champions League · CEV Champions League 26/27, Pool B 3");
  // la tabella delle migliori terze non conta come posizione
  assert.equal(pos("Europe: Champions League Women", "Rzeszow Women"), "Champions League Women · Group B 3");
  const extra = { volley: mappa };
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "Europe: Champions League Women", "Novara W", "Rzeszow Women", vecchio), [1, 3]);
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "Europe: Champions League", "Perugia", "X", altra), [3, null]);
});

test("campionato rinominato: il ripiego sul nome della squadra porta al campionato, mai a una coppa", () => {
  // caso vero del 26/12/2026: la PlusLiga ora si chiama TAURON Liga, ma la classifica porta ancora il nome vecchio
  const sec = { colonne: ["Paese", "Lega", "Pos", "Squadra", "V", "P"], righe: [
    ["Europe", "CEV Champions League · Pool D", "1", "Projekt Warszawa", "1", "0"],
    ["Europe", "CEV Cup", "7", "VK Rzeszów Resovia", "2", "1"],
    ["Europe", "CEV Cup", "9", "Solo Coppa", "1", "1"],
    ["Poland", "PlusLiga", "4", "Projekt Warszawa", "8", "4"],
    ["Poland", "PlusLiga", "5", "VK Rzeszów Resovia", "7", "5"],
    ["Poland", "TAURON Liga Women", "3", "Budowlani Łódź Women", "9", "2"]] };
  const { leghe, mappa } = parseClassificheGen(sec);
  const pos = (lega, sq) => { const x = rigaSquadraGen(leghe, "volley", lega, sq); return x && `${x.lega.lega} ${x.riga[0]}`; };
  assert.equal(pos("TAURON Liga (PL)", "Projekt Warszawa"), "PlusLiga 4");
  assert.equal(pos("🇵🇱 TAURON Liga (PL)", "VK Rzeszów Resovia"), "PlusLiga 5");
  assert.equal(pos("TAURON Liga (PL)", "Solo Coppa"), null);
  assert.equal(pos("🇪🇺 CEV Champions League (EU)", "Projekt Warszawa"), "CEV Champions League · Pool D 1"); // in coppa resta la coppa
  const p = (lega, c, o) => posizioniSquadre("volley", new Map(), { volley: mappa }, lega, c, o);
  assert.deepEqual(p("🇵🇱 TAURON Liga (PL)", "Projekt Warszawa", "VK Rzeszów Resovia"), [4, 5]);
  assert.deepEqual(p("🇵🇱 TAURON Liga (PL)", "Solo Coppa", "Projekt Warszawa"), [null, 4]);
  assert.deepEqual(p("Europe: Champions League", "Projekt Warszawa", "X"), [1, null]);
});

test("nomi cambiati dalla fonte: la VM dice quale riga della classifica e' (A1 greca -> Volley League)", () => {
  // caso vero del 2/1/2027: "Foinikas Syros" e' scritto "Foinikas Syroy" in classifica, e il campionato "A1"
  const sec = { sport: "volley", colonne: ["Paese", "Lega", "Pos", "Squadra"], righe: [["Greece", "A1", "10", "Foinikas Syroy"], ["Greece", "A1", "11", "PAOK"]],
    nomi: [["Volley League", "Foinikas Syros", "A1", "Foinikas Syroy"], ["Volley League", "PAOK", "A1", "PAOK"]] };
  const { leghe, mappa } = parseClassificheGen(sec), p = (alias) => posizioniSquadre("volley", new Map(), { volley: mappa }, "🇬🇷 Volley League (GR)", "PAOK", "Foinikas Syros", alias);
  assert.deepEqual(p(new Map()), [11, null]);
  assert.deepEqual(p(nomiCambiati(sec)), [11, 10]);
  assert.equal(rigaSquadraGen(leghe, "volley", "Volley League (GR)", "Foinikas Syros", nomiCambiati(sec)).riga[0], "10");
  assert.equal(nomiCambiati({ righe: [] }).size, 0); // VM non ancora aggiornata
});
