import test from "node:test";
import assert from "node:assert/strict";
import { commento, trovaForma, conPresenze, scegli, rischiosa, nomeScelta } from "../js/commento.js";
import { normalizza } from "../js/strategia.js";
import { buildSections } from "../js/model.js";

const b = (v, n, p, gf, gs) => ({ g: v + n + p, v, n, p, gf, gs });
const sq = (pos, squadra, casa, fuori, forma = "") => ({ pos, squadra, pt: 0, g: casa.g + fuori.g, v: casa.v + fuori.v, n: casa.n + fuori.n, p: casa.p + fuori.p, casa, fuori, forma });
const leeds = sq(5, "Leeds", b(5, 3, 0, 15, 4), b(3, 3, 4, 12, 10), "WLWDW"), everton = sq(14, "Everton", b(3, 4, 2, 11, 10), b(1, 3, 5, 7, 15), "DLLLD");
const lega = { lega: "Premier League", righe: [leeds, everton] };
const COL = ["Sport", "Data", "Casa", "Ospite", "Giocate casa", "Giocate ospite", "Ultime casa", "Ultime ospite", "Precedenti", "Assenti casa", "Assenti ospite", "Ieri"];
const SEC = (...righe) => ({ colonne: COL, righe });
const S = normalizza({});
const scelta = (mercato, selezione, prob, quota, x = {}) => ({ sport: "Calcio", ref: "r", partita: "Leeds - Everton", mercato, selezione, prob, quota, valore: quota ? prob * quota - 100 : null, contrasti: [], consenso: 1, ...x });
const base = { sport: "calcio", partita: "Leeds - Everton", cl: { c: { lega, riga: leeds }, o: { lega, riga: everton } }, v: { xgC: 1.6, xgO: 0.7, p1: 56, p2: 17 }, scelte: [], strategia: S };

test("senza la sezione forma: classifica, casa e fuori, gol attesi", () => {
  const c = commento(base), prime = (t) => c.gruppi.find((g) => g.titolo === t).frasi;
  assert.deepEqual(c.gruppi.map((g) => g.titolo), ["Leeds in casa", "Everton fuori casa", "La sfida", "I gol"]);
  assert.deepEqual([prime("Leeds in casa")[0], prime("Everton fuori casa")[0], prime("I gol").at(-1)], ["Leeds è 5ª e ha vinto 3 delle ultime 5. In casa non ha mai perso (5 vittorie e 3 pareggi) e ha subito solo 4 gol in 8 partite.",
    "Everton è 14ª e non ha vinto nessuna delle ultime 5. In trasferta ha vinto solo 1 partita su 9 e ha segnato solo 7 gol in 9 partite.",
    "Il modello si aspetta pochi gol, circa 2,3 in tutto."]);
});

test("con la sezione forma: serie, precedenti; le serie solo se non manca nessuna partita", () => {
  const ospite = "C0-0;F0-2;C1-2;F1-1;F0-3;C2-2", riga = (g) => ["calcio", "2027-01-01 21:00", "Leeds", "Everton", "18", g, "F5-0;F0-1;C2-0;C1-1;C3-1", ospite, "2026-04-11 C1-0;2025-08-20 F1-1", "", "", ""];
  const con = (g) => { const c = commento({ ...base, forma: trovaForma(SEC(riga(g)), "calcio", "2027-01-01 21:00", "Leeds", "Everton") }); return [c.gruppi[0].frasi[0], c.gruppi[1].frasi[0], c.frasi.find((x) => x.startsWith("Ultimi"))]; };
  assert.match(con("18")[1], /^Everton è 14ª e non vince da almeno 6 partite\./);
  assert.match(con("12")[1], /^Everton è 14ª e non ha vinto nessuna delle ultime 5\./);
  assert.equal(con("18")[2], "Ultimi 2 precedenti: 1 vittoria di Leeds e 1 pareggio; l'ultimo (11/04/2026) è finito 1-0 per Leeds.");
});

test("una serie lunga quanto le partite note e' «almeno»", () => {
  const u = Array(20).fill("C1-0").join(";"), f = trovaForma(SEC(["calcio", "2027-01-01 21:00", "A", "B", "25", "0", u, "", "", "", "", ""]), "calcio", "2027-01-01 21:00", "A", "B");
  assert.equal(commento({ sport: "calcio", partita: "A - B", forma: f, scelte: [], strategia: S }).frasi[0], "A arriva da almeno 20 vittorie di fila e non ha subito gol nelle ultime 6.");
});

test("basket: assenti, in dubbio e seconda partita in due sere", () => {
  const f = trovaForma(SEC(["basket", "2027-01-02 02:00", "Kings", "Lakers", "0", "0", "", "", "", "A Uno (Out); B Due (rientro o nuovo); C Tre (ora in un'altra squadra)", "D Quattro (Day-To-Day)", "Kings"]), "basket", "2027-01-02 02:00", "Kings", "Lakers");
  assert.deepEqual(commento({ sport: "basket", partita: "Kings - Lakers", v: { tot: 226.4 }, scarto: "-7.4", forma: f, scelte: [], strategia: S }).frasi,
    ["Il modello si aspetta circa 226 punti in tutto e Lakers avanti di 7.", "Kings è alla seconda partita in due sere.", "Kings: assente A Uno.", "Lakers: in dubbio D Quattro."]);
});

