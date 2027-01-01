import test from "node:test";
import assert from "node:assert/strict";
import { magliaSvg, magliaValida, magliaVuota, MODELLI, COLLI, DISEGNI, MAX_SPONSOR } from "../js/maglia.js";
import { impostaMiei, scegliLogo, mioEsatto, chiaveMio, salvaMio, leggiMiei, FILE_MIEI } from "../js/loghi.js";

const maglia = magliaVuota("volley"), img = "data:image/webp;base64,AAAA";

test("maglia: una ricetta rovinata torna a valori conosciuti e niente passa nel disegno", () => {
  const s = magliaValida({ modello: "constructor", disegno: "x", c1: 'red"/><script>', sigla: "abcdef", sponsor: "x".repeat(40), collo: "polo" }, "basket");
  assert.equal(s.modello, "canotta");
  assert.equal(s.collo, "v"); // la canotta non ha il collo polo
  assert.equal(s.c1, "#ffffff");
  assert.equal(s.sigla, "ABC");
  assert.equal(s.sponsor.length, MAX_SPONSOR);
  const svg = magliaSvg({ ...maglia, sponsor: "<b>&\"" });
  assert.ok(!svg.includes("<b>") && svg.includes("&#60;b&#62;&#38;&#34;"));
});
test("maglia: ogni modello, collo e disegno dà un disegno completo", () => {
  for (const modello of Object.keys(MODELLI)) for (const collo of Object.keys(COLLI)) for (const disegno of Object.keys(DISEGNI)) assert.doesNotMatch(magliaSvg({ ...maglia, modello, collo, disegno, sigla: "10", sponsor: "Banca" }), /undefined|NaN|null/);
});
test("maglia: sponsor e numero non si sovrappongono, e si può scegliere chi sta sopra", () => {
  const y = (dove) => [...magliaSvg({ ...maglia, sigla: "10", sponsor: "Banca", dove }).matchAll(/<text x="50" y="(\d+)"/g)].map((m) => Number(m[1]));
  const [n1, s1] = y("petto"), [n2, s2] = y("sotto");
  assert.ok(n1 - s1 >= 20 && s2 - n2 >= 12);
});

const dati = { calcio: { "arsenal|premier league": 5, arsenal: 6 }, volley: { trento: 0 } };
test("loghi miei: vincono su quelli del foglio, valgono anche nelle coppe ma non per un omonimo", () => {
  impostaMiei({ [chiaveMio("volley", "Padova", "SuperLega")]: { maglia }, [chiaveMio("calcio", "Arsenal", "Primera")]: { img }, "volley|rotto|x": { img: "javascript:1" } });
  assert.ok(scegliLogo("volley", "PADOVA", "🇮🇹 SuperLega (IT)", dati).mio.maglia);
  assert.ok(scegliLogo("volley", "Padova", "CEV Cup", dati).mio);
  assert.ok(scegliLogo("volley", "Padova Women", "Serie A1", dati).mio);
  assert.equal(mioEsatto("volley", "Padova", "CEV Cup"), null);
  assert.equal(scegliLogo("calcio", "Padova", "Serie B", dati), null);
  assert.deepEqual(scegliLogo("calcio", "Arsenal", "Premier League", dati), { club: 5 });
  assert.ok(scegliLogo("calcio", "Arsenal", "Primera", dati).mio);
  assert.equal(scegliLogo("volley", "Rotto", "x", dati), null);
  impostaMiei(null);
  assert.deepEqual(scegliLogo("volley", "Trento Women", "", dati), { club: 0 });
  assert.equal(scegliLogo("volley", "Padova", "SuperLega", dati), null);
});
test("loghi miei: si salva tenendo gli altri, si toglie, e una lettura partita prima non li copre", async () => {
  let file = { altro: { img } };
  const repo = { getJson: async (p) => { assert.equal(p, FILE_MIEI); return file && { data: file }; }, modificaJson: async (p, fn) => { file = fn(file); return file; } };
  const k = chiaveMio("volley", "Padova", "SuperLega"), vecchia = leggiMiei(repo);
  await salvaMio(repo, k, { maglia });
  assert.equal(await vecchia, null);
  assert.deepEqual(Object.keys(await leggiMiei(repo)), ["altro", k]);
  await salvaMio(repo, k, undefined);
  assert.deepEqual(Object.keys(file), ["altro"]);
  file = null;
  assert.deepEqual(await leggiMiei(repo), {});
  impostaMiei(null);
});
