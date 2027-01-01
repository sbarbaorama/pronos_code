import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { archivio, conMesi, daMese, inFila, perTipologia, perEsito, giorni, giornoIniziale, tipoDi, conta, cellaBasket, colonneViste } from "../js/archivio.js";

const mk = (chiave, mercato, selezione, prob, esito, risultato = "2-0", extra = {}) => ({ id: `mk-${chiave}`, progetto: "mercati", tipo: "singola", sport: "Calcio", quando: "2026-12-26T13:30", giorno: "2026-12-26",
  evento: "Aston Villa - Leeds", comp: "Premier League", risultato, scelte: [{ chiave, mercato, selezione, prob, quota: null, esito }], ...extra });
const doppie = (e = ["won", "lost", "won"], ris = "2-0", extra = {}) => [["1X", 71.6], ["X2", 57.5], ["12", 71]].map(([s, p], i) => mk(`dc${s}`, "Doppia chance", s, p, e[i], ris, extra));
const doc = (mercati, altri = {}) => ({ progetti: { mercati: { pronostici: mercati }, ...altri } });
const di = (p, tipo) => p.pron.find((r) => r.tipo === tipo);

test("per ogni tipo resta il pronostico piu' probabile, non tutti i lati", () => {
  const { partite: [p] } = archivio(doc([mk("over25", "Over/Under", "Over 2.5", 43, "lost"), mk("under25", "Over/Under", "Under 2.5", 57, "won"), mk("over", "Over/Under", "Over 1.5", 69, "won")]));
  assert.equal(di(p, "Over/Under 2.5").selezione, "Under 2.5");
  assert.equal(p.pron.length, 2);
  assert.deepEqual([p.conto.vinti, p.conto.chiusi], [2, 2]);
});

test("il segno 1X2 si ricava dalle doppie chance e si chiude col risultato", () => {
  const a = di(archivio(doc(doppie())).partite[0], "1X2");
  assert.deepEqual([a.selezione, a.prob, a.esito], ["1", 42.5, "won"]);
  assert.equal(di(archivio(doc(doppie(["lost", "won", "won"], "0-1"))).partite[0], "1X2").esito, "lost");
  assert.equal(di(archivio(doc(doppie([null, null, null], null))).partite[0], "1X2").esito, null);
  assert.equal(di(archivio(doc(doppie(["void", "void", "void"], null))).partite[0], "1X2").esito, "void");
  assert.equal(di(archivio(doc(doppie().slice(0, 1))).partite[0], "1X2"), undefined);
});

test("primo tempo ed esatto: il pronostico mostrato dall'app", () => {
  const { partite: [p] } = archivio(doc([mk("pt_u25", "Primo tempo", "Under 2.5 1T", 90, "won", "2-0 (1T 2-0)"), mk("pt_u15", "Primo tempo", "Under 1.5 1T", 69, "lost", "2-0 (1T 2-0)"),
    mk("esatto", "Risultato esatto", "2-0", 9, "won"), mk("esatto2", "Risultato esatto", "1-1", 14, "lost"), mk("corner_o", "Corner", "Over 6.5 corner", 81, "won", "10 corner")]));
  assert.equal(di(p, "Primo tempo").selezione, "Under 1.5 1T");
  assert.equal(di(p, "Risultato esatto").selezione, "2-0");
  assert.deepEqual([p.risultato, p.primoTempo, p.corner], ["2-0", "2-0", 10]);
});

test("restano fuori le partite solo corner e quelle dopo il giorno indicato", () => {
  assert.equal(archivio(doc([mk("corner_o", "Corner", "Over 6.5 corner", 81, "won", "10 corner")])).partite.length, 0);
  assert.equal(archivio(doc(doppie()), "2026-12-25").partite.length, 0);
  assert.equal(archivio(doc(doppie()), "2026-12-26").partite.length, 1);
});

test("la giocata della VM segna il pronostico uguale; diversa, si aggiunge senza cambiare la tabella", () => {
  const g = (selezione, esito) => ({ betwin: { pronostici: [{ ...mk("singola", "1X2", selezione, 50, esito), progetto: "betwin", scelte: [{ mercato: "1X2", selezione, prob: 50, quota: 1.9, esito }] }] } });
  const uguale = archivio(doc(doppie(), g("1", "won"))).partite[0];
  assert.deepEqual([di(uguale, "1X2").giocata, di(uguale, "1X2").quota, uguale.pron.length], [true, 1.9, 2]);
  const diversa = archivio(doc(doppie(), g("2", "lost"))).partite[0];
  assert.equal(diversa.pron.length, 3);
  assert.equal(diversa.celle[0].selezione, "1");
});

