import { test } from "node:test";
import assert from "node:assert/strict";
import { inizio, avanza, puntataCiclo, sePerdiSempre, finaliCiclo, controllaCiclo, perQuota, quoteCiclo, gradini, gradiniPersi, alSicuro, passiScalata, SCELTE, sceltaDi } from "../js/cicli.js";
import { BASE, BASE_CICLO, nuovoPiano, conto, controlla, nuovaGiocata, conGiocata, conEsito, riapri, prossima, nomeLibero, nomeBase, regole, avvisi } from "../js/masaniello.js";

const ciclo = (x) => ({ ...BASE, ...BASE_CICLO, tipo: "ciclo", ...x });
// Puntate e stato dopo una serie di V e P a quota 2.
const serie = (p, t, q = 2) => { let s = inizio(p); const l = []; for (const e of t) { const x = puntataCiclo(p, s); l.push(x); s = avanza(p, s, x, e === "V" ? x * (q - 1) : -x); } return { l, s }; };

test("Fibonacci: avanti di uno se perdi, indietro di due se vinci, chiuso all'obiettivo", () => {
  const { l, s } = serie(ciclo({ ciclo: "fibonacci", base: 1, target: 1 }), "PPPPVV");
  assert.deepEqual(l, [1, 1, 2, 3, 5, 2]);
  assert.deepEqual([s.utile, s.stato, puntataCiclo(ciclo({ ciclo: "fibonacci", base: 1 }), s)], [0, "", 1]);
  assert.equal(serie(ciclo({ ciclo: "fibonacci", base: 1, target: 1 }), "V").s.stato, "preso");
});
test("D'Alembert: un'unita' in piu' o in meno", () => assert.deepEqual(serie(ciclo({ ciclo: "dalembert", base: 2, target: 50 }), "PPVP").l, [2, 4, 6, 4]));
test("Labouchere: primo piu' ultimo, finisce con la sequenza vuota", () => {
  const { l, s } = serie(ciclo({ ciclo: "labouchere", base: 1, seq: "1,2,3" }), "PVV"); // 1-2-3-4 poi 2-3
  assert.deepEqual([l, s.stato, s.utile], [[4, 5, 5], "preso", 6]);
});
test("Scalata: si rigioca l'incasso, una perdita la chiude", () => {
  const p = ciclo({ ciclo: "ladder", base: 5, passi: 3 }), a = serie(p, "VVV", 1.9);
  assert.deepEqual(a.l, [5, 9.5, 18.05]); assert.equal(a.s.stato, "preso");
  const b = serie(p, "VP"); assert.deepEqual([b.s.stato, b.s.utile], ["perso", -5]);
});
test("si ferma quando la puntata supera il massimo o la cassa", () => {
  const p = ciclo({ ciclo: "fibonacci", base: 5, tetto: 40 });
  assert.deepEqual(sePerdiSempre(p), [5, 5, 10, 15, 25, 40]);
  assert.equal(sePerdiSempre({ ...p, cassa: 50 }).length, 4);
  assert.equal(serie(p, "PPPPPP").s.motivo, "tetto");
});
test("a quota equa il ciclo in media non guadagna", () => {
  for (const c of ["ladder", "fibonacci", "dalembert", "labouchere"]) {
    const p = ciclo({ ciclo: c, quota: 2 }), f = finaliCiclo(p), vinci = c === "ladder" ? 35 : c === "labouchere" ? 30 : 6;
    assert.ok(Math.abs(f.preso * vinci - f.perso * f.perdita) < 2.5, `${c} ${JSON.stringify(f)}`);
  }
});
test("impostazioni", () => {
  for (const c of ["ladder", "fibonacci", "dalembert", "labouchere"]) assert.equal(controlla(ciclo({ ciclo: c })), "");
  for (const x of [{ ciclo: "boh" }, { base: null }, { base: 200 }, { ciclo: "fibonacci", tetto: 2 }, { ciclo: "labouchere", seq: "" }, { passi: 0 }, { ciclo: "dalembert", target: null }, { ciclo: "labouchere", base: 15 }]) assert.notEqual(controllaCiclo(ciclo(x)), "", JSON.stringify(x));
});

