import test from "node:test";
import assert from "node:assert/strict";

// il modulo tocca pagina e memoria del browser appena si carica
globalThis.document ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { disponibili, extraDi } = await import("../js/ui/colonne.js");
const { state } = await import("../js/ui/base.js");

test("menu Colonne: niente campi gia' in tabella, in ogni sezione", () => {
  const s = (id, ...colonne) => ({ id, colonne });
  assert.deepEqual(disponibili(s("calcio_multigol", "Date", "League", "Home", "Away", "Pos. casa", "Pos. ospite", "Prob. 2-5 %", "Scelta", "Prob %", "Quota equa")), ["Prob. 2-5 %", "Quota equa"]);
  assert.deepEqual(disponibili(s("calcio_doppia", "Home", "Prob. 1X %", "Scelta", "Prob %", "Quota", "Quota equa")), ["Prob. 1X %", "Prob %", "Quota equa"]);
  assert.deepEqual(disponibili(s("calcio_favorita", "Segno", "Favorita", "Prob %", "Finale %", "Q.Bet365", "Valore %")), ["Prob %", "Finale %", "Valore %"]);
  assert.deepEqual(disponibili(s("basket_favorite", "date", "home_team", "favorite", "favorite_team", "favorite_prob", "margin")), ["margin"]);
  assert.deepEqual(disponibili({ ...s("tutte_calcio", "Data", "Pos. casa", "xG casa"), tutte: [] }), []);
});

test("corner: fatti e subiti delle squadre accesi di partenza, sempre con un decimale", async () => {
  const { formatCell } = await import("../js/model.js");
  state.colExtra = {};
  const s = { id: "calcio_corner", colonne: ["Home", "Linea book", "Corner fatti casa", "Corner subiti casa", "Corner fatti ospite", "Corner subiti ospite"] };
  assert.deepEqual(extraDi(s), s.colonne.slice(2));
  assert.deepEqual(extraDi({ id: "calcio_corner", colonne: ["Home", "Linea book"] }), []);
  assert.equal(formatCell("Corner fatti casa", "5.0").text, "5,0");
});

test("una colonna scelta in passato e ora tolta dal menu non resta in tabella", () => {
  state.colExtra = { calcio_esatto: ["Home", "Scelta", "Secondo"] };
  const multi = { id: "calcio_multi_esiti", colonne: ["Home", "Scelta", "Quota equa", "Secondo", "Gruppo 1"] };
  assert.deepEqual(extraDi(multi), ["Quota equa"]); // accesa di partenza
  state.colExtra.calcio_multi_esiti = [];
  assert.deepEqual(extraDi(multi), []);
  assert.deepEqual(extraDi({ id: "calcio_esatto", colonne: ["Home", "Scelta", "Secondo"] }), ["Secondo"]);
});