test("bollette e segnali live stanno solo per tipo", () => {
  const a = archivio(doc(doppie(), { totalcorner: { pronostici: [{ tipo: "segnale", sport: "Calcio", quando: "2026-12-26T15:00", evento: "A - B", scelte: [{ mercato: "Over/Under", selezione: "Over 0.5", esito: "won" }] }] },
    mista: { pronostici: [{ tipo: "bolletta", sport: "Misto", giorno: "2026-12-26", evento: "Mista", scelte: [{ mercato: "Multipla", selezione: "1 + X", prob: 60, quota: 1.6, esito: "lost" }] }] } }));
  assert.equal(a.partite.length, 1);
  assert.deepEqual(perTipologia(inFila(a)).map((t) => t.k), ["Calcio|1X2", "Calcio|Doppia chance", "Calcio|Live · Over/Under", "Misto|Bollette"]);
});

test("squadra, combo, rimborso, scarto e cartellini hanno la loro colonna", () => {
  const { partite: [p] } = archivio(doc([mk("segna_c", "Squadra segna", "Casa segna", 84, "won"), mk("segna2_c", "Squadra segna", "Casa over 1.5", 52, "won"), mk("combo_dc", "Combo", "1X + Over 1.5", 60, "won"),
    mk("combo_fav", "Combo", "1 + Over 1.5", 45, "won"), mk("rimborso", "Rimborso se pari", "1 rimborso se pari", 66, "won"), mk("handicap_gol", "Handicap gol", "1 vince di 2+", 28, "won"), mk("cart_o25", "Cartellini", "Over 2.5 cartellini", 81, "won", "4 cartellini")]));
  assert.deepEqual(p.celle.filter(Boolean).map((r) => r.selezione), ["Casa segna", "1X + Over 1.5", "1 rimborso se pari", "1 vince di 2+", "Over 2.5 cartellini"]);
});

test("menu Colonne: fuori quelle tolte e quelle senza pronostici", () => {
  const { partite } = archivio(doc([...doppie(), mk("over", "Over/Under", "Over 1.5", 69, "won")]));
  assert.deepEqual(colonneViste("Calcio", partite).map(([t, , k]) => [t, k]), [["1X2", 0], ["Doppia chance", 1], ["Over/Under 1.5", 2]]);
  assert.deepEqual(colonneViste("Calcio", partite, ["Doppia chance"]).map(([t]) => t), ["1X2", "Over/Under 1.5"]);
  assert.deepEqual(colonneViste("Pallavolo", []), []);
});

