import test from "node:test";
import assert from "node:assert/strict";
import { bandiera, decoraLeghe, indicePaesi } from "../js/bandiere.js";
import { nomeLega } from "../js/model.js";

const CL = { leghe: [
  { paese: "Italy", lega: "Serie A", righe: [{ squadra: "Inter" }] },
  { paese: "England", lega: "Championship", righe: [{ squadra: "Leeds" }] },
  { paese: "Scotland", lega: "Championship", righe: [{ squadra: "Partick" }] }] };

test("bandiera: paesi e nazioni britanniche", () => {
  assert.equal(bandiera("IT"), "🇮🇹");
  assert.equal(bandiera("ENG"), "🏴󠁧󠁢󠁥󠁮󠁧󠁿");
  assert.equal(bandiera("X"), "");
});

test("decoraLeghe: dal paese della colonna, dalla squadra o dal nome unico del campionato", () => {
  const sec = [
    { id: "calcio_a", sport: "calcio", colonne: ["Date", "Country", "League", "Home", "Away"], righe: [["2026-12-07", "Netherlands", "Eerste Divisie", "A", "B"]] },
    { id: "calcio_b", sport: "calcio", colonne: ["Date", "League", "Home", "Away"], righe: [
      ["2026-12-07", "Serie A", "Milan", "Roma"], ["2026-12-07", "Championship", "Partick", "X"], ["2026-12-07", "Championship", "Ignota", "Y"],
      ["2026-12-07", "🇮🇹 Serie A (IT)", "Inter", "Roma"]] },
    { id: "volley_x", sport: "volley", colonne: ["Date", "League", "Home", "Away"], righe: [["2026-12-07", "Serie A", "A", "B"]] }];
  const [a, b, v] = decoraLeghe(sec, indicePaesi(CL));
  assert.equal(a.righe[0][2], "🇳🇱 Eerste Divisie (NL)");
  assert.deepEqual(b.righe.map((r) => r[1]), ["🇮🇹 Serie A (IT)", "🏴󠁧󠁢󠁳󠁣󠁴󠁿 Championship (SCO)", "Championship", "🇮🇹 Serie A (IT)"]);
  assert.equal(v, sec[2]);
  assert.equal(nomeLega(b.righe[0][1]), "🇮🇹 Serie A");
});

test("la Corea del Sud scritta come nelle fonti, con il trattino", async () => {
  const { siglaPaese } = await import("../js/bandiere.js");
  assert.equal(siglaPaese("South-Korea"), "KR");
});

test("Irlanda del Nord: bandiera del Regno Unito e sigla, distinta dalla Scozia", () => {
  const cl = { leghe: [
    { paese: "Scotland", lega: "Premiership", righe: [{ squadra: "Celtic" }] },
    { paese: "Northern-Ireland", lega: "Premiership", righe: [{ squadra: "Larne" }] },
    { paese: "England", lega: "Premier League", righe: [{ squadra: "Leeds" }] },
    { paese: "Wales", lega: "Premier League", righe: [{ squadra: "Penybont" }] }] };
  const sec = [{ id: "calcio_b", sport: "calcio", colonne: ["Date", "League", "Home", "Away"], righe: [
    ["2027-01-02", "Premiership", "Larne", "X"], ["2027-01-02", "Premiership", "Celtic", "X"], ["2027-01-02", "Premier League", "Penybont", "X"]] }];
  const nomi = decoraLeghe(sec, indicePaesi(cl))[0].righe.map((r) => r[1]);
  assert.equal(nomi[0], "🇬🇧 Premiership (NIR)"); // uguale a come la scrive la VM
  assert.deepEqual(nomi.map(nomeLega), ["🇬🇧 Premiership (NIR)", "🇬🇧 Premiership (SCO)", "🇬🇧 Premier League (WAL)"]);
});
