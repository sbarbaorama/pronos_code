import test from "node:test";
import assert from "node:assert/strict";
import { menuSport, sportMenu, voceMenu, posSezione } from "../js/menu.js";

const sez = (id, sport, n = 1, titolo = id) => ({ id, sport, titolo, righe: Array(n).fill({}) });

test("menu: le voci di uno sport vanno a gruppi e quelle vuote insieme in fondo", () => {
  const s = [sez("tutte_calcio", "calcio"), sez("calcio_doppia", "calcio", 3), sez("calcio_segno1", "calcio", 0), sez("calcio_goal", "calcio", 2), sez("tutte_basket", "basket")];
  const m = menuSport(s, "calcio");
  assert.deepEqual(m.gruppi.map((g) => [g.nome, g.voci.map((v) => v.nome)]), [["Panoramica", ["Tutte le partite"]], ["Chi vince", ["Doppia chance"]], ["Gol", ["Goal / No Goal"]]]);
  assert.deepEqual(m.vuote.map((v) => v.id), ["calcio_segno1"]);
});

test("menu: la sezione aperta resta al suo posto anche se è vuota", () => {
  const m = menuSport([sez("calcio_segno1", "calcio", 0)], "calcio", "calcio_segno1");
  assert.equal(m.gruppi[0].voci[0].id, "calcio_segno1");
  assert.equal(m.vuote.length, 0);
});

test("menu: le partite candidate stanno con le bollette", () => {
  assert.equal(sportMenu(sez("basket_candidate", "basket")), "misto");
  assert.equal(sportMenu(sez("basket_favorite", "basket")), "basket");
});

test("menu: una sezione nuova della VM va in «Altre», in fondo, senza lo sport nel nome", () => {
  const v = voceMenu(sez("volley_nuova", "volley", 4, "Pallavolo: la piu' nuova"));
  assert.deepEqual([v.nome, v.gruppo, v.n], ["La più nuova", "Altre", 4]);
  assert.ok(posSezione("volley_nuova") > posSezione("volley_candidate"));
});