test("le celle dell'Archivio restano celle: nessuna regola generale cambia .ar-c", () => {
  const css = readFileSync(new URL("../css/app.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /(^|[},])\s*\.ar-c\s*[,{]/m);
});

test("conti, esiti e giorni", () => {
  assert.deepEqual(conta([{ esito: "won", prob: 60 }, { esito: "lost", prob: 50 }, { esito: "void", prob: 90 }, { esito: null, prob: 80 }]), { totale: 4, chiusi: 2, vinti: 1, persi: 1, pct: 50, previsti: 55 });
  const a = archivio(doc([...doppie(), ...doppie([null, null, null], null, { quando: "2026-12-27T13:30" })]));
  const gg = giorni(a.partite, "Calcio");
  assert.deepEqual(gg.map((g) => [g.giorno, g.n, g.chiuse]), [["2026-12-27", 1, 0], ["2026-12-26", 1, 1]]);
  assert.equal(giornoIniziale(gg), "2026-12-26");
  assert.deepEqual(perEsito(perTipologia(inFila(a))[0].righe).map((e) => [e.esito, e.vinti, e.chiusi]), [["1", 1, 1]]);
  assert.equal(tipoDi("Over/Under", "Over 2.5"), "Over/Under 2.5");
  assert.deepEqual([archivio(null).partite, archivio({}).altri], [[], []]);
});

test("mesi passati: pronostici.json vale per i giorni che copre, prima valgono i file dei mesi", () => {
  const riga = (giorno, esito) => ["mercati", "singola", "Calcio", `${giorno}T15:00`, giorno, "Roma - Lazio", "Serie A", [["over25", "Over/Under", "Over 2.5", 60, 1.8, esito, "2-1"], ["pt_o05", "Primo tempo", "Over 0.5 1T", 70, null, 0, "2-1 (1T 0-0)"]]];
  const file = [{ righe: [riga("2026-11-30", 1)] }, { righe: [riga("2026-12-20", 1), riga("2026-12-26", 0)] }];
  assert.deepEqual(daMese(file[0]).map((x) => [x.scelte[0].esito, x.risultato]), [["won", "2-1"], ["lost", "2-1 (1T 0-0)"]]);
  const vivo = doc(doppie());
  const gg = (mese) => archivio(conMesi(vivo, file, mese)).partite.map((p) => `${p.giorno} ${p.partita}`);
  assert.deepEqual(gg(""), ["2026-11-30 Roma - Lazio", "2026-12-20 Roma - Lazio", "2026-12-26 Aston Villa - Leeds"]);
  assert.deepEqual(gg("2026-11"), ["2026-11-30 Roma - Lazio"]);
  const [p] = archivio(conMesi(vivo, file, "2026-11")).partite;
  assert.deepEqual([p.risultato, p.primoTempo, p.conto.vinti, p.conto.chiusi], ["2-1", "0-0", 1, 2]);
  assert.deepEqual(archivio(conMesi(null, file, "2026-12")).partite.length, 2);
});

test("basket: la cella dice la squadra e che cosa ha fatto", () => {
  const p = { partita: "Miami Heat - Portland Trail Blazers", gol: [123, 129] };
  const c = (tipo, selezione, q = p) => Object.values(cellaBasket({ tipo, selezione }, q));
  assert.deepEqual(c("Handicap", "Miami Heat +13.5"), ["Heat +13.5", "persa di 6"]);
  assert.deepEqual(c("Handicap", "Portland Trail Blazers -3.5"), ["Trail Blazers -3.5", "vinta di 6"]);
  assert.deepEqual(c("Testa a testa", "Miami Heat"), ["Heat", "persa di 6"]);
  assert.deepEqual(c("Punti squadra", "Miami Heat over 106.5 punti"), ["Heat over 106.5", "123 punti"]);
  assert.deepEqual(c("Handicap", "Miami Heat +13.5", { ...p, gol: null }), ["Heat +13.5", ""]);
});

test("un segnale live riacceso e' una riga sola e si conta una volta, anche nei mesi passati", async () => {
  const { perTipo, ultimi } = await import("../js/storico.js");
  const sc = (esito) => [{ mercato: "Over/Under", selezione: "Over 0.5", esito }, { mercato: "1X2", selezione: "Arsenal", esito }];
  const s = (quando, evento, esito = "won") => ({ tipo: "segnale", sport: "Calcio", quando, giorno: quando.slice(0, 10), evento, risultato: "1-1", scelte: sc(esito) });
  const d = { progetti: { totalcorner: { pronostici: [s("2026-12-27T21:27", "Crystal Palace - Arsenal"), s("2026-12-27T21:05", "Crystal Palace - Arsenal"), s("2026-12-26T21:05", "Crystal Palace - Arsenal", "lost")] } } };
  const { altri } = archivio(d);
  assert.equal(altri.length, 4);
  assert.deepEqual([altri[0].quando, altri[0].riaccesi, altri[2].riaccesi], ["2026-12-27T21:05", ["2026-12-27T21:27"], undefined]);
  assert.equal(perTipo(d, "30", "2026-12-28").righe.find((r) => r.tipo === "Live · Over/Under").chiusi, 2);
  assert.equal(ultimi(d).length, 2);
  const riga = (ora) => ["totalcorner", "segnale", "Calcio", `2026-11-02T${ora}`, "2026-11-02", "A - B", "", [["over", "Over/Under", "Over 0.5", null, null, 1, ""]]];
  const passati = archivio(conMesi({ progetti: {} }, [{ righe: [riga("20:00"), riga("20:20")] }])).altri;
  assert.deepEqual([passati.length, passati[0].riaccesi], [1, ["2026-11-02T20:20"]]);
});
