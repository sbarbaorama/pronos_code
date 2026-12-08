import test from "node:test";
import assert from "node:assert/strict";
import { parseClassifiche, parseClassificheGen, posizioniSquadre, aggiungiPosizioni } from "../js/classifiche.js";
import { chiaveAlias } from "../js/alias.js";
import { buildPool } from "../js/builder.js";

const COL = ["Paese", "Lega", "Pos", "Squadra", "Pt", "G", "V", "N", "P", "GF", "GS", "DR",
  "Casa G", "Casa V", "Casa N", "Casa P", "Casa GF", "Casa GS", "Fuori G", "Fuori V", "Fuori N", "Fuori P", "Fuori GF", "Fuori GS", "Forma"];
const riga = (paese, lega, pos, sq) => [paese, lega, String(pos), sq, ...Array(21).fill("0"), ""];
const CALCIO = parseClassifiche({ colonne: COL, righe: [riga("Italy", "Serie A", 1, "Inter"), riga("Italy", "Serie A", 2, "Lecce"), riga("Austria", "Bundesliga", 1, "Inter")] });
const VCOL = ["Paese", "Lega", "Pos", "Squadra"];
const VOLLEY = parseClassificheGen({ colonne: VCOL, righe: [["Italy", "SuperLega", "1", "Trento"], ["Italy", "SuperLega", "2", "Modena"], ["Poland", "PlusLiga", "3", "Trento"]] });
const extra = { volley: VOLLEY.mappa };
const A = (...c) => new Map(c);

test("alias calcio: nome diverso risolto con la squadra di classifica", () => {
  const alias = A([chiaveAlias("calcio", "Serie A", "Inter FC"), { lega: "Serie A", squadra: "Inter" }]);
  assert.deepEqual(posizioniSquadre("calcio", CALCIO.mappa, {}, "Serie A", "Inter FC", "Lecce", alias), [1, 2]);
  assert.deepEqual(posizioniSquadre("calcio", CALCIO.mappa, {}, "Serie A", "Inter FC", "Lecce"), [null, 2]);
});

test("alias null vince sul nome diretto: nessuna classifica", () => {
  const alias = A([chiaveAlias("calcio", "Serie A", "Inter"), null]);
  assert.deepEqual(posizioniSquadre("calcio", CALCIO.mappa, {}, "Serie A", "Inter", "Lecce", alias), [null, 2]);
});

test("alias con lega vuota vale per ogni lega", () => {
  const alias = A([chiaveAlias("calcio", "", "Inter FC"), { lega: "Bundesliga", squadra: "Inter" }]);
  assert.deepEqual(posizioniSquadre("calcio", CALCIO.mappa, {}, "Qualunque", "Inter FC", "Lecce", alias)[0], 1);
});

test("alias volley risolve un nome ambiguo tra leghe", () => {
  // campionato con un nome che non compare tra le classifiche: Trento e' in due leghe, serve l'alias
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "Serie A1", "Trento", "Modena"), [null, 2]);
  const alias = A([chiaveAlias("volley", "Serie A1", "Trento"), { lega: "SuperLega", squadra: "Trento" }]);
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "Serie A1", "Trento", "Modena", alias), [1, 2]);
  // con il nome del campionato giusto basta la classifica di quel campionato
  assert.deepEqual(posizioniSquadre("volley", new Map(), extra, "🇮🇹 SuperLega (IT)", "Trento", "Modena"), [1, 2]);
});

test("aggiungiPosizioni e buildPool rispettano l'alias", () => {
  const alias = A([chiaveAlias("calcio", "Serie A", "Inter FC"), { lega: "Serie A", squadra: "Inter" }]);
  const sec = { id: "calcio_favorita", sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Favorita", "Q.Bet365"],
    righe: [["2026-11-29 15:00", "Serie A", "Inter FC", "Lecce", "Inter FC", "1.30"]] };
  const col = aggiungiPosizioni(sec, CALCIO.mappa, {}, alias);
  assert.deepEqual(col.righe[0].slice(4, 6), ["1", "2"]);
  const pool = buildPool([sec], CALCIO.mappa, {}, alias);
  assert.deepEqual([pool[0].posC, pool[0].posO], [1, 2]);
});

import { squadreSenzaPosizione } from "../js/classifiche.js";
import { caricaAlias, salvaAlias } from "../js/alias.js";
import { Repo } from "../js/repo.js";

