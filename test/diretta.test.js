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

test("le giocate dei piani di prova si seguono in Live come scommesse a parte", async () => {
  const { scommesseDiProva } = await import("../js/registro.js");
  const x = (e, h, extra = {}) => ({ e, m: "Totale set", s: "Under 3.5 set", q: `2026-12-29 ${h}`, sp: "Pallavolo", o: 1.8, ...extra });
  const p = { id: "p", nome: "Prova uno", tipo: "normale", prova: true, giocate: [{ id: "a", euro: 5, o: 1.8, gambe: [x("Modena - Verona", "20:30")] }, { id: "b", euro: 5, o: 3.2, gambe: [x("Modena - Verona", "20:30"), x("Trento - Milano", "18:00", { a: "won" })] }, { id: "c", euro: 5, o: 1.8, x: "lost", gambe: [{ ...x("Trento - Milano", "18:00"), q: "2026-12-20 18:00" }] }] };
  const l = scommesseDiProva([p, { ...p, prova: false }, { ...p, chiuso: true }]);
  assert.deepEqual(l.map((b) => [b.prova, b.bookmaker, b.status, b.settledDate]), [[true, "Prova uno", "pending", ""], [true, "Prova uno", "pending", ""], [true, "Prova uno", "lost", "2026-12-20"]]);
  assert.deepEqual(l[1].legs.map((g) => g.status), ["pending", "won"]);
  assert.equal(D.daSeguire(l, new Date(2026, 11, 29, 21)).length, 2);
});
