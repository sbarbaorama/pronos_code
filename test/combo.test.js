import test from "node:test";
import assert from "node:assert/strict";
import { sezioniCalcio, comboFavorita, griglia, SQUADRA, COMBO } from "../js/mercati.js";
import { sezioneVoce, esitiFasce, VOCI } from "../js/linee.js";
import { buildPool, sceltaDaRiga } from "../js/builder.js";
import { parseDati } from "../js/dati.js";
import { esitoGol } from "../js/live.js";

// la stessa partita e gli stessi numeri nel test di betting_max (tests/test_mercati.py)
const P = { Date: "2026-12-28 21:45", League: "Primeira Liga", Home: "FC Porto", Away: "Nacional", "O1.5": "80.2", "O2.5": "57.8", "O3.5": "35.4", "GG %": "39.9", "xG H": "2.37", "xG A": "0.54", "Q.1": "1.09", "Q.X": "11", "Q.2": "19",
  "Q.O1.5": "1.08", "Q.U1.5": "7", "Q.O2.5": "1.36", "Q.U2.5": "3.1", "Q.O3.5": "1.91", "Q.U3.5": "1.91", "Q.GG": "2.3", "Q.NG": "1.57" };
const DATI = { id: "calcio_dati", sport: "calcio", colonne: Object.keys(P), righe: [Object.values(P)] };
const trova = (id) => sezioniCalcio([DATI]).find((s) => s.id === id);

test("squadra segna e combo: gli stessi numeri della VM", () => {
  assert.deepEqual(trova(SQUADRA).righe[0].slice(4), [92.8, 42.3, 74.4, 10.9, "Casa segna", 92.8, 1.078]);
  assert.deepEqual(trova(COMBO).righe[0].slice(4), ["1", 79.5, 71.4, 61.5, 93.8, "1X + Over 1.5", 79.5, 1.258]);
  assert.deepEqual(comboFavorita(griglia(0.8, 1.9)).map((x) => x[0]), ["X2 + Over 1.5", "2 + Over 1.5", "2 vince di 2+", "2 rimborso se pari"]);
});

test("in «Crea bolletta» ci sono tutte; la riga da' la scelta che mostra", () => {
  const pool = buildPool([trova(SQUADRA), trova(COMBO)]);
  assert.deepEqual(pool.map((r) => `${r.mercato}: ${r.selezione}`).sort(), ["Combo: 1 + Over 1.5", "Combo: 1X + Over 1.5", "Handicap gol: 1 vince di 2+", "Rimborso se pari: 1 rimborso se pari", "Squadra segna: Casa segna", "Squadra segna: Ospite segna"]);
  const c = trova(COMBO);
  assert.equal(sceltaDaRiga(c, c.righe[0], pool).selezione, "1X + Over 1.5"); // il rimborso e' piu' probabile ma non e' la scelta mostrata
  for (const s of [trova(SQUADRA), c]) for (const v of VOCI[s.id].voci) {
    const x = sezioneVoce(s, DATI, v.nome), r = sceltaDaRiga(x, x.righe[0], pool);
    assert.deepEqual([r.mercato, r.selezione, x.righe[0].length], [v.mercato, x.righe[0][4], x.colonne.length]);
  }
  assert.equal(sezioneVoce(c, DATI, "Favorita di 2+ gol").righe[0][4], "1 vince di 2+");
});

test("esiti dal risultato, come sulla VM", () => {
  for (const [sel, c, o, e] of [["Casa segna", 1, 0, "won"], ["Casa segna", 0, 2, "lost"], ["Ospite segna", 0, 1, "won"], ["Casa over 1.5", 1, 3, "lost"], ["Ospite over 1.5", 1, 2, "won"],
    ["1X + Over 1.5", 1, 1, "won"], ["1X + Over 1.5", 1, 0, "lost"], ["X2 + Over 1.5", 2, 1, "lost"], ["2 + Over 1.5", 1, 1, "lost"], ["1 + Over 1.5", 2, 0, "won"],
    ["1 vince di 2+", 2, 1, "lost"], ["2 vince di 2+", 0, 2, "won"], ["1 rimborso se pari", 1, 1, "void"], ["2 rimborso se pari", 0, 1, "won"], ["1 rimborso se pari", 0, 1, "lost"]]) assert.equal(esitoGol("Combo", sel, [c, o]), e, sel);
});

test("fasce: il rimborso se pari conta solo le partite non pareggiate", () => {
  const r = (p, esito) => ["mercati", "singola", "Calcio", "", "2027-01-02", "A - B", "L", [["rimborso", "Rimborso se pari", "1 rimborso se pari", p, null, esito, ""], ["segna_c", "Squadra segna", "Casa segna", 80, null, esito === 1 ? 1 : 0, ""]]];
  const e = esitiFasce([{ righe: [r(70, 1), r(70, 2), r(66, 0)] }]);
  assert.deepEqual([e["Rimborso se pari"][0], e["Casa segna"][0]], [[2, 1], [3, 1]]);
});

test("quote Bet365 sulle squadre: nelle voci e in «Crea bolletta»", () => {
  const dati = { ...DATI, colonne: [...DATI.colonne, "Q.altre"], righe: [[...DATI.righe[0], "E1-0=7;S1=1.08;S2=2.4;D1=1.4;H1=1.5;P1=1.03;R1=1.3"]] };
  const v = (id, nome) => { const s = sezioneVoce(trova(id), dati, nome); return s.righe[0][s.colonne.indexOf("Quota")]; };
  assert.deepEqual([v(SQUADRA, "Ospite segna"), v(SQUADRA, "Ospite over 1.5"), v(COMBO, "Favorita + Over 1.5"), v(COMBO, "Favorita di 2+ gol"), v(COMBO, "Rimborso se pari")], [2.4, "", 1.3, 1.5, 1.03]);
  const pool = buildPool([trova(SQUADRA), trova(COMBO)], new Map(), {}, new Map(), parseDati(dati));
  assert.deepEqual(pool.filter((r) => r.quota).map((r) => [r.selezione, r.quota]).sort(), [["1 + Over 1.5", 1.3], ["1 rimborso se pari", 1.03], ["1 vince di 2+", 1.5], ["Casa segna", 1.08], ["Ospite segna", 2.4]]);
});
