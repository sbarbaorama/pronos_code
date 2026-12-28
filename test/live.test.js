import test from "node:test";
import assert from "node:assert/strict";
import { leggiLive, livePartita, punteggio, momento, ordinaLive } from "../js/live.js";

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
