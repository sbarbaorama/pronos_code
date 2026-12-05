import test from "node:test";
import assert from "node:assert/strict";
import { abbina, abbinaTutte, parole } from "../js/abbina.js";
import { parseClassificheGen, posizioniSquadre } from "../js/classifiche.js";
import { chiaveAlias } from "../js/alias.js";

const COL = ["Paese", "Lega", "Pos", "Squadra"];
const R = (paese, lega, pos, squadra) => [paese, lega, String(pos), squadra];
const { leghe, mappa } = parseClassificheGen({ colonne: COL, righe: [
  R("Germany", "1. Bundesliga Women", 1, "VfB Suhl Lotto Thüringen Women"), R("Germany", "1. Bundesliga Women", 2, "Dresdner SC Women"),
  R("Germany", "1. Bundesliga Women", 3, "Ladies in Black Aachen"), R("Germany", "1. Bundesliga", 1, "VfB Friedrichshafen"),
  R("Europe", "Champions League Women", 4, "Dresdner SC Women"),
  R("Turkey", "Sultanlar Ligi Women", 5, "Kuzeyboru Gençlik Spor Women"), R("Turkey", "1. Ligi Women", 2, "Kuzey Boru Genclik 2 Women"),
  R("Poland", "PlusLiga", 6, "LUK Lublin"), R("Poland", "TAURON Liga Women", 3, "Budowlani Łódź Women"),
  R("Czech Republic", "Extraliga", 1, "VK Jihostroj České Budějovice"), R("Czech Republic", "Extraliga", 2, "VK Lvi Praha"), R("Czech Republic", "Extraliga", 3, "Praha Volley"),
] });
const a = (lega, squadra) => abbina(leghe, lega, squadra);

test("parole: minuscole, senza accenti e punteggiatura, W = Women", () => {
  assert.deepEqual(parole("Budowlani Łódź W"), ["budowlani", "lodz", "women"]);
  assert.deepEqual(parole("Chieri ’76 Volleyball"), ["chieri", "76", "volleyball"]);
});

test("sicuro: stesso campionato e una sola squadra con tutte le parole", () => {
  assert.deepEqual(a("Germany: 1. Bundesliga Women", "Suhl W"), { stato: "sicuro", lega: "1. Bundesliga Women", squadra: "VfB Suhl Lotto Thüringen Women" });
  assert.deepEqual(a("🇩🇪 1. Bundesliga Women (DE)", "Dresdner SC Women").squadra, "Dresdner SC Women"); // nome identico, campionato giusto
  assert.equal(a("Germany: 1. Bundesliga Women", "Aachen W").squadra, "Ladies in Black Aachen"); // genere dal campionato
  assert.equal(a("Germany: 1. Bundesliga", "Friedrichshafen").squadra, "VfB Friedrichshafen");
  assert.equal(a("Czech Republic: Extraliga", "Ceske Budejovice").squadra, "VK Jihostroj České Budějovice");
});

test("proposta: trovata solo in un altro campionato dello stesso paese", () => {
  assert.deepEqual(a("Poland: Tauron Liga", "Lublin"), { stato: "proposta", lega: "PlusLiga", squadra: "LUK Lublin" });
});

test("dubbio: nessuna squadra simile, piu' squadre possibili, o solo la squadra riserve", () => {
  assert.equal(a("Turkey: Sultanlar Ligi Women", "Kuzey Boru Genclik W").stato, "dubbio"); // la "2" e' la squadra riserve
  assert.match(a("Czech Republic: Extraliga", "Praha").motivo, /2 squadre possibili/);
  assert.equal(a("Germany: 1. Bundesliga", "Suhl").stato, "dubbio"); // uomini: Suhl e' solo nel femminile
});

test("senza: il campionato non ha classifica", () => {
  assert.deepEqual(a("Denmark: Volleyligaen", "Holte"), { stato: "senza", motivo: "campionato senza classifica" });
});

test("abbinaTutte separa sicuri, proposte e campionati senza classifica; gli scartati restano da fare a mano", () => {
  const m = [{ sport: "volley", lega: "Germany: 1. Bundesliga Women", squadra: "Suhl W" }, { sport: "volley", lega: "Poland: Tauron Liga", squadra: "Lublin" },
    { sport: "volley", lega: "Denmark: Volleyligaen", squadra: "Holte" }, { sport: "volley", lega: "Czech Republic: Extraliga", squadra: "Praha" }];
  const r = abbinaTutte(m, leghe);
  const k = chiaveAlias("volley", "Germany: 1. Bundesliga Women", "Suhl W");
  assert.deepEqual([...r.sicuri], [[k, { lega: "1. Bundesliga Women", squadra: "VfB Suhl Lotto Thüringen Women" }]]);
  assert.deepEqual(r.proposte.map((x) => x.squadra), ["Lublin"]);
  assert.deepEqual(r.senza.map((x) => x.squadra), ["Holte"]);
  const s = abbinaTutte(m, leghe, new Set([k]));
  assert.equal(s.sicuri.size, 0);
  assert.deepEqual(s.proposte.map((x) => x.squadra), ["Lublin"]);
  // con l'abbinamento la posizione si trova
  assert.deepEqual(posizioniSquadre("volley", new Map(), { volley: mappa }, "Germany: 1. Bundesliga Women", "Suhl W", "Dresdner SC W", r.sicuri), [1, null]);
});
