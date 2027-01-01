import test from "node:test";
import assert from "node:assert/strict";
import { logoDi, impostaLoghi, postoLogo, impostaDivise, divisaDi } from "../js/loghi.js";

const dati = { calcio: { "inter": 3, "arsenal|premier league": 5, arsenal: 6 }, volley: { trento: 0 } };

test("loghi: la squadra si trova senza guardare maiuscole e accenti", () => {
  assert.equal(logoDi("calcio", "INTER", "", dati), 3);
  assert.equal(logoDi("calcio", "Ìnter", "Serie A", dati), 3);
});
test("loghi: con lo stesso nome vale quello del campionato", () => {
  assert.equal(logoDi("calcio", "Arsenal", "Premier League", dati), 5);
  assert.equal(logoDi("calcio", "Arsenal", "Primera", dati), 6);
});
test("loghi: la squadra femminile usa quello del club, chi non c'è resta senza", () => {
  assert.equal(logoDi("volley", "Trento Women", "", dati), 0);
  assert.equal(logoDi("calcio", "Sconosciuta", "", dati), null);
  assert.equal(logoDi("tennis", "Inter", "", dati), null);
});
test("loghi: senza il file privato nessuna immagine, col file il posto nel foglio", () => {
  const stile = {}, radice = { style: { setProperty: (k, v) => { stile[k] = v; }, removeProperty: (k) => { delete stile[k]; } } };
  assert.equal(logoDi("calcio", "Inter"), null);
  impostaLoghi({ colonne: 20, calcio: { inter: 43 }, foglio: btoa("x") }, radice);
  assert.equal(logoDi("calcio", "Inter"), 43);
  assert.equal(logoDi("volley", "Trento"), null);
  assert.deepEqual(postoLogo(43), [3, 2]);
  assert.match(stile["--foglio"], /^url\("blob:/);
  impostaLoghi(null, radice);
  assert.equal(logoDi("calcio", "Inter"), null);
  assert.equal(stile["--foglio"], undefined);
});
test("divise NBA: solo immagini valide, chi non c'è resta senza", () => {
  assert.equal(divisaDi("Boston Celtics"), null);
  impostaDivise({ basket: { "boston celtics": "data:image/webp;base64,AAAA", "utah jazz": "https://x/y.png" } });
  assert.deepEqual([divisaDi("Boston Celtics"), divisaDi("Utah Jazz"), divisaDi("constructor")], ["data:image/webp;base64,AAAA", null, null]);
  impostaDivise(null);
});
