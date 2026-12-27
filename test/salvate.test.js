import test from "node:test";
import assert from "node:assert/strict";
import { Repo } from "../js/repo.js";
import { nomeDefault, nomeBolletta, stessaBolletta, nuovaBolletta, caricaSalvate, salvaBolletta, eliminaBolletta, segnaInviata, statoBolletta, FILE_SALVATE } from "../js/salvate.js";

const GAMBE = [{ e: "Inter - Genoa", m: "Over/Under", s: "Over 1.5", o: 1.2, extra: "x" }, { e: "Roma - Milan", m: "1X2", s: "Roma", o: 1.5 }];
const NOW = new Date(2026, 10, 28, 17, 10);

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

test("nomeDefault: data e numero di gambe, singolare per una", () => {
  assert.equal(nomeDefault(GAMBE, NOW), "Multipla 28/11 · 2 eventi");
  assert.equal(nomeDefault(GAMBE.slice(0, 1), NOW), "Multipla 28/11 · 1 evento");
});

test("nuovaBolletta tiene solo e/m/s/o, calcola la quota e null se manca una quota", () => {
  const b = nuovaBolletta(GAMBE, "Mia", NOW, "id1");
  assert.deepEqual(b.gambe[0], { e: "Inter - Genoa", m: "Over/Under", s: "Over 1.5", o: 1.2 });
  assert.equal(b.quota, 1.8);
  assert.equal(b.nome, "Mia");
  assert.equal(b.inviata, null);
  assert.equal(nuovaBolletta([{ ...GAMBE[0], o: 0 }], "x", NOW, "id2").quota, null);
});

test("caricaSalvate: file assente = elenco vuoto", async () => {
  assert.deepEqual(await caricaSalvate(repoFinto().repo), []);
});

test("salvaBolletta crea il file, poi usa lo sha letto e conserva quelle di altri dispositivi", async () => {
  const { st, repo } = repoFinto();
  let l = await salvaBolletta(repo, nuovaBolletta(GAMBE, "A", NOW, "a"));
  assert.equal(st.put[0].sha, undefined);
  assert.deepEqual(l.map((b) => b.id), ["a"]);
  // un altro dispositivo aggiunge "x" nel frattempo
  const dati = JSON.parse(st.file); dati.bollette.push({ id: "x", nome: "Altra", gambe: [], quota: null, inviata: null }); st.file = JSON.stringify(dati); st.sha = "zz";
  l = await salvaBolletta(repo, nuovaBolletta(GAMBE, "B", NOW, "b"));
  assert.equal(st.put[1].sha, "zz");
  assert.deepEqual(l.map((b) => b.id), ["a", "x", "b"]);
  assert.equal(JSON.parse(st.file).versione, 1);
  assert.equal(FILE_SALVATE, "bollette_salvate.json");
});

test("eliminaBolletta e segnaInviata", async () => {
  const { repo } = repoFinto(JSON.stringify({ versione: 1, bollette: [nuovaBolletta(GAMBE, "A", NOW, "a"), nuovaBolletta(GAMBE, "B", NOW, "b")] }));
  let l = await segnaInviata(repo, "a", new Date(2026, 10, 29, 9, 5));
  assert.equal(l.find((b) => b.id === "a").inviata, "2026-11-29T09:05");
  assert.equal(l.find((b) => b.id === "b").inviata, null);
  l = await eliminaBolletta(repo, "a");
  assert.deepEqual(l.map((b) => b.id), ["b"]);
});

test("nomeBolletta corregge solo i nomi automatici vecchi", () => {
  assert.deepEqual(["Multipla 28/11 · 2 gambe", "Multipla 28/11 · 1 gamba", "Le mie gambe"].map((nome) => nomeBolletta({ nome })), ["Multipla 28/11 · 2 eventi", "Multipla 28/11 · 1 evento", "Le mie gambe"]);
});

test("stessaBolletta trova la salvata con gli stessi eventi in qualunque ordine, la piu' recente", () => {
  const a = { e: "A - B", m: "1X2", s: "A", o: 1.5 }, c = { e: "C - D", m: "1X2", s: "D", o: 1.4 };
  const salvate = [{ id: "1", gambe: [a, c] }, { id: "2", gambe: [c, a] }, { id: "3", gambe: [a] }];
  assert.equal(stessaBolletta(salvate, [{ ...c, o: 2 }, a]).id, "2");
  assert.equal(stessaBolletta(salvate, [a]).id, "3");
  assert.equal(stessaBolletta(salvate, [a, { ...c, s: "C" }]), null);
  assert.equal(stessaBolletta([], [a]), null);
});

test("statoBolletta: chiusa con l'esito, da segnare solo se tutte le partite sono finite", () => {
  const ora = new Date(2026, 11, 27, 18, 0), b = (esito, ...q) => ({ esito, gambe: q.map((x) => ({ q: x })) });
  assert.equal(statoBolletta(b("lost", "2026-12-27 15:00", "2026-12-28 15:00"), ora), "chiusa");
  assert.equal(statoBolletta(b(null, "2026-12-26 15:00", "2026-12-27 12:00"), ora), "daSegnare");
  assert.equal(statoBolletta(b(null, "2026-12-26 15:00", "2026-12-27 17:30"), ora), "aperta"); // la seconda e' in corso
  assert.equal(statoBolletta(b(null, "2026-12-28 15:00"), ora), "aperta");
  assert.equal(statoBolletta(b(null, "2026-12-26 15:00", undefined), ora), "aperta"); // manca un orario
});
