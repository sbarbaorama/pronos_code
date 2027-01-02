import test from "node:test";
import assert from "node:assert/strict";
import { scelteDi, lineeDi, esitiLinee, daGiocare, progettoTennis, conTennis } from "../js/tennis.js";
import { torneoDi } from "../js/tennis/tornei.js";
import { graduatoria, commento, meglioDi, storico, tinta } from "../js/tennis/calc.js";
import { partita, scheda } from "../js/tennis/pagine.js";
import { archivio, perTipologia, inFila } from "../js/archivio.js";
import { indiceEsiti, esitoGamba } from "../js/storico.js";
import { gambaDa } from "../js/builder.js";
import { slipParams } from "../js/bankbet.js";

const inizio = Date.parse("2027-01-02T17:30:00Z") / 1000;
const g = (nome, pos) => ({ nome, scheda: nome, pos, mod: pos, id: nome[0], naz: "USA", eta: 22, alt: 180, ultime: [{ g: "2026-12-30", contro: "Ana Rossi", torneo: "Brisbane", sup: "Hard", set: "6-2 6-4", v: true }], num: null, forza: { T: 2000, Hard: 2100 }, serie: 2 });
const p = { id: "7", tour: "WTA", torneo: "United Cup Women", sup: "Hard", set: 3, inizio, p: .8412, quota: 1.15, ora: { quota: 1.1333, contro: 6, mercato: .84 }, gioca: g("Coco Gauff", 4), contro: g("Yulia <b>Putintseva", 61), scontri: { vinti: 3, persi: 1, ultimi: [] }, motivi: { forza: 20, riposo: -4 },
  tot: { set: [[2.5, .29]], game: [[18.5, .6], [19.5, .5], [20.5, .4]], scelte: { set: [2.5, "u", .71], game: [18.5, "o", .6] } } };
const riga = { id: "1", inizio: inizio - 86400, tour: "ATP", torneo: "ATP Brisbane", sup: "Hard", gioca: "Jannik Sinner", contro: "Ben Shelton", p: .8, quota: 1.2, esito: "vinto", punti: "6-4 7-6", set: [2.5, "u", .68, "vinto"], game: [22.5, "u", .65, "perso"] };
const doc = { quote_ts: inizio - 3600, anno: 2026, partite: [p], archivio: { righe: [riga, { ...riga, id: "2", inizio: inizio - 60 * 86400, esito: "rimborsato", set: null, game: null }] } };

test("tennis: le tre scelte hanno il formato delle altre, la quota c'è solo per chi vince", () => {
  const s = scelteDi(p);
  assert.deepEqual(s.map((r) => [r.mercato, r.selezione, r.prob, r.quota]), [["Testa a testa", "Coco Gauff", 84.1, 1.133], ["Totale set", "Under 2.5 set", 71, null], ["Totale game", "Over 18.5 game", 60, null]]);
  assert.deepEqual([s[0].quando, s[0].lega], ["2027-01-02 18:30", "United Cup"]);
  assert.equal(scelteDi({ ...p, tot: null }).length, 1);
});

test("tennis: si giocano solo le partite non iniziate e con quote fresche", () => {
  assert.equal(daGiocare(doc, new Date((inizio - 60) * 1000)).length, 1);
  assert.equal(daGiocare(doc, new Date((inizio + 1) * 1000)).length, 0);
  assert.equal(daGiocare({ ...doc, quote_ts: inizio - 5 * 3600 }, new Date((inizio - 60) * 1000)).length, 0);
  assert.equal(daGiocare(doc, new Date((inizio - 60) * 1000), "ATP").length, 0);
  assert.deepEqual(daGiocare(null), []);
});

test("tennis: una multipla con un altro sport arriva a BankBet con lo sport di ogni gamba e la quota da scrivere a 0", () => {
  const legs = [...scelteDi(p).slice(0, 1), scelteDi({ ...p, gioca: g("Maria Sakkari", 30) })[1]].map(gambaDa), q = slipParams([...legs, { e: "Inter - Lecce", m: "1X2", s: "1", o: 1.3, sp: "Calcio" }]);
  assert.equal(q.sport, "Misto");
  assert.deepEqual(JSON.parse(q.legs).map((l) => [l.sp, l.s, l.o]), [["Tennis", "Coco Gauff", 1.133], ["Tennis", "Under 2.5 set", 0], ["Calcio", "1", 1.3]]);
  assert.equal(slipParams(legs.slice(0, 1)).sport, "Tennis");
});

test("tennis: in archivio una riga per partita con i set interi, e le bollette salvate trovano l'esito", () => {
  const d = conTennis({ progetti: {} }, doc, { da: "2026-12-15" }), a = archivio(d), [x] = a.partite;
  assert.equal(a.partite.length, 1);
  assert.deepEqual([x.sport, x.risultato, x.celle.map((c) => c.esito)], ["Tennis", "6-4 7-6", ["won", "won", "lost"]]);
  assert.deepEqual(perTipologia(inFila(a)).map((r) => [r.tipo, r.vinti]), [["Testa a testa", 1], ["Totale set", 1], ["Totale game", 0]]);
  assert.equal(esitoGamba({ e: "Jannik Sinner - Ben Shelton", m: "Totale game", s: "Under 22.5 game", q: "2027-01-01 18:30" }, indiceEsiti(d)), "lost");
  assert.equal(progettoTennis(doc, { mese: "2026-11" }).pronostici[0].scelte[0].esito, "void");
  const senza = { progetti: {} };
  assert.equal(conTennis(senza, null), senza);
});