const COL2 = [...COL, "Marcatori casa", "Marcatori ospite", "Valore rose"];
test("NBA: punti degli assenti e miglior marcatore disponibile", () => {
  const f = trovaForma({ colonne: COL2, righe: [["basket", "2027-01-02 01:30", "Pistons", "Magic", "0", "0", "", "", "", "Cade Cunningham (Out, 24.2); John Collins (Out, 12.2)", "Paolo Banchero (Out)", "", "Duncan Robinson 15.1; Daniss Jenkins 14.9", "Desmond Bane 19.3", ""]] }, "basket", "2027-01-02 01:30", "Pistons", "Magic");
  assert.deepEqual(commento({ sport: "basket", partita: "Pistons - Magic", forma: f, scelte: [], strategia: S }).frasi, ["Pistons: assenti Cade Cunningham (24,2 punti a partita) e John Collins (12,2).",
    "Magic: assente Paolo Banchero.", "Miglior marcatore disponibile: Duncan Robinson (15,1 punti a partita) per Pistons e Desmond Bane (19,3) per Magic."]);
});

test("NBA: chi e' in dubbio non passa per disponibile", () => {
  const f = trovaForma({ colonne: COL2, righe: [["basket", "2027-01-02 01:30", "Suns", "Knicks", "0", "0", "", "", "", "A Uno (Day-To-Day, 20.0)", "B Due (Day-To-Day, 25.6)", "", "A Uno 20.0", "B Due 25.6; C Tre 21.3", ""]] }, "basket", "2027-01-02 01:30", "Suns", "Knicks");
  assert.equal(commento({ sport: "basket", partita: "Suns - Knicks", forma: f, scelte: [], strategia: S }).frasi.at(-1), "Miglior marcatore disponibile: A Uno (20 punti a partita, in dubbio) per Suns e C Tre (21,3) per Knicks.");
});

test("calcio: assenti, in dubbio, marcatori e valore delle rose", () => {
  const riga = (...x) => trovaForma({ colonne: COL2, righe: [["calcio", "2027-01-01 21:00", "Leeds", "Everton", "0", "0", "", "", "", ...x]] }, "calcio", "2027-01-01 21:00", "Leeds", "Everton");
  const frasi = (...x) => commento({ sport: "calcio", partita: "Leeds - Everton", forma: riga(...x), scelte: [], strategia: S }).frasi;
  assert.deepEqual(frasi("B. Aaronson (Out); N. Okafor (In dubbio)", "A (Out); B (Out); C (Out); D (Out); E (Out)", "", "D. Calvert-Lewin 36; N. Okafor 22", "T. Barry 20", "482-449"),
    ["Leeds: assente Aaronson; in dubbio Okafor.", "Everton: assenti A, B, C e altri 2.", "Possono segnare: Calvert-Lewin 36% e Okafor 22% per Leeds; Barry 20% per Everton (stime Golviva).", "Valore delle rose: 482 milioni contro 449."]);
  assert.equal(frasi("", "", "", "", "", "482-449")[0], "Valore delle rose: 482 milioni contro 449 (dati Golviva).");
});

test("pallavolo: nomi scritti in un altro modo, stessa ora", () => {
  const s = SEC(["volley", "2027-01-01 18:00", "Fenerbahce Women", "Eczacibasi Women", "3", "3", "C3-0", "F0-3", "", "", "", ""]);
  assert.equal(trovaForma(s, "volley", "2027-01-01 18:00", "Fenerbahce W", "Eczacibasi W").casa.giocate, 3);
  assert.equal(trovaForma(s, "volley", "2027-01-01 20:00", "Fenerbahce W", "Eczacibasi W"), null);
  assert.equal(trovaForma(undefined, "volley", "2027-01-01 20:00", "A", "B"), null);
});

test("consiglio: prima la strategia, poi il piu' solido, sotto il 60% nessuno", () => {
  const dc = scelta("Doppia chance", "1X", 80, 1.18), u = scelta("Over/Under", "Under 3.5", 75, 1.28), dodici = scelta("Doppia chance", "12", 76, 1.3), v = scelta("1X2", "Leeds", 70, 1.5);
  assert.deepEqual(scegli([dc, u, v], S), { scelta: v, tipo: "strategia" });
  assert.deepEqual(scegli([dc, u, dodici], S), { scelta: u, tipo: "solido" });
  assert.equal(scegli([scelta("1X2", "Leeds", 50, 1.8)], S).tipo, "debole");
  assert.equal(scegli([scelta("Risultato esatto", "1-0", 90, 1.1), scelta("Cartellini", "Over 2.5 cartellini", 90, null)], S), null);
  assert.equal(commento({ ...base, scelte: [u] }).consiglio.nota, "La quota è un po' bassa: quella giusta sarebbe 1,34, meglio puntare poco.");
  assert.equal(commento({ ...base, scelte: [scelta("Multigol", "Multigol 1-3", 66.6, null)] }).consiglio.nota, "Manca la quota del bookmaker: quella indicata è calcolata dalla probabilità, conviene giocare solo se ne trovi una più alta.");
  const ng = scelta("Goal/No Goal", "No Goal", 54.8, 1.91);
  assert.equal(rischiosa([u, ng, scelta("Over/Under", "Over 2.5", 44, 2)], u), ng);
});

