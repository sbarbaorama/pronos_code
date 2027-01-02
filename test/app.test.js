import test from "node:test";
import assert from "node:assert/strict";
import { totalOdds, legFromRow, toggleLeg } from "../js/slip.js";
import { buildUrl, quote, slipParams } from "../js/bankbet.js";
import { Repo, b64decode, b64encode } from "../js/repo.js";

test("totalOdds moltiplica le quote e arrotonda a 3 decimali", () => {
  assert.equal(totalOdds([{ o: 1.25 }, { o: "1,40" }, { o: 1.3 }]), 2.275);
});

test("totalOdds e' null se manca una quota o la lista e' vuota", () => {
  assert.equal(totalOdds([]), null);
  assert.equal(totalOdds([{ o: 1.5 }, { o: 0 }]), null);
  assert.equal(totalOdds([{ o: 1.5 }, { o: "" }]), null);
});

test("legFromRow riconosce le colonne italiane e inglesi", () => {
  const it = legFromRow("Quote basse", ["Data", "Casa", "Ospite", "Pick", "Quota"], ["x", "Inter", "Lecce", "1", "1.22"]);
  assert.deepEqual(it, { e: "Inter - Lecce", m: "Quote basse", s: "1", o: 1.22 });
  const en = legFromRow("Basket", ["date", "home_team", "away_team", "favorite_team"], ["d", "Lakers", "Celtics", "Lakers"]);
  assert.deepEqual(en, { e: "Lakers - Celtics", m: "Basket", s: "Lakers", o: 0 });
});

test("toggleLeg aggiunge e poi toglie la stessa gamba", () => {
  const g = { e: "A - B", m: "M", s: "1", o: 1.2 };
  const uno = toggleLeg([], g);
  assert.equal(uno.length, 1);
  assert.equal(toggleLeg(uno, { ...g }).length, 0);
});

test("quote come urllib.parse.quote", () => {
  assert.equal(quote("a b/c'd(e)"), "a%20b/c%27d%28e%29");
});

test("buildUrl toglie i parametri vuoti e usa #new?", () => {
  const u = buildUrl({ src: "pronos", odds: "", ev: "Inter - Lecce" });
  assert.equal(u, "https://sbarbaorama.github.io/bankbet/#new?src=pronos&ev=Inter%20-%20Lecce");
});

test("slipParams: quota totale e legs in JSON compatto", () => {
  const legs = [{ e: "A - B", m: "Quote basse", s: "1", o: 1.25 }, { e: "C - D", m: "Over", s: "O1.5", o: 1.2 }];
  const p = slipParams(legs, new Date(2026, 10, 27));
  assert.equal(p.odds, "1.50");
  assert.equal(p.date, "2026-11-27");
  assert.equal(p.ev, "Multipla 27/11 (2 eventi)");
  assert.deepEqual(JSON.parse(p.legs)[1], { e: "C - D", m: "Over", s: "O1.5", o: 1.2 });
});

test("slipParams: senza quota di una gamba odds resta vuoto", () => {
  const p = slipParams([{ e: "A - B", m: "M", s: "1", o: 0 }], new Date(2026, 10, 27));
  assert.equal(p.odds, "");
  assert.match(p.note, /quota da inserire/);
});

test("base64 con accenti e simboli", () => {
  const t = "Perugia – Città «1» €";
  assert.equal(b64decode(b64encode(t)), t);
});

function finto(risposte) {
  const chiamate = [];
  const f = async (url, opt = {}) => {
    chiamate.push({ url, opt });
    const r = risposte.shift();
    return { ok: r.status < 400, status: r.status, json: async () => r.body };
  };
  return { f, chiamate };
}

test("getJson legge il file e lo sha; 404 = null", async () => {
  const { f, chiamate } = finto([
    { status: 200, body: { content: b64encode('{"a":1}'), sha: "s1" } },
    { status: 404, body: {} },
  ]);
  const repo = new Repo({ owner: "u", repo: "r", token: "t" }, f);
  assert.deepEqual(await repo.getJson("sezioni.json"), { data: { a: 1 }, sha: "s1" });
  assert.equal(await repo.getJson("nuovo.json"), null);
  assert.match(chiamate[0].url, /repos\/u\/r\/contents\/sezioni\.json\?ref=main/);
  assert.equal(chiamate[0].opt.headers.Authorization, "Bearer t");
});

test("getJson solleva con errore GitHub", async () => {
  const { f } = finto([{ status: 401, body: {} }]);
  await assert.rejects(new Repo({ owner: "u", repo: "r", token: "x" }, f).getJson("a.json"), /GitHub 401/);
});

test("newRequest scrive richieste/<id>.json in attesa", async () => {
  const { f, chiamate } = finto([{ status: 201, body: { content: { sha: "n1" } } }]);
  const repo = new Repo({ owner: "u", repo: "r", token: "t" }, f);
  const req = await repo.newRequest("calcio", "  inter ", new Date("2026-11-27T08:30:00Z"));
  assert.equal(req.stato, "in_attesa");
  assert.equal(req.testo, "inter");
  assert.equal(chiamate[0].opt.method, "PUT");
  assert.match(chiamate[0].url, new RegExp(`contents/richieste/${req.id}\\.json`));
  assert.equal(JSON.parse(b64decode(JSON.parse(chiamate[0].opt.body).content)).sport, "calcio");
});

test("ready richiede utente, repository e token", () => {
  assert.equal(new Repo({ owner: "u", repo: "r", token: "" }).ready, false);
  assert.equal(new Repo({ owner: "u", repo: "r", token: "t" }).ready, true);
});

test("getJson legge anche i file oltre 1 MB (content vuoto: si rilegge in formato raw)", async () => {
  const chiamate = [];
  const f = async (url, opt = {}) => {
    chiamate.push(opt.headers?.Accept);
    if (chiamate.length === 1) return { ok: true, status: 200, json: async () => ({ content: "", encoding: "none", sha: "big" }) };
    return { ok: true, status: 200, text: async () => '{"grande":true}' };
  };
  const repo = new Repo({ owner: "u", repo: "r", token: "t" }, f);
  assert.deepEqual(await repo.getJson("pronostici.json"), { data: { grande: true }, sha: "big" });
  assert.match(chiamate[1], /raw/);
});

test("legFromRow legge le righe delle sezioni Candidate: partita, mercato e scelta", () => {
  const col = ["Data", "Lega", "Partita", "Mercato", "Selezione", "Quota", "Prob %"];
  const leg = legFromRow("Calcio: candidate per le bollette", col, ["2026-11-28 15:00", "Serie A", "Inter - Genoa", "Over/Under", "Over 1.5", "1.30", "80.0"]);
  assert.deepEqual(leg, { e: "Inter - Genoa", m: "Over/Under", s: "Over 1.5", o: 1.3 });
  const senzaQuota = legFromRow("x", col, ["d", "L", "A - B", "Testa a testa", "Perugia", "", "93"]);
  assert.equal(senzaQuota.o, 0);
});
