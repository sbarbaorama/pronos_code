import test from "node:test";
import assert from "node:assert/strict";
import { leggiLive, livePartita, punteggio, momento, ordinaLive, esitoGol, conLive } from "../js/live.js";

const P = (partita, quando, stato, minuto, gol, letta = "18:00") => ({ id: 1, partita, quando: `2026-12-28 ${quando}`, stato, minuto, gol, letta });
const doc = { v: 1, giorno: "2026-12-28", aggiornato: "2026-12-28 18:00", partite: [
  P("A - B", "15:00", "FIN", null, [3, 1], "17:00"), P("C - D", "17:30", "1T", 28, [1, 0]), P("E - F", "16:15", "2T", 80, [0, 1]),
  P("G - H", "15:00", "RINV", null, null), P("I - L", "16:00", "2T", 70, [2, 2], "17:35")] };
const alle = (h, m, g = 28) => new Date(2026, 11, g, h, m);

test("partita per giorno e nome, senza badare alle maiuscole", () => {
  const l = leggiLive(doc, alle(18, 2));
  assert.equal(l.ora, "18:00");
  assert.equal(punteggio(livePartita(l, "2026-12-28 17:30", "c - d")), "1-0");
  assert.equal(livePartita(l, "2026-12-29 17:30", "C - D"), null);
  assert.equal(punteggio(livePartita(l, "2026-12-28", "G - H")), "");
});

test("in gioco davanti, poi finite e rinviate", () => {
  assert.deepEqual(ordinaLive(leggiLive(doc, alle(18, 2))).map((p) => p.partita), ["I - L", "E - F", "C - D", "A - B", "G - H"]);
  assert.deepEqual(ordinaLive(null), []);
});

test("un risultato fermo da piu' di 15 minuti e' segnato, uno finito no", () => {
  const l = leggiLive(doc, alle(18, 2)), v = (p) => livePartita(l, "2026-12-28", p).vecchia;
  assert.deepEqual([v("I - L"), v("C - D"), v("A - B")], [true, false, false]);
  assert.equal(leggiLive({ ...doc, partite: doc.partite.slice(0, 1) }, alle(23, 0)).vecchio, false);
});

test("vale solo per oggi, e la sera fino alle 3", () => {
  assert.equal(leggiLive(doc, alle(1, 0, 29)).per.size, 5);
  assert.equal(leggiLive(doc, alle(9, 0, 29)).per.size, 0);
  assert.equal(leggiLive(null).per.size, 0);
});

test("il momento della partita in parole", () => {
  const m = (stato, minuto = null) => momento({ stato, minuto });
  assert.deepEqual([m("1T", 28), m("1T", 47), m("2T", 90), m("2T", 94), m("2T"), m("INT"), m("SUPP", 105), m("FIN"), m("RINV")],
    ["28'", "45+'", "90'", "90+'", "2° tempo", "intervallo", "105'", "finita", "rinviata"]);
});

test("gli esiti dal punteggio finale, mercato per mercato", () => {
  const e = (m, s, gol, pt) => esitoGol(m, s, gol, pt);
  assert.deepEqual(["1", "X", "2"].map((s) => e("1X2", s, [2, 1])), ["won", "lost", "lost"]);
  assert.deepEqual(["1X", "X2", "12"].map((s) => e("Doppia chance", s, [1, 1])), ["won", "won", "lost"]);
  assert.deepEqual([e("Goal/No Goal", "Goal", [2, 1]), e("Goal/No Goal", "No Goal", [2, 1]), e("Goal/No Goal", "No Goal", [0, 0])], ["won", "lost", "won"]);
  assert.deepEqual([e("Over/Under", "Over 2.5", [2, 1]), e("Over/Under", "Under 2.5", [2, 1]), e("Multigol", "Multigol 1-3", [2, 1]), e("Multigol", "Multigol 0-2", [2, 1])], ["won", "lost", "won", "lost"]);
  assert.deepEqual([e("Risultato esatto", "2-1", [2, 1]), e("Multi esiti 4", "2-0 / 2-1 / 3-0 / 3-1", [2, 1]), e("Multi esiti 1", "4-0 / 0-4 / Altro", [5, 1]), e("Multi esiti 1", "1-0 / 2-0", [2, 1])], ["won", "won", "won", "lost"]);
  assert.deepEqual([e("Primo tempo", "Over 0.5 1T", [2, 1]), e("Primo tempo", "Over 0.5 1T", [2, 1], [1, 0]), e("Primo tempo", "Under 0.5 1T", [2, 1], [1, 0])], [null, "won", "lost"]);
  assert.equal(e("Corner", "Over 9.5 corner", [2, 1]), null);
});

test("una partita finita chiude i suoi pronostici, le altre e i corner restano aperti", () => {
  const una = (evento, mercato, selezione, piu = {}) => ({ sport: "Calcio", tipo: "singola", quando: "2026-12-28T16:00", giorno: "2026-12-28", evento, risultato: null, scelte: [{ mercato, selezione, esito: null }], ...piu });
  const prima = { generato: "x", progetti: { mercati: { rendimento: 1, pronostici: [una("A - B", "Over/Under", "Over 2.5"), una("A - B", "Corner", "Over 9.5 corner"), una("Tempi - Suppl", "Over/Under", "Over 2.5"),
    una("Ora - Gioca", "Over/Under", "Over 2.5"), una("A - B", "1X2", "1", { scelte: [{ mercato: "1X2", selezione: "1", esito: "void" }] }), una("A - B", "Primo tempo", "Over 0.5 1T"), una("A - B", "Handicap", "x", { sport: "Basket" })] } } };
  const live = leggiLive({ giorno: "2026-12-28", aggiornato: "2026-12-28 18:00", partite: [
    { quando: "2026-12-28 16:00", partita: "A - B", stato: "FIN", gol: [2, 1], pt: [1, 0], letta: "18:00" }, { quando: "2026-12-28 16:00", partita: "Tempi - Suppl", stato: "FIN", gol: [2, 1], oltre: true, letta: "18:00" },
    { quando: "2026-12-28 16:00", partita: "Ora - Gioca", stato: "2T", minuto: 80, gol: [3, 1], letta: "18:00" }] }, alle(18, 2));
  const dopo = conLive(prima, live).progetti.mercati;
  assert.deepEqual(dopo.pronostici.map((p) => p.scelte[0].esito), ["won", null, null, null, "void", "won", null]);
  assert.deepEqual([dopo.pronostici[0].risultato, dopo.pronostici[5].risultato, dopo.rendimento], ["2-1", "2-1 (1T 1-0)", 1]);
  assert.equal(prima.progetti.mercati.pronostici[0].scelte[0].esito, null); // il documento di partenza non cambia
  assert.equal(conLive(prima, leggiLive(null)), prima);
  assert.equal(conLive(null, live), null);
});