test("nomi delle scelte con le squadre", () => {
  const n = (m, s) => nomeScelta(scelta(m, s, 60, 1.5));
  assert.deepEqual([n("1X2", "2"), n("1X2", "Leeds"), n("1X2", "X"), n("Doppia chance", "X2"), n("Rimborso se pari", "1 rimborso se pari"), n("Totale punti", "Over 210.5")],
    ["Everton vincente", "Leeds vincente", "X (pareggio)", "X2 (Everton non perde)", "Leeds vincente, rimborso se pari", "Over 210.5 punti"]);
});

test("serie solo in casa o solo fuori", () => {
  const casa = { g: 6, v: 3, n: 2, p: 1, gf: 9, gs: 6 }, x = { ...leeds, g: 6, casa }, riga = (u) => ({ casa: { giocate: 6, ultime: u.split(";").map((t) => ({ dove: t[0], fatti: Number(t[1]), subiti: Number(t[3]) })), assenti: [] }, osp: { giocate: 0, ultime: [], assenti: [] }, precedenti: [] });
  const f = (u) => commento({ ...base, cl: { c: { lega, riga: x }, o: null }, forma: riga(u) }).frasi[0];
  assert.match(f("C1-1;C2-0;C1-1;C2-0;C3-0;C0-3"), /In casa non perde da 5 partite/);
  assert.match(f("F0-1;C2-0;F0-1;C2-1;C1-0;C0-1"), /In casa ha vinto le ultime 3/);
});

test("la sezione forma non diventa una voce del menu", () => {
  assert.deepEqual(buildSections({ sezioni: { forma: SEC(["calcio"]), x: { colonne: [], righe: [] } } }, null).map((s) => s.id), ["x"]);
});

test("NBA: le presenze nuove valgono sopra quelle della sera", () => {
  const f = trovaForma({ colonne: COL2, righe: [["basket", "2027-01-02 01:30", "Suns", "Knicks", "0", "0", "", "", "", "A Uno (Day-To-Day, 20.0); B Due (Out, 15.0); Z Vecchio (non gioca)", "", "Suns", "C Tre 12.0", "K Uno 21.3", ""]] }, "basket", "2027-01-02 01:30", "Suns", "Knicks");
  const g = trovaForma({ colonne: [...COL.slice(0, 4), "Giocatori casa", "Giocatori ospite"], righe: [["basket", "2027-01-02 01:30", "Suns", "Knicks", "B Due|Q|15.0|1.0|1.0|15.0|;C Tre|Q|12.0|1.0|1.0|12.0|;D Poco|P|2.0|1.0|1.0|2.0|Out;A Uno|F|20.0|1.0|1.0|20.0|Out", ""]] }, "basket", "2027-01-02 01:30", "Suns", "Knicks");
  const x = conPresenze(f, g);
  assert.deepEqual([x.casa.assenti.map((a) => `${a.nome} ${a.stato}`), x.casa.marcatori.map((m) => m.nome), x.casa.ieri], [["A Uno Out", "Z Vecchio non gioca"], ["B Due", "C Tre", "D Poco"], true]);
  assert.deepEqual([x.osp, conPresenze(f, null)], [f.osp, f]);
});

test("NBA: tutta la squadra da giocatori_nba.json; senza le colonne nuove nessun giocatore", () => {
  const r = ["basket", "2027-01-02 01:30", "Pistons", "Magic"], di = (c, x) => trovaForma({ colonne: c, righe: [x] }, "basket", "2027-01-02 01:30", "Pistons", "Magic");
  const f = di([...COL.slice(0, 4), "Giocatori casa", "Giocatori ospite"], [...r, "Cade Cunningham|Q|24.2|6.0|9.1|27.0|Day-To-Day;John Collins|F|12.2|7.0|1.0||Out", ""]);
  assert.deepEqual(f.casa.giocatori, [{ nome: "Cade Cunningham", ruolo: "Q", punti: 24.2, rimbalzi: 6, assist: 9.1, u5: 27, stato: "Day-To-Day" }, { nome: "John Collins", ruolo: "F", punti: 12.2, rimbalzi: 7, assist: 1, u5: null, stato: "Out" }]);
  assert.deepEqual([f.osp.giocatori, di(COL.slice(0, 4), r).casa.giocatori], [[], []]);
});
