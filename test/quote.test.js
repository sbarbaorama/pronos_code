// Le quote con 3 decimali: si scrivono, si sommano e si mandano a BankBet senza perdere il terzo.
import test from "node:test";
import assert from "node:assert/strict";
import { arrotondaQuota, scriviQuota, totalOdds, riepilogo, gambaPulita } from "../js/slip.js";
import { slipParams, sistemaParams } from "../js/bankbet.js";
import { formatCell } from "../js/model.js";
import { nuovaGiocata } from "../js/masaniello.js";
import { quotaMinima } from "../js/set.js";

const gambe = [{ e: "A - B", m: "1X2", s: "1", o: 1.855, q: "2027-01-03 15:00", sp: "Calcio" }, { e: "C - D", m: "1X2", s: "2", o: 1.333, q: "2027-01-03 18:00", sp: "Calcio" }];

test("una quota si scrive con 2 decimali, o 3 quando il terzo serve", () => {
  assert.deepEqual([1.855, 1.85, 2, 1.005, 12.3456].map(scriviQuota), ["1,855", "1,85", "2,00", "1,005", "12,346"]);
  assert.equal(arrotondaQuota("1.0005"), 1.001);
});

test("la multipla tiene il terzo decimale nelle gambe e nel totale; gli euro restano a 2", () => {
  assert.equal(gambaPulita(gambe[0]).o, 1.855);
  assert.equal(totalOdds(gambe), 2.473); // 1,855 x 1,333 = 2,472715
  assert.equal(riepilogo(gambe, "10").vincita, 24.73);
});

test("a BankBet arrivano 3 decimali", () => {
  const p = slipParams(gambe, new Date(2027, 0, 2), "10");
  assert.equal(p.odds, "2.473");
  assert.equal(p.stake, "10.00");
  assert.deepEqual(JSON.parse(p.legs).map((l) => l.o), [1.855, 1.333]);
  assert.equal(slipParams(gambe.slice(0, 1)).odds, "1.855");
  const m = { partita: "A - B", quando: "2027-01-03 15:00", giorno: "2027-01-03", lega: "Serie A" };
  assert.equal(JSON.parse(sistemaParams([{ m, ids: ["1"], quote: [1.855] }], 1).sis)[0].p[0].o, 1.855);
});

test("tabelle, Masaniello e quota minima", () => {
  assert.equal(formatCell("Quota", "1.855").text, "1,855");
  assert.equal(formatCell("Quota equa", "1.8").text, "1,80");
  assert.equal(nuovaGiocata({ legs: gambe, prob: 50 }, { euro: 5, quota: 1.855 }).o, 1.855);
  assert.equal(quotaMinima(0.3), 3.334);
});
