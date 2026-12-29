process.env.TZ = "Europe/Rome";
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as D from "../js/bankbet/diretta.js";

const leggi = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

test("i file di js/bankbet sono uguali a quelli di BankBet", { skip: !existsSync(new URL("../../bankbet/js/diretta.js", import.meta.url)) && "repository bankbet non presente" }, () => {
  for (const f of ["diretta", "live", "calc", "sistema"]) assert.equal(leggi(`../js/bankbet/${f}.js`), leggi(`../../bankbet/js/${f}.js`), f);
});

test("ESPN e' fra gli indirizzi permessi dalla pagina", () => {
  assert.match(leggi("../index.html"), /connect-src [^;]*https:\/\/site\.api\.espn\.com/);
});

test("una scommessa scritta da Pronos trova la sua partita di pallavolo", () => {
  const doc = { aggiornato: "2026-12-29 21:00", ogni: 2, partite: [{ id: "7", quando: "2026-12-29 20:30", partita: "Modena - Verona", stato: "Second set", set: [1, 0], punti: [[25, 18], [3, 5]], letta: "21:00" }] };
  const p = D.daVolley(doc, new Date(2026, 11, 29, 21, 1).getTime());
  const v = D.valuta({ id: "pr-1", date: "2026-12-29", sport: "Pallavolo", event: "Modena - Verona", market: "Totale set", selection: "Under 3.5 set", odds: 1.8, stake: 2, status: "pending", legs: [], sistema: null, ref: "" }, [], p);
  assert.deepEqual([v.stato, v.incasso, v.gambe[0].picks[0].live.serve], ["si", 3.6, "cade con 1 set di Verona"]);
});
