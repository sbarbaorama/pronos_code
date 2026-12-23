import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { Repo, messaggioErrore, etaRichiesta } from "../js/repo.js";

const cfg = { owner: "o", repo: "r", token: "t" };
const risposta = (status, body, etag) => ({ ok: status < 400 && status !== 304, status, headers: { get: (k) => (k.toLowerCase() === "etag" ? etag ?? null : null) }, json: async () => body });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");

test("la seconda lettura manda l'ETag; con 304 torna lo stesso oggetto", async () => {
  const visti = [];
  const coda = [risposta(200, { content: b64({ a: 1 }), sha: "s" }, 'W/"1"'), risposta(304, null), risposta(200, { content: b64({ a: 2 }), sha: "s2" }, 'W/"2"')];
  const repo = new Repo(cfg, async (u, o) => { visti.push(o.headers["If-None-Match"]); return coda.shift(); });
  const a = await repo.getJson("x.json"), b = await repo.getJson("x.json"), c = await repo.getJson("x.json");
  assert.deepEqual(visti, [undefined, 'W/"1"', 'W/"1"']);
  assert.equal(a, b);
  assert.equal(c.data.a, 2);
});

test("modificaJson riprova quando un altro dispositivo ha scritto nel frattempo", async () => {
  let file = { n: 1 }, sha = "s1", tentativi = 0;
  const repo = new Repo(cfg, async (u, o) => {
    if (o.method !== "PUT") return risposta(200, { content: b64(file), sha });
    if (++tentativi === 1) { file = { n: 5 }; sha = "s2"; return risposta(409, {}); }
    const b = JSON.parse(o.body);
    if (b.sha !== sha) return risposta(409, {});
    file = JSON.parse(Buffer.from(b.content, "base64").toString());
    return risposta(200, { content: { sha: "s3" } });
  });
  assert.deepEqual(await repo.modificaJson("x.json", (d) => ({ n: d.n + 1 }), "m"), { n: 6 });
  assert.deepEqual(file, { n: 6 });
});

test("modificaJson non riprova per sempre e non riprova sugli altri errori", async () => {
  let put = 0;
  const con = (status) => new Repo(cfg, async (u, o) => (o.method === "PUT" ? (put++, risposta(status, {})) : risposta(200, { content: b64({}), sha: "s" })));
  await assert.rejects(con(409).modificaJson("x", (d) => d, "m"), /GitHub 409/);
  assert.equal(put, 4);
  put = 0;
  await assert.rejects(con(403).modificaJson("x", (d) => d, "m"), /GitHub 403/);
  assert.equal(put, 1);
});

test("messaggioErrore spiega gli errori in italiano", () => {
  const e = (status) => messaggioErrore(Object.assign(new Error(`GitHub ${status}`), { status }));
  assert.match(e(401), /token/i);
  assert.match(e(403), /permess|limite/i);
  assert.match(e(404), /repository/i);
  assert.match(e(409), /dispositivo/i);
  assert.match(e(503), /GitHub/);
  assert.match(messaggioErrore(new TypeError("Failed to fetch")), /connessione/i);
});

test("etaRichiesta legge l'ora dall'id", () => {
  const t = Date.UTC(2026, 10, 28, 10);
  assert.equal(etaRichiesta(`${t.toString(36)}abcd`, t + 3600e3), 3600e3);
});

test("il service worker conosce tutti i file dell'app e non cancella i dati salvati", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const radice = new URL("../js/", import.meta.url);
  const elenco = (d, p) => readdirSync(new URL(d, radice)).flatMap((n) => (statSync(new URL(d + n, radice)).isDirectory() ? elenco(`${d}${n}/`, `${p}${n}/`) : [`${p}${n}`]));
  for (const f of elenco("./", "js/")) assert.ok(sw.includes(`"${f}"`), `manca ${f}`);
  assert.match(sw, /k !== DATI/);
});

test("getPronostici legge il file leggero; se la VM non lo pubblica ancora, quello intero", async () => {
  const { Repo, b64encode } = await import("../js/repo.js");
  const prova = async (file) => {
    const letti = [];
    const f = async (url) => {
      const n = url.split("/contents/")[1].split("?")[0];
      letti.push(n);
      return n in file ? { ok: true, status: 200, headers: new Map(), json: async () => ({ content: b64encode(JSON.stringify(file[n])), sha: "s" }) } : { ok: false, status: 404 };
    };
    const r = await new Repo({ owner: "u", repo: "r", token: "t" }, f).getPronostici();
    return [r?.data ?? null, letti];
  };
  assert.deepEqual(await prova({ "pronostici_leggero.json": { l: 1 }, "pronostici.json": { p: 1 } }), [{ l: 1 }, ["pronostici_leggero.json"]]);
  assert.deepEqual(await prova({ "pronostici.json": { p: 1 } }), [{ p: 1 }, ["pronostici_leggero.json", "pronostici.json"]]);
  assert.deepEqual((await prova({}))[0], null);
});
