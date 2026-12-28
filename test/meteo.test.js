import test from "node:test";
import assert from "node:assert/strict";
import { cercaLuoghi, cielo, corto, esteso, leggiMeteo, luogoTesto, salvaLuogo } from "../js/meteo.js";
import { tuttePartite } from "../js/tutte.js";

const COL = ["Meteo città", "Meteo °C", "Meteo pioggia %", "Meteo mm", "Meteo vento", "Meteo raffiche", "Meteo codice", "Meteo ora", "Meteo avviso"];
const PIOGGIA = ["Milan", "7.4", "80", "4.5", "35.2", "60", "63", "2026-12-27 11:20", "pioggia forte, vento forte"];
const riga = (v) => Object.fromEntries(COL.map((c, i) => [c, v[i]]));

test("meteo: riga corta e per esteso", () => {
  const m = leggiMeteo(riga(PIOGGIA));
  assert.equal(corto(m), "7° · pioggia 80% · 35 km/h");
  assert.equal(esteso(m), "Pioggia, 7° · pioggia 80% (4,5 mm) · vento 35 km/h, raffiche 60");
  assert.equal(m.avviso, "pioggia forte, vento forte");
  assert.equal(corto(leggiMeteo(riga(["X", "-0.3", "0", "0", "", "", "", "", ""]))), "0° · pioggia 0%");
});

test("meteo: assente per la partita (null) o non ancora mandato dalla VM (undefined)", () => {
  assert.equal(leggiMeteo(riga(Array(9).fill(""))), null);
  assert.equal(leggiMeteo({ Home: "Inter" }), undefined);
});

test("meteo: codici del tempo", () => {
  assert.deepEqual([0, 2, 3, 45, 53, 63, 75, 81, 86, 96].map((c) => cielo(c).icona),
    ["sole", "nuvole", "nuvole", "nebbia", "pioggia", "pioggia", "neve", "pioggia", "neve", "temporale"]);
  assert.equal(cielo(""), null);
});

test("meteo: in Tutte le partite non cambia i pronostici", () => {
  const base = ["Date", "League", "Home", "Away", "xG H", "xG A"], r = ["2026-12-27 15:00", "Serie A", "Inter", "Lecce", "2.1", "0.7"];
  const [senza] = tuttePartite("calcio", [{ id: "calcio_dati", colonne: base, righe: [r] }], []);
  const [con] = tuttePartite("calcio", [{ id: "calcio_dati", colonne: [...base, ...COL], righe: [[...r, ...PIOGGIA]] }], []);
  assert.equal(con.meteo.citta, "Milan");
  assert.deepEqual([con.v, con.pron], [senza.v, senza.pron]);
});

test("meteo: citta' non trovata dalla VM (da abbinare)", () => {
  assert.deepEqual(leggiMeteo(riga(["Wesham", "", "", "", "", "", "", "2026-12-28 11:20", ""])), { manca: true, citta: "Wesham" });
});

test("meteo: ricerca dei luoghi in due lingue, senza doppioni ne' aeroporti, dal piu' popoloso", async () => {
  const x = (id, name, population, feature_code = "PPL") => ({ id, name, latitude: 1, longitude: 2, admin1: "Lombardia", admin2: name, country: "Italia", population, feature_code });
  const luoghi = await cercaLuoghi(" Milano ", async (url) => ({ ok: true, json: async () => (url.includes("language=it") ? { results: [x(1, "Milano", 1371498), x(3, "Linate", null, "AIRP")] } : { results: [x(2, "Milan", 42), x(1, "Milan", 1371498)] }) }));
  assert.deepEqual(luoghi.map((l) => l.nome), ["Milano", "Milan"]);
  assert.equal(luogoTesto(luoghi[0]), "Milano, Lombardia, Italia · 1.371.498 ab.");
  assert.deepEqual(await cercaLuoghi("zz", async () => ({ ok: true, json: async () => ({}) })), []);
  await assert.rejects(cercaLuoghi("zz", async () => ({ ok: false, status: 429 })));
});

test("meteo: salvare e togliere una citta' non perde le altre", async () => {
  let file = { 5: { nome: "Bari", lat: 41, lon: 16, squadra: "Bari" } };
  const repo = { modificaJson: async (_p, fn) => (file = fn(file)) };
  assert.deepEqual([...(await salvaLuogo(repo, "7", { nome: "Kirkham", lat: 53, lon: -2, squadra: "AFC Fylde" })).keys()], ["5", "7"]);
  assert.deepEqual([...(await salvaLuogo(repo, "5", undefined)).keys()], ["7"]);
  assert.equal(file[7].squadra, "AFC Fylde");
});
