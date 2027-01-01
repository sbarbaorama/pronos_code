import test from "node:test";
import assert from "node:assert/strict";
import { haScheda, schedaArbitro, giudizio, vociBio, squadrePartita, eta } from "../js/arbitri.js";
import { buildSections } from "../js/model.js";
import { VOCI, sezioneVoce } from "../js/linee.js";
import { CARTELLINI } from "../js/mercati.js";

const g = (casa, osp) => ["2026-12-20", "Serie A", casa, osp, "1-0", 4, 0, 2, 2];
const sez = { colonne: ["Arbitro", "Paese", "Scheda"], righe: [["D. Doveri", "Italia", { medie: { gare: 60, cartellini: 5 }, campionato: { cartellini: 4 }, precedenti: [g("Inter", "Roma"), g("Lazio", "Como")] }], ["A. Nuovo", "Italia", {}]] };

test("arbitro: la scheda ha solo i precedenti con le squadre della partita", () => {
  assert.ok(haScheda(sez, "D. Doveri") && !haScheda(sez, "") && !haScheda(null, "D. Doveri"));
  const s = schedaArbitro(sez, "D. Doveri", "Roma - Milan");
  assert.deepEqual([s.paese, s.precedenti.map((x) => x[2])], ["Italia", ["Inter"]]);
  assert.deepEqual(schedaArbitro(sez, "A. Nuovo", "Roma - Milan"), { nome: "A. Nuovo", paese: "Italia", precedenti: [] });
  assert.equal(schedaArbitro(sez, "Nessuno"), null);
});

test("arbitro: il giudizio, solo con abbastanza gare", () => {
  const s = (cartellini, gare = 60) => ({ medie: { gare, cartellini }, campionato: { cartellini: 4 } });
  assert.match(giudizio(s(5)), /^Severo: 25%/);
  assert.match(giudizio(s(3)), /^Permissivo: 25%/);
  assert.equal(giudizio(s(4.1)), "Nella media del campionato");
  assert.equal(giudizio(s(5, 9)), "");
  assert.equal(giudizio({}), "");
});

test("le schede degli arbitri non sono una sezione del menu", () => {
  assert.deepEqual(buildSections({ giorni: [], sezioni: { arbitri: sez } }, null).map((s) => s.id), []);
});

test("cartellini: le linee dall'Over 2.5 all'Under 6.5, con la probabilita' giusta", () => {
  assert.deepEqual(VOCI[CARTELLINI].voci.map((v) => v.nome), ["Over 2.5", "Over 3.5", "Over 4.5", "Over 5.5", "Under 3.5", "Under 4.5", "Under 5.5", "Under 6.5"]);
  const sec = { id: CARTELLINI, sport: "calcio", colonne: ["Date", "League", "Home", "Away", "Arbitro", "Prob. O2.5 %", "Prob. O6.5 %", "Quota O2.5", "Quota U6.5"], righe: [["2026-12-30 18:00", "Serie A", "Inter", "Roma", "D. Doveri", 80, 15, 1.3, 1.1]] };
  const uno = (v) => { const s = sezioneVoce(sec, { colonne: ["Date", "Home", "Away"], righe: [] }, v); return ["Prob %", "Quota"].map((c) => s.righe[0][s.colonne.indexOf(c)]); };
  assert.deepEqual([uno("Over 2.5"), uno("Under 6.5")], [[80, 1.3], [85, 1.1]]);
});

test("arbitro: le voci della biografia, solo quelle che ci sono", () => {
  const b = { letta: "2027-01-01", nato: "1981-06-07", luogo: "Pompei", professione: "Consulente", carriera: [[2009, 2010, "Serie A e B", "arbitro"], [2011, null, "Serie A", "arbitro"]], internazionale: [[2014, null, "FIFA", "arbitro"], [2021, null, "FIFA", "VAR"]], premi: [["2026", "Premio Farina"]] };
  assert.deepEqual(vociBio(b, "2027-01-01"), [["Età", [["45 anni", "7/6/1981"]]], ["Luogo di nascita", [["Pompei"]]], ["Professione", [["Consulente"]]], ["Campionati", [["Serie A", "dal 2011"], ["Serie A e B", "2009-2010"]]], ["Internazionale", [["Arbitro", "dal 2014"], ["VAR", "dal 2021"]]], ["Premi", [["Premio Farina", "2026"]]]]);
  assert.deepEqual(vociBio({ nato: "1993" }, "2027-01-01"), [["Anno di nascita", [["1993"]]]]);
  assert.deepEqual([vociBio(undefined, "2027-01-01"), vociBio({ letta: "2027-01-01" }, "2027-01-01")], [[], []]);
  assert.deepEqual([eta("1981-06-07", "2027-06-06"), eta("1981-06-07", "2027-06-07"), eta("1993", "2027-01-01")], [45, 46, null]);
});

test("arbitro: i cartellini medi delle due squadre da dirigere", () => {
  const sez = { colonne: ["home", "away", "Presi casa", "Provocati casa", "Presi ospite", "Provocati ospite", "Media campionato", "Cartellini attesi"], righe: [["Inter", "Roma", "1.5", "2.1", "2.4", "", "4.2", "4.6"], ["Como", "Pisa", "", "", "", "", "4.2", "4"]] };
  assert.deepEqual(squadrePartita(sez, "Inter - Roma"), { squadre: [["Inter", 1.5, 2.1], ["Roma", 2.4, null]], media: 2.1, attesi: 4.6 });
  assert.deepEqual([squadrePartita(sez, "Como - Pisa"), squadrePartita(sez, "Lecce - Bari"), squadrePartita(undefined, "")], [null, null, null]);
});