const FAV = (righe) => ({ id: "calcio_favorita", sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Favorita", "Q.Bet365"], righe });
const VOL = (righe) => ({ id: "volley_giocate", sport: "volley", colonne: ["Date", "Lega", "Partita"], righe });

test("squadreSenzaPosizione elenca una volta le squadre non risolte e salta quelle risolte da alias", () => {
  const secs = [FAV([["d", "Serie A", "Inter FC", "Lecce", "", ""], ["d", "Serie A", "Inter FC", "Roma", "", ""]]),
    VOL([["d", "Serie A1", "Trento - Verona"]]), { id: "classifiche", sport: "calcio", colonne: [], righe: [] }];
  const lista = squadreSenzaPosizione(secs, CALCIO.mappa, extra);
  assert.deepEqual(lista.map((x) => `${x.sport}|${x.lega}|${x.squadra}`), ["calcio|Serie A|Inter FC", "calcio|Serie A|Roma", "volley|Serie A1|Trento", "volley|Serie A1|Verona"]);
  const alias = A([chiaveAlias("calcio", "Serie A", "Inter FC"), { lega: "Serie A", squadra: "Inter" }], [chiaveAlias("calcio", "Serie A", "Roma"), null]);
  assert.deepEqual(squadreSenzaPosizione(secs, CALCIO.mappa, extra, alias).map((x) => x.squadra), ["Trento", "Verona"]);
});

// repo finto: un solo file in memoria
function repoFinto(iniziale) {
  const st = { file: iniziale ?? null, sha: iniziale ? "s1" : null, put: [] };
  const f = async (url, opt = {}) => {
    if (opt.method === "PUT") {
      const b = JSON.parse(opt.body); st.put.push(b); st.file = Buffer.from(b.content, "base64").toString(); st.sha = "s" + (st.put.length + 1);
      return { ok: true, status: 200, json: async () => ({ content: { sha: st.sha } }) };
    }
    if (st.file === null) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => ({ content: Buffer.from(st.file).toString("base64"), sha: st.sha }) };
  };
  return { st, repo: new Repo({ owner: "o", repo: "r", token: "t" }, f) };
}

test("caricaAlias: file assente = mappa vuota; presente = Map", async () => {
  assert.equal((await caricaAlias(repoFinto().repo)).size, 0);
  const { repo } = repoFinto(JSON.stringify({ "calcio|serie a|roma": null }));
  assert.equal((await caricaAlias(repo)).get("calcio|serie a|roma"), null);
});

test("salvaAlias crea il file, usa lo sha letto, aggiunge e rimuove", async () => {
  const { st, repo } = repoFinto();
  let m = await salvaAlias(repo, "volley|superlega|verona", { lega: "SuperLega", squadra: "Verona Volley" });
  assert.equal(st.put[0].sha, undefined);
  assert.deepEqual(m.get("volley|superlega|verona"), { lega: "SuperLega", squadra: "Verona Volley" });
  m = await salvaAlias(repo, "calcio||roma", null);
  assert.equal(st.put[1].sha, "s2");
  assert.equal(m.size, 2);
  m = await salvaAlias(repo, "volley|superlega|verona", undefined);
  assert.deepEqual([...m.keys()], ["calcio||roma"]);
  assert.deepEqual(Object.keys(JSON.parse(st.file)), ["calcio||roma"]);
});

import { ordinaLeghe } from "../js/classifiche.js";

test("ordinaLeghe: per paese in ordine alfabetico, paese vuoto in fondo, poi per lega", () => {
  const l = [{ paese: "Spain", lega: "LaLiga" }, { paese: "", lega: "Altra" }, { paese: "Italy", lega: "Serie B" }, { paese: "Austria", lega: "Bundesliga" }, { paese: "Italy", lega: "Serie A" }];
  assert.deepEqual(ordinaLeghe(l).map((x) => x.lega), ["Bundesliga", "Serie A", "Serie B", "LaLiga", "Altra"]);
  assert.equal(l[0].lega, "LaLiga"); // non modifica l'originale
});

import { pulisciLega } from "../js/alias.js";

test("pulisciLega toglie bandiera e sigla paese dal nome del campionato", () => {
  assert.equal(pulisciLega("🇮🇹 Serie A (IT)"), "Serie A");
  assert.equal(pulisciLega("🏴 Premier League (ENG)"), "Premier League");
  assert.equal(pulisciLega("Pro League (SA)"), "Pro League");
  assert.equal(pulisciLega("2. Liga"), "2. Liga");
  assert.equal(pulisciLega("Serie A2 (IT)"), "Serie A2");
});

test("le posizioni si trovano anche con il campionato decorato da bandiera e sigla", () => {
  assert.deepEqual(posizioniSquadre("calcio", CALCIO.mappa, {}, "🇮🇹 Serie A (IT)", "Inter", "Lecce"), [1, 2]);
  const alias = A([chiaveAlias("calcio", "Serie A", "Inter FC"), { lega: "Serie A", squadra: "Inter" }]);
  assert.equal(posizioniSquadre("calcio", CALCIO.mappa, {}, "🇮🇹 Serie A (IT)", "Inter FC", "Lecce", alias)[0], 1);
});