test("tennis: targa del torneo", () => {
  const t = (x, c) => { const { nome, cat, paese } = torneoDi(x, c); return [nome, cat, paese]; };
  assert.deepEqual(t("WTA Brisbane", "WTA"), ["Brisbane", "500", "AUS"]);
  assert.deepEqual(t("ATP Doha", "ATP"), ["Doha", "500", "QAT"]);
  assert.deepEqual(t("ATP Bangkok Challenger", "ATP"), ["Bangkok", "CH", ""]);
  assert.deepEqual(t("Davis Cup QLS R1: SWE vs ARG", "ATP").slice(0, 2), ["Coppa Davis", "CUP"]);
  assert.deepEqual(t("ATP Finals", "ATP").slice(0, 2), ["ATP Finals", "FIN"]);
  assert.deepEqual(t("WTA Paese Nuovo", "WTA"), ["Paese Nuovo", "", ""]);
  assert.match(torneoDi("United Cup Women", "WTA").logo, /united-cup/);
});

test("tennis: le pagine si scrivono anche con dati mancanti e non lasciano passare HTML", () => {
  for (const s of ["confronto", "superfici", "forma", "precedenti"]) {
    const h = partita(p, s, 2026, "");
    assert.ok(h.includes("Gauff") && !h.includes("<b>Putintseva") && !/undefined|NaN/.test(h), s);
  }
  const h = scheda({ ...g("Coco Gauff", 4), uff: 4 }, "WTA", { d: null, anni: [], anno: 2026, periodo: "12", sup: "T", conta: "mag", errore: "manca" });
  assert.ok(h.includes("manca") && !/undefined|NaN/.test(h));
});

test("tennis: classifica ufficiale e del modello", () => {
  const l = [{ nome: "A", uff: 2, mod: 1, anno: {} }, { nome: "B", uff: 1, mod: 2, anno: {} }, { nome: "C", uff: null, mod: 3, anno: {} }];
  assert.deepEqual(graduatoria(l, "uff").map((x) => x.nome), ["B", "A"]);
  assert.deepEqual(graduatoria(l, "mod").map((x) => x.nome), ["A", "B", "C"]);
  assert.equal(meglioDi({}, "x", "12", "T", "ace"), null);
  assert.match(commento(p, 2026, inizio).perche, /Gauff all'84%/);
});

test("tennis: le linee di set e game, over e under, con la stessa chiave della scelta consigliata", () => {
  assert.deepEqual(lineeDi(p, "game", "u").map((r) => [r.selezione, r.prob]), [["Under 18.5 game", 40], ["Under 19.5 game", 50], ["Under 20.5 game", 60]]);
  const [set] = lineeDi(p, "set", "u"), { linea, ...resto } = set;
  assert.deepEqual([linea, resto], [2.5, scelteDi(p)[1]]);
  assert.deepEqual(lineeDi({ ...p, tot: null }, "game", "o"), []);
});

test("tennis: l'esito di una linea qualsiasi viene dal punteggio, solo a partita finita", () => {
  const e = (punti, s) => esitiLinee(punti).find((x) => x.selezione === s)?.esito;
  assert.deepEqual(["Over 22.5 game", "Over 23.5 game", "Under 2.5 set"].map((s) => e("6-4 7-6", s)), ["won", "lost", "won"]);
  assert.equal(e("0-6 6-3 6-7", "Over 2.5 set"), "won");
  for (const x of ["6-4 2-1", "6-4", "", null, "6-4 4-6"]) assert.deepEqual(esitiLinee(x), []);
  const indice = indiceEsiti(conTennis(null, doc, { linee: true })), gamba = (s) => esitoGamba({ e: "Jannik Sinner - Ben Shelton", m: "Totale game", s, q: progettoTennis(doc).pronostici[0].quando }, indice);
  assert.deepEqual([gamba("Over 20.5 game"), gamba("Under 22.5 game")], ["won", "lost"]);
});

test("tennis: il grafico della classifica ha la scala delle posizioni e tiene quella di prima nei mesi vuoti", () => {
  const g = storico([202203, [null, 12, 16, null, 27, 3]]);
  assert.deepEqual(g.punti, [[3, 12, true], [4, 16, true], [5, 16, false], [6, 27, true], [7, 3, true]]);
  assert.deepEqual(g.tacche.map(([v]) => v), [1, 5, 10, 15, 20, 25, 30]);
  assert.deepEqual([g.migliore, g.peggiore, g.ultimo, g.mesi, g.anni], [3, 27, 3, 12, [2022]]);
  assert.deepEqual(storico([202201, [1, 1]]).tacche.map(([v]) => v), [1, 2]);
  assert.ok(storico([202201, [480, 37]]).tacche.at(-1)[0] >= 480);
});

test("tennis: il colore della percentuale cambia alle soglie, sul numero che si legge", () => {
  assert.deepEqual([.1, .344, .345, .45, .55, .645, .9].map(tinta), ["t1", "t1", "t2", "t3", "t4", "t5", "t5"]);
});