let n = 0;
const gioca = (p, esito, quota = 2) => {
  const k = conto(p), x = k.cassetti[0], g = nuovaGiocata({ gambe: [{ partita: `C${++n} - D`, mercato: "1X2", selezione: "1", quando: "2026-12-29 20:45", prob: 55, quota }], quota, prob: 55 }, { giro: x.giro, euro: prossima(p, k, x, quota).euro }, new Date(2026, 11, 29), `c${n}`);
  return conEsito(conGiocata(p, g), g.id, esito);
};
test("un piano a ciclo dai suoi pronostici: puntate, rimborso, fine e nuovo giro", () => {
  let p = nuovoPiano(ciclo({ ciclo: "fibonacci" }), "F");
  assert.equal(controlla(p), ""); assert.equal(p.prova, true);
  p = gioca(gioca(gioca(p, "lost"), "void"), "lost");
  let k = conto(p);
  assert.deepEqual([k.cassa, prossima(p, k, k.cassetti[0], 2).euro], [90, 10]);
  p = gioca(gioca(p, "won"), "won"); k = conto(p);
  assert.deepEqual([k.cassa, k.finito, k.cassetti[0].stato], [105, true, "preso"]);
  p = riapri(p, 0); k = conto(p);
  assert.deepEqual([k.finito, k.versato, k.cassa, k.cassetti[0].giro, k.cassetti[0].cassa], [false, 100, 105, 1, 100]);
});
test("Masaniello normale: come il Salvagente senza Salvagente", () => {
  const p = nuovoPiano({ ...BASE, tipo: "classico" }, "N");
  assert.equal(controlla(p), ""); assert.deepEqual(regole(p), regole({ ...BASE, prot: 0 }));
  const k = conto(p); assert.ok(Math.abs(k.cassetti[0].obiettivo - 137.2) < 0.1);
  assert.equal(nomeLibero("classico", [{ nome: "Normale" }]), "Normale 2"); assert.equal(nomeBase(ciclo({ ciclo: "dalembert" })), "D'Alembert");
});
test("a quote diverse: la Scalata riesce meno e guadagna di piu', e il conto si aggiorna con le impostazioni", () => {
  const p = ciclo({ ciclo: "ladder" }), a = perQuota(p);
  assert.ok(Math.abs(a[0].preso - 1.5 ** -3) < 1e-9 && Math.abs(a[0].utile - 11.875) < 1e-9);
  assert.ok(a.every((x, i) => !i || (x.preso < a[i - 1].preso && x.utile > a[i - 1].utile)));
  assert.notEqual(perQuota({ ...p, passi: 2 })[0].preso, a[0].preso);
  for (const c of ["ladder", "fibonacci"]) assert.equal(controlla({ ...p, ciclo: c, ...quoteCiclo(c) }), "");
});
test("la Scalata step per step, come lo schema di Stefano: 5 euro a quota 1,40 per 10 step", () => {
  const p = ciclo({ ciclo: "ladder", base: 5, passi: 10, quota: 1.4 }), l = gradini(p), f = finaliCiclo(p);
  assert.deepEqual(l.map((x) => x.punti.toFixed(2)), ["5.00", "7.00", "9.80", "13.72", "19.21", "26.89", "37.65", "52.71", "73.79", "103.31"]);
  assert.ok(Math.abs(l[9].incassi - 144.627) < 1e-3 && Math.abs(l[9].riesce - f.preso) < 1e-9 && Math.abs(l[9].incassi - 5 - f.utile) < 1e-9);
  for (const x of [{ passi: null }, { passi: 21 }, { quota: 1 }, { base: null }]) assert.deepEqual(gradini({ ...p, ...x }), []);
});
test("Scalata: nessun avviso sulla puntata, che e' sempre tutto l'incasso; negli altri cicli resta", () => {
  const p = nuovoPiano(ciclo({ ciclo: "ladder", cassa: 5, base: 5 }), "S"), f = nuovoPiano(ciclo({ ciclo: "fibonacci", cassa: 5, base: 5 }), "F");
  assert.deepEqual(avvisi(p, conto(p), 5), []); assert.equal(avvisi(f, conto(f), 5).length, 1);
  const persa = gioca(p, "lost"); assert.equal(avvisi(persa, conto(persa)).length, 1); // quello sulla perdita resta
});
test("gli altri cicli step per step, se si continua a perdere", () => {
  const p = ciclo({ ciclo: "fibonacci", base: 5, tetto: 40, quota: 2 }), g = gradiniPersi(p);
  assert.deepEqual(g.righe.map((x) => [x.punti, x.incassi, x.utile]), [[5, 10, 5], [5, 10, 0], [10, 20, 0], [15, 30, -5], [25, 50, -10], [40, 80, -20]]);
  assert.deepEqual([g.righe[3].arrivi, g.spesi, g.fine.motivo, g.fine.mancata], [0.125, 100, "tetto", 65]);
  for (const c of ["fibonacci", "dalembert", "labouchere"]) { const x = ciclo({ ciclo: c, tetto: 0 }); assert.deepEqual(gradiniPersi(x).righe.map((r) => r.punti), sePerdiSempre(x)); assert.equal(gradiniPersi(x).fine.motivo, "cassa"); }
  const lungo = gradiniPersi({ ...p, ciclo: "dalembert", cassa: 1000, base: 0.05 }); assert.deepEqual([lungo.righe.length, lungo.fine], [20, null]);
  assert.ok(gradiniPersi({ ...p, quota: 1.5 })); // fuori da minima e massima
  for (const x of [{ ciclo: "ladder" }, { base: null }, { quota: null }, { target: 0 }, { ciclo: "labouchere", seq: "" }]) assert.equal(gradiniPersi({ ...p, ...x }), null);
});
const scala = (variante, x) => ciclo({ ciclo: "ladder", variante, base: 5, passi: 10, quota: 1.4, qMin: 1.3, ritiro: 3, parte: 50, arrivo: 100, ...x });
test("Scalata con ritiro: dopo lo step scelto la base e' al sicuro e una perdita chiude in pari", () => {
  const p = scala("ritiro"), l = gradini(p), f = finaliCiclo(p);
  assert.deepEqual([l[2].punti.toFixed(2), l[2].sicuro.toFixed(2), l[3].punti.toFixed(2), l[9].sicuro.toFixed(2)], ["9.80", "5.00", "8.72", "96.92"]);
  assert.ok(Math.abs(f.preso * f.utile - f.perso * f.perdita) < 1e-9 && f.perdita < 5); // a quota equa in media non si guadagna
  const v = serie(p, "VVV", 1.4); assert.deepEqual([v.l, puntataCiclo(p, v.s), alSicuro(p, v.s)], [[5, 7, 9.8], 8.7, 5.02]);
  const x = serie(p, "VVVP", 1.4).s; assert.equal(x.stato, "perso"); assert.ok(Math.abs(x.utile - 0.02) < 1e-9);
  assert.equal(serie(p, "VP", 1.4).s.utile, -5);
});
test("Scalata con utile da parte: si rigioca la base piu' la parte che resta", () => {
  const p = scala("parte"), l = gradini(p), f = finaliCiclo(p);
  assert.deepEqual([l[1].punti.toFixed(2), l[0].sicuro.toFixed(2), l[9].sicuro.toFixed(2)], ["6.00", "1.00", "56.92"]);
  assert.ok(l[3].sicuro >= 5 && l[2].sicuro < 5 && Math.abs(f.preso * f.utile - f.perso * f.perdita) < 1e-9);
  assert.equal(serie(p, "VVVVVVVVVV", 1.4).s.stato, "preso");
});
test("Scalata a obiettivo: gli step si calcolano e cambiano con le quote vere", () => {
  const p = scala("obiettivo"); assert.deepEqual([gradini(p).length, passiScalata(p), gradini({ ...p, base: 5, arrivo: 9.8 }).length], [9, 9, 2]);
  const s = avanza(p, inizio(p), 5, 20); assert.deepEqual([s.stato, puntataCiclo(p, s), passiScalata(p, s)], ["", 25, 6]); // vinta a quota 5
  assert.equal(avanza(p, s, 25, 75).stato, "preso");
});
test("varianti della Scalata: impostazioni, piano salvato e menu", () => {
  for (const v of ["ritiro", "obiettivo", "parte"]) {
    const p = scala(v), n = nuovoPiano(p, "x"); assert.equal(controlla(p), ""); assert.equal(controlla(n), ""); assert.equal(n.ciclo, "ladder");
    assert.deepEqual(finaliCiclo(n), finaliCiclo(p)); assert.deepEqual(gradini(n), gradini(p));
    assert.equal(controlla({ ...n, variante: undefined }), ""); // una versione vecchia la legge come Scalata
    assert.ok(SCELTE.some(([k]) => k === sceltaDi(p))); assert.match(nomeBase(p), /^Scalata /);
    assert.equal(avvisi(n, conto(n), 5).length, 0);
  }
  for (const x of [scala("ritiro", { ritiro: 10 }), scala("ritiro", { ritiro: null }), scala("parte", { parte: 100 }), scala("obiettivo", { arrivo: 5 }), scala("obiettivo", { arrivo: 1e6 }), scala("boh"), scala("obiettivo", { quota: null })]) { assert.notEqual(controllaCiclo(x), ""); assert.deepEqual(gradini(x), []); }
  const f = nuovoPiano(ciclo({ ciclo: "fibonacci", variante: "ritiro" }), "F"); assert.equal(f.variante, undefined); assert.equal(nomeBase(f), "Fibonacci");
});
test("un piano con ritiro giocato: ritiro, perdita in pari, nuovo giro", () => {
  let p = nuovoPiano(scala("ritiro", { ritiro: 2, passi: 4, cassa: 5 }), "R");
  p = gioca(gioca(p, "won", 1.4), "won", 1.4); let k = conto(p);
  assert.deepEqual([k.cassa, prossima(p, k, k.cassetti[0], 1.4).euro], [9.8, 4.8]);
  p = gioca(p, "lost", 1.4); k = conto(p); assert.deepEqual([k.cassa, k.cassetti[0].stato, k.utile], [5, "perso", 0]);
  k = conto(riapri(p, 0)); assert.deepEqual([k.versato, k.cassetti[0].ciclo.giocate], [5, 0]);
});
