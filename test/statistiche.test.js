import test from "node:test";
import assert from "node:assert/strict";
import { statistiche } from "../js/statistiche.js";

const u = (t) => t.split(";").map((x) => ({ dove: x[0], fatti: Number(x[1]), subiti: Number(x[3]) }));
const f = { casa: { ultime: u("C2-1;F0-3;C0-0;C1-0;C3-1;C0-2;F1-1;F2-0") }, osp: { ultime: u("F1-1;F0-2;C1-0;F2-1;F0-0;F1-3;C0-0;C2-2") }, campionato: [240, 1.52, 1.21, 2.69, 74, 49, 52, 30, 24] };

test("casa nelle partite in casa, ospite fuori, media del campionato", () => {
  const s = statistiche(f, { casa: ["4.8", "3.9"], osp: ["5.5", "5.4"] });
  assert.deepEqual([s.casa, s.osp], [5, 5]);
  assert.deepEqual(s.righe.map((r) => [r.voce.split(",")[0], r.casa, r.osp, r.lega]), [
    ["Punti a partita", "2,00", "1,00", "1,52 / 1,21"], ["Gol totali a partita", "2,00", "2,20", "2,69"], ["Over 1.5", "60%", "80%", "74%"], ["Over 2.5", "40%", "40%", "49%"],
    ["Segnano tutte e due", "40%", "60%", "52%"], ["Porta inviolata", "40%", "20%", "30% / 24%"], ["Ha segnato", "60%", "60%", "76% / 70%"],
    ["Punti nelle ultime 8", "14", "10", ""], ["Corner fatti / subiti", "4,8 / 3,9", "5,5 / 5,4", ""]]);
});

test("poche partite: niente tabella; senza medie del campionato la colonna resta vuota", () => {
  assert.equal(statistiche({ ...f, osp: { ultime: u("F1-1;F0-2") } }), null);
  assert.equal(statistiche(null), null);
  assert.ok(statistiche({ ...f, campionato: [0] }).righe.every((r) => r.lega === ""));
});
