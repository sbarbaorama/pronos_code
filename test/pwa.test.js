import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const sw = leggi("sw.js"), m = JSON.parse(leggi("manifest.webmanifest"));
const dimensione = (f) => { const b = readFileSync(new URL(`../${f}`, import.meta.url)); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test("manifest installabile: nome, avvio relativo, icone vere con la misura dichiarata e una maskable", () => {
  assert.ok(m.name && m.short_name && m.display === "standalone");
  assert.equal(m.start_url, "./");
  assert.equal(m.scope, "./");
  for (const i of m.icons) assert.equal(dimensione(i.src), i.sizes);
  assert.deepEqual(["192x192", "512x512"].filter((s) => !m.icons.some((i) => i.sizes === s && i.purpose === "any")), []);
  assert.ok(m.icons.some((i) => i.purpose === "maskable"));
});

test("ogni file della cache del service worker esiste", () => {
  for (const [, f] of sw.matchAll(/"([\w./-]+\.(?:js|css|png|html|webmanifest))"/g)) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `manca ${f}`);
});

// Esegue sw.js con un finto ambiente e torna i gestori degli eventi.
function avvia({ chiavi = [], rete }) {
  const eventi = {}, cancellate = [], salvati = new Map();
  const nome = (r) => (typeof r === "string" ? r : r.url);
  const c = { addAll: async () => {}, put: async (r, v) => { salvati.set(nome(r), v); }, match: async (r) => salvati.get(nome(r)) };
  const caches = { keys: async () => chiavi, delete: async (k) => { cancellate.push(k); }, open: async () => c };
  const self = { addEventListener: (n, f) => { eventi[n] = f; }, location: { origin: "https://x.github.io" }, skipWaiting() {}, clients: { claim() {} } };
  class Richiesta { constructor(u) { Object.assign(this, typeof u === "string" ? { url: u, method: "GET" } : u); } }
  new Function("self", "caches", "fetch", "Request", "Response", sw)(self, caches, rete, Richiesta, { error: () => "errore" });
  return { eventi, cancellate, salvati };
}

test("all'attivazione si cancellano solo le vecchie cache di questa app", async () => {
  const attuale = `pronos-code-${sw.match(/PREFISSO}(v[0-9]+)/)[1]}`;
  const { eventi, cancellate } = avvia({ chiavi: ["pronos-v26", "bankbet-v9", "pronos-code-v0", "pronos-code-dati", attuale] });
  let p;
  eventi.activate({ waitUntil: (x) => { p = x; } });
  await p;
  assert.deepEqual(cancellate, ["pronos-code-v0"]);
});

test("rete prima, cache se manca la rete; GitHub e le scritture non si toccano", async () => {
  let viva = true;
  const { eventi } = avvia({ rete: async () => { if (!viva) throw new TypeError("rete"); return { ok: true, clone: () => "copia" }; } });
  const chiedi = async (url, opt = {}) => { let p; eventi.fetch({ request: { url, method: "GET", ...opt }, respondWith: (x) => { p = x; } }); return p === undefined ? undefined : await p; };
  assert.equal((await chiedi("https://x.github.io/pronos_code/js/app.js")).ok, true);
  await chiedi("https://x.github.io/pronos_code/?vista=storico", { mode: "navigate" });
  await new Promise((r) => setTimeout(r, 5));
  viva = false;
  assert.equal(await chiedi("https://x.github.io/pronos_code/js/app.js"), "copia");
  assert.equal(await chiedi("https://x.github.io/pronos_code/?vista=oggi", { mode: "navigate" }), "copia");
  assert.equal(await chiedi("https://x.github.io/pronos_code/mai-visto.js"), "errore");
  assert.equal(await chiedi("https://api.github.com/repos"), undefined);
  assert.equal(await chiedi("https://x.github.io/x", { method: "PUT" }), undefined);
});

test("la cache dei dati ha lo stesso nome nell'app e nel service worker", () => {
  assert.match(leggi("js/cache.js"), /"pronos-code-dati"/);
});
