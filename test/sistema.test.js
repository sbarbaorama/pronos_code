import test from "node:test";
import assert from "node:assert/strict";
import { vince, quoteEsatti, quotaGruppo, partiteSistema, proponiInsieme, proponiCoppia, proponiAlta, alternativeAlta, migliorFissa, suggerisciPartita, proposta, adatte, iniziali, suggerisci, copertura, tuttiGliIds, alternative, cornerPartita, nomeEsito, mercatoEsito, analisi, conti, testoGiocata } from "../js/sistema.js";
import { sezioniCalcio } from "../js/mercati.js";
import { buildUrl, sistemaParams } from "../js/bankbet.js";

const COL = ["Date", "League", "Home", "Away", "O1.5", "O2.5", "O3.5", "GG %", "xG H", "xG A", "Q.1", "Q.X", "Q.2", "Q.1X", "Q.X2", "Q.12", "Q.O1.5", "Q.U1.5", "Q.O2.5", "Q.U2.5", "Q.O3.5", "Q.U3.5", "Q.GG", "Q.NG", "Q.altre"];
const ESATTI = "E0-0=13;E1-0=9;E0-1=13;E1-1=7;E2-0=11;E0-2=19;E2-1=8.5;E1-2=12;E2-2=13;E3-0=19;E0-3=41;E3-1=15;E1-3=26;E3-2=23;E2-3=29;E3-3=41;E4-0=41;E4-1=34;E4-2=51;E0-4=101;T+0.5=1.3";
const CHIUSI = "E0-0=5;E1-0=5;E0-1=6;E1-1=7;E2-0=9;E0-2=13;E2-1=13;E1-2=17;E2-2=34;E3-0=26;E0-3=41;E3-1=34;E1-3=51;E3-2=67;E2-3=81"; // partita da pochi gol
const riga = (casa, x = {}) => { const d = { Date: "2026-12-27 15:00", League: "Serie B", Home: casa, Away: "Ospite", "O1.5": "78", "O2.5": "55", "O3.5": "32", "GG %": "60", "xG H": "1.8", "xG A": "1.2",
  "Q.1": "1.9", "Q.X": "3.6", "Q.2": "4", "Q.1X": "1.28", "Q.X2": "1.9", "Q.12": "1.25", "Q.O1.5": "1.2", "Q.U1.5": "4.5", "Q.O2.5": "1.75", "Q.U2.5": "2.1", "Q.O3.5": "2.9", "Q.U3.5": "1.4", "Q.GG": "1.65", "Q.NG": "2.2", "Q.altre": ESATTI, ...x }; return COL.map((c) => d[c] ?? ""); };
const feed = (...r) => [{ id: "calcio_dati", colonne: COL, righe: r }];
const [M] = partiteSistema(feed(riga("Casa")));
const G4 = "M4|2-2 / 2-3 / 3-2 / 3-3";
const SEGNI = ["1", "X", "2", "1X", "X2", "12"];
const vicino = (a, b, d = 1e-9) => assert.ok(Math.abs(a - b) < d, `${a} diverso da ${b}`);
const p = (f) => M.g.reduce((a, r, i) => a + r.reduce((b, x, j) => b + (f(i, j) ? x : 0), 0), 0);

test("vince: ogni pronostico sul risultato finale", () => {
  assert.ok(vince("1", 2, 1) && !vince("1", 1, 1) && vince("X2", 1, 1) && vince("12", 0, 1));
  assert.ok(vince("GG", 1, 1) && !vince("GG", 2, 0) && vince("NG", 2, 0) && vince("NG", 0, 0));
  assert.ok(vince("O2.5", 2, 1) && !vince("O2.5", 1, 1) && vince("U1.5", 1, 0) && !vince("U1.5", 1, 1));
  assert.ok(vince(G4, 3, 2) && !vince(G4, 2, 1));
  assert.ok(vince("M4|4-4 / Altro", 5, 0) && !vince("M4|4-4 / Altro", 4, 0));
});

test("la quota di un gruppo e' stimata dai risultati esatti, e manca se ne manca uno", () => {
  const e = quoteEsatti("E1-0=4;E2-0=8;T+0.5=1.3;Ex=2");
  assert.deepEqual(e, { "1-0": 4, "2-0": 8 });
  assert.equal(quotaGruppo("1-0 / 2-0", e), 2.667);
  assert.equal(quotaGruppo("1-0 / 3-0", e), null);
  assert.equal(quotaGruppo("4-4 / Altro", { "4-4": 100 }), null);
});

test("partiteSistema: una sola griglia per tutte le probabilita'; senza una quota quelle della VM, quote mancanti null, senza xG la partita non c'e'", () => {
  assert.equal(M.ref, "calcio|2026-12-27|casa - ospite");
  for (const [id, e] of Object.entries(M.es)) if (id[0] !== "C") vicino(e.p, p((i, j) => vince(id, i, j)));
  vicino(M.es["1X"].p, M.es["1"].p + M.es.X.p);
  assert.equal(partiteSistema(feed(riga("Casa", { "xG H": "" }))).length, 0);
  const [s] = partiteSistema(feed(riga("Casa", { "Q.GG": "", "Q.altre": "" })));
  vicino(s.es.GG.p, 0.6); vicino(s.es.NG.p, 0.4); vicino(s.es["U2.5"].p, 0.45);
  assert.equal(s.es.GG.q, null); assert.equal(s.es[G4].q, null);
});

test("senza quote il segno 1X2 viene dalla VM, anche quando sta nella sezione Segno 2", () => {
  const s2 = { id: "calcio_segno2", colonne: ["Date", "Home", "Away", "1 %", "X %", "2 %"], righe: [["2026-12-27 15:00", "Casa", "Ospite", "10", "20", "70"]] };
  vicino(partiteSistema([...feed(riga("Casa", { "Q.GG": "" })), s2])[0].es["2"].p, 0.7);
});

test("Escono insieme: i tre pronostici possono uscire tutti e il favorevole e' almeno al 60%", () => {
  const x = proponiInsieme(M);
  assert.equal(x.ids.length, 3);
  assert.ok(M.es[x.ids[0]].p >= 0.6 && M.es[x.ids[0]].q >= 1.25);
  vicino(x.voto, analisi(M, x.ids).tutti);
  assert.ok(x.voto > 0.1);
});

test("Escono insieme: il pronostico sui gol ha almeno il 50% e prende il risultato previsto, senno' la partita non si propone", () => {
  // Woking - Yeovil, 28/12/2026: previsto 1-2, ma usciva No Goal al 33%
  const P = ["1.0", "1.4", "2.2"].flatMap((h) => ["0.6", "1.1", "2.0"].map((a) => partiteSistema(feed(riga(`${h} ${a}`, { "xG H": h, "xG A": a })))[0]));
  const proposte = P.map((m) => [m, proponiInsieme(m)]).filter(([, x]) => x);
  assert.ok(proposte.length);
  for (const [m, { ids }] of proposte) { assert.ok(m.es[ids[1]].p >= 0.5); for (const id of ids) assert.ok(vince(id, ...esatto(m))); }
  for (const m of P) { const f = migliorFissa(m); if (f && f[0] !== "C") assert.ok(vince(f, ...esatto(m))); for (const id of alternative(m, [])) if (id[0] === "T") assert.ok(vince(id, ...esatto(m))); }
});

const esatto = (m) => m.esatto[0].split("-").map(Number);
test("il multi esiti proposto contiene il risultato esatto previsto ed e' il piu' probabile fra quelli", () => {
  // FC Porto - Nacional, 28/12/2026: previsto 2-0, ma usciva il gruppo 0-0 / 1-0 / 0-1
  const [porto] = partiteSistema(feed(riga("FC Porto", { "xG H": "2.43", "xG A": "0.58", "O1.5": "80.2", "O2.5": "57.8", "O3.5": "35.4", "GG %": "39.9", "Q.1": "1.09", "Q.X": "11", "Q.2": "19", "Q.1X": "1.02", "Q.X2": "8", "Q.12": "1.05", "Q.O1.5": "1.08", "Q.U1.5": "8", "Q.O2.5": "1.33", "Q.U2.5": "3.4", "Q.O3.5": "1.8", "Q.U3.5": "1.91", "Q.GG": "2.38", "Q.NG": "1.53",
    "Q.altre": "E1-0=10;E2-0=6.5;E2-1=12;E3-0=6.5;E3-1=11;E3-2=34;E4-0=8;E4-1=15;E0-0=26;E1-1=21;E2-2=41;E0-1=41;E0-2=101;E0-3=401;E1-2=41;E1-3=151;E2-3=101;E3-3=101;E4-2=41;C+7.5=1.3;C-7.5=3.4" })));
  assert.equal(porto.esatto[0], "2-0");
  assert.equal(proponiAlta(porto).ids[1], "M3|1-0 / 2-0");
  assert.equal(sezioniCalcio(feed(riga("FC Porto", { "xG H": "2.43", "xG A": "0.58" }))).find((s) => s.id === "calcio_esatto").righe[0][4], "2-0"); // lo stesso che si legge in «Risultato esatto»
  for (const [f, min, max] of [[proponiAlta, 3.5, 6.5], [proponiCoppia, 3.5, 99], [proponiInsieme, 2.5, 99]]) for (const m of [M, porto]) {
    const g = f(m)?.ids.at(-1);
    if (!g) continue;
    assert.ok(vince(g, ...esatto(m)));
    if (f === proponiAlta) for (const [id, e] of Object.entries(m.es)) if (id[0] === "M" && vince(id, ...esatto(m)) && e.q >= min && e.q <= max && e.p * e.q <= 1.25) assert.ok(e.p <= m.es[g].p + 1e-9);
  }
});

test("Con copertura: un pronostico affidabile sui gol e un multi esiti a quota alta", () => {
  const { ids: [a, b], voto } = proponiCoppia(M);
  assert.ok(M.es[a].p >= 0.5 && M.es[a].q >= 1.5 && M.es[b].p >= 0.15 && M.es[b].q >= 3.5);
  assert.ok(![...SEGNI, "O3.5"].includes(a) && a[0] !== "M" && b[0] === "M");
  vicino(voto, p((i, j) => vince(a, i, j) && vince(b, i, j)) * (M.es[a].q + M.es[b].q));
  // nessun altro pronostico ammesso e' piu' probabile
  for (const [x, ex] of Object.entries(M.es)) {
    if (SEGNI.includes(x) || x[0] === "M" || x[0] === "C" || x === "O3.5" || ex.p * ex.q > 1.25 || !(ex.p >= 0.5 && ex.q >= 1.5) || !vince(x, ...esatto(M))) continue;
    assert.ok(ex.p <= M.es[a].p + 1e-9);
  }
  assert.ok(M.es[a].p * M.es[a].q <= 1.25 && M.es[b].p * M.es[b].q <= 1.25); // stime troppo lontane dalla quota escluse
  // una partita chiusa e una aperta non ricevono gli stessi pronostici
  const [C] = partiteSistema(feed(riga("Chiusa", { "xG H": "0.9", "xG A": "0.7", "GG %": "38", "O1.5": "50", "O2.5": "25", "O3.5": "9", "Q.U1.5": "2.4", "Q.U2.5": "1.5", "Q.NG": "1.6", "Q.GG": "2.3", "Q.altre": CHIUSI })));
  assert.notDeepEqual(proponiCoppia(C).ids, [a, b]);
  assert.equal(proponiCoppia(partiteSistema(feed(riga("Senza quote", Object.fromEntries(COL.filter((c) => c[0] === "Q").map((c) => [c, ""])))))[0]), null);
});

test("Da zero, pronostici suggeriti: 2 o 3, con la copertura compresa o senza", () => {
  const P = partiteSistema(feed(riga("A"), riga("B", { "GG %": "70" }), riga("C", { "GG %": "40", "xG H": "1", "xG A": "0.8", "O1.5": "60", "O2.5": "35" }), riga("D", { "xG H": "2.4", "xG A": "0.7", "Q.1": "1.5" })));
  let terzi = 0;
  for (const m of P) {
    const coppia = proponiCoppia(m).ids;
    assert.deepEqual(suggerisciPartita(m, 2, null), { ids: coppia, cop: null });
    assert.deepEqual(suggerisciPartita(m, 3, "Equilibrata"), { ids: coppia, cop: "Equilibrata" });
    assert.deepEqual(suggerisciPartita(m, 2, "Equilibrata"), { ids: coppia.slice(0, 1), cop: "Equilibrata" });
    const { ids } = suggerisciPartita(m, 3, null);
    assert.deepEqual(ids.slice(0, 2), coppia);
    if (ids.length < 3) continue;
    terzi++;
    assert.ok(analisi(m, ids).tutti > 0 && m.es[ids[2]].p >= 0.5 && m.es[ids[2]].q >= 1.25);
    // mai la stessa scommessa due volte: due linee dei gol, o un pronostico compreso nell'altro
    assert.ok(!(/^[OUT]/.test(ids[0]) && /^[OUT]/.test(ids[2])));
    const solo = (x, y) => m.g.some((r, i) => r.some((_, j) => vince(x, i, j) && !vince(y, i, j)));
    assert.ok(solo(ids[0], ids[2]) && solo(ids[2], ids[0]));
  }
  assert.ok(terzi > 0);
  const [vuota] = partiteSistema(feed(riga("Senza quote", Object.fromEntries(COL.filter((c) => c[0] === "Q").map((c) => [c, ""])))));
  assert.equal(suggerisciPartita(vuota, 3, null), null);
});

test("nessuna proposta gioca tutti i risultati: mai Goal e No Goal, o Under e Over della stessa linea", () => {
  // quote alte da tutte e due le parti: l'opposto ripagherebbe, ma cosi' si perde sempre
  const P = ["45", "50", "55", "60", "70"].flatMap((gg) => ["1.2", "1.7"].flatMap((casa) => partiteSistema(feed(riga(`GG ${gg} ${casa}`, { "GG %": gg, "xG H": casa, "Q.GG": "1.7", "Q.NG": "2.05", "Q.O2.5": "1.95", "Q.U2.5": "2.05" })))));
  for (const m of P) {
    for (const [a, b] of [["GG", "NG"], ["O2.5", "U2.5"]]) for (const [x, y] of [[a, b], [b, a]]) assert.ok(suggerisci(m, [x]).every((s) => s.id !== y));
    for (const id of ["GG", "NG", "O2.5", "U2.5"]) for (const s of suggerisci(m, [id])) assert.ok(analisi(m, [id, s.id]).almenoUno <= 0.9 + 1e-9);
    for (const n of [2, 3]) for (const cop of [null, "Equilibrata", "Copre di più", "Quota più alta"]) {
      const x = suggerisciPartita(m, n, cop);
      if (x) assert.ok(analisi(m, tuttiGliIds(m, x)).almenoUno <= 0.9 + 1e-9);
    }
  }
});

test("Probabile + quota alta: un pronostico probabile e un multi esiti a quota alta che possono uscire insieme", () => {
  const regole = (m) => {
    const { ids: [a, b], voto } = proponiAlta(m), x = analisi(m, [a, b]);
    assert.ok(m.es[a].p >= 0.65 && m.es[a].q >= 1.25 && a[0] !== "M" && !a.startsWith("C-"));
    assert.ok(b[0] === "M" && m.es[b].q >= 3.5 && m.es[b].q <= 6.5);
    for (const id of [a, b]) assert.ok(m.es[id].p * m.es[id].q <= 1.25);
    assert.ok(x.tutti >= 0.1 - 1e-9 && x.almenoUno <= 0.9 + 1e-9);
    assert.ok(voto > 0);
    return a;
  };
  assert.notEqual(regole(M)[0], "C");
  // un over corner molto probabile tiene vivo il sistema piu' spesso di un pronostico sui gol
  const [K] = partiteSistema(feed(riga("Corner", { "Q.altre": `${ESATTI};C+7.5=1.25;C-7.5=3.75` })));
  assert.equal(regole(K), "C+7.5");
  // al suo posto si propongono pronostici probabili sui gol, sempre compatibili con la stessa quota alta
  const ids = proponiAlta(K).ids, altre = alternativeAlta(K, ids);
  assert.ok(altre.length && altre.every((a) => !ids.includes(a) && K.es[a].p >= 0.65 && analisi(K, [a, ids[1]]).tutti >= 0.1 - 1e-9));
  const [vuota] = partiteSistema(feed(riga("Senza quote", Object.fromEntries(COL.filter((c) => c[0] === "Q").map((c) => [c, ""])))));
  assert.equal(proponiAlta(vuota), null);
  const P = partiteSistema(feed(riga("A"), riga("B", { "GG %": "70" }), riga("C"), riga("D"), riga("E")));
  assert.ok(Object.values(proposta(adatte(P, "alta"), P, "alta", 4, 1, "2")).map((x) => x.ids.length).join() === "2,2,2,1");
});

test("iniziali: con la copertura uno degli esiti e' lei", () => {
  const P = partiteSistema(feed(riga("A"), riga("B", { "GG %": "70" }), riga("C", { "GG %": "40" }), riga("D"), riga("E"), riga("F")));
  const s = iniziali(adatte(P, "copertura"), "copertura", 5, "misto", "Equilibrata");
  assert.deepEqual(Object.values(s).map((x) => x.ids.length), [2, 2, 2, 1, 1]);
  assert.ok(Object.values(s).every((x) => x.cop === "Equilibrata"));
  assert.deepEqual(Object.values(iniziali(adatte(P, "insieme"), "insieme", 4, "misto", "x")).map((x) => [x.ids.length, x.cop]), [[3, null], [3, null], [3, null], [2, null]]);
});

test("fisse: il pronostico piu' sicuro di qualsiasi mercato, segni compresi, su partite diverse da quelle con piu' esiti", () => {
  const P = partiteSistema(feed(...["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((c) => riga(c, { "O1.5": "90", "Q.O1.5": "1.3" }))));
  const id = migliorFissa(P[8]);
  assert.equal(id, "O1.5");
  assert.ok(SEGNI.includes(migliorFissa(partiteSistema(feed(riga("Senza Over 1.5", { "Q.O1.5": "" })))[0])));
  assert.ok(P[8].es[id].p >= 0.65 && P[8].es[id].q >= 1.25);
  const v = Object.values(proposta(adatte(P, "copertura"), P, "copertura", 8, 3, "3", "Equilibrata"));
  assert.deepEqual(v.map((x) => [x.ids.length, !!x.fissa]), [...Array(5).fill([2, false]), ...Array(3).fill([1, true])]);
  // senza un pronostico sicuro nessuna fissa: meglio una partita in meno
  const deboli = partiteSistema(feed(...["A", "B"].map((c) => riga(c, { "Q.1X": "", "Q.12": "", "Q.O1.5": "", "Q.U3.5": "" }))));
  assert.equal(migliorFissa(deboli[0]), null);
  assert.equal(Object.keys(proposta(adatte(deboli, "copertura"), deboli, "copertura", 2, 1, "3", "Equilibrata")).length, 1);
});

test("suggerisci: la copertura ripaga la partita e salva una parte vera dei casi persi", () => {
  for (const ids of [["GG", G4], ["O2.5", "O3.5"], ["O2.5"], ["1", "GG"]]) {
    const s = suggerisci(M, ids), perde = (i, j) => !ids.some((id) => vince(id, i, j));
    assert.ok(s.length, ids.join());
    for (const x of s) {
      vicino(x.s, p((i, j) => perde(i, j) && vince(x.id, i, j)) / p(perde));
      assert.ok(!ids.includes(x.id) && x.q >= ids.length + 1 && x.s >= 0.3);
      assert.ok(ids.some((id) => SEGNI.includes(id)) || !SEGNI.includes(x.id));
    }
    assert.equal(new Set(s.map((x) => x.id)).size, s.length);
  }
  assert.deepEqual(suggerisci(M, []), []);
  assert.deepEqual(suggerisci(M, ["GG", "NG"]), []); // niente da coprire
});

test("mai la stessa scommessa due volte: Over 2.5 non va con Over 3.5, ne' Under 2.5 con l'Under 1.5 scritto come multi esiti", () => {
  const alto = partiteSistema(feed(riga("Aperta", { "O2.5": "55", "Q.O2.5": "2.2", "O3.5": "31", "Q.O3.5": "4" })))[0];
  assert.equal(proponiCoppia(alto).ids[1][0], "M");
  const basso = partiteSistema(feed(riga("Chiusa", { "xG H": "0.8", "xG A": "0.7", "O1.5": "45", "O2.5": "21", "O3.5": "8", "GG %": "30", "Q.U2.5": "1.55", "Q.U1.5": "", "Q.NG": "", "Q.GG": "", "Q.U3.5": "", "Q.altre": CHIUSI })))[0];
  assert.equal(proponiCoppia(basso)?.ids[0], "U2.5");
  assert.notEqual(proponiCoppia(basso).ids[1], "M5|0-0 / 1-0 / 0-1");
});

test("la copertura prende il risultato scoperto piu' probabile quando si puo'", () => {
  const ids = ["O2.5", "M4|2-2 / 2-3 / 3-2 / 3-3"], s = suggerisci(M, ids);
  // con meno di tre gol il piu' probabile e' l'1-1
  assert.ok(s.length && s.every((x) => vince(x.id, 1, 1)));
  // se nessuna copertura che ripaga lo prende, restano le altre
  const senza = { ...M, es: Object.fromEntries(Object.entries(M.es).filter(([id]) => ids.includes(id) || !vince(id, 1, 1))) };
  assert.ok(suggerisci(senza, ids).length);
});

test("mai tutti i risultati in perdita: con 1X e 1 il 2 a quota bassa non e' una copertura", () => {
  const [C] = partiteSistema(feed(riga("Coventry", { "Q.1": "4.5", "Q.1X": "2.15", "Q.2": "1.67", "Q.X2": "1.2" })));
  assert.ok(!suggerisci(C, ["1X", "1"]).some((x) => x.id === "2"));
  for (const x of adatte([C, M], "copertura")) {
    const ids = [...x.ids, copertura(x.m, { ids: x.ids, cop: "Equilibrata" })].filter(Boolean);
    assert.ok(analisi(x.m, ids).almenoUno < 0.97);
  }
});

test("la copertura cambia con i pronostici scelti", () => {
  assert.equal(copertura(M, { ids: ["GG"], cop: null }), null);
  const a = copertura(M, { ids: ["O2.5"], cop: "Copre di più" }), b = copertura(M, { ids: ["U2.5"], cop: "Copre di più" });
  assert.ok(a && b && a !== b);
  assert.equal(copertura(M, { ids: ["1", "X2"], cop: "Equilibrata" }), null);
});

test("analisi: quante volte si incassa almeno quanto giocato sulla partita", () => {
  // 1X a 2,15, 1 a 4,50 e 2 a 1,67 con tre puntate uguali: si va in pari solo quando vince la casa
  vicino(analisi(M, ["1X", "1", "2"], [2.15, 4.5, 1.67]).ripaga, p((i, j) => i > j));
  assert.equal(analisi(M, ["1", "GG"], [2, null]).ripaga, null);
});

test("conti: colonne, spesa, incasso massimo e probabilita' su un caso fatto a mano", () => {
  const g = [[0.25, 0.25], [0.25, 0.25]], m = { g }; // 0-0, 0-1, 1-0, 1-1 alla pari
  const c = conti([{ m, ids: ["1", "X"], quote: [4, 2] }, { m, ids: ["GG", "NG"], quote: [4, 1.5] }], 0.5);
  assert.equal(c.colonne, 4); assert.equal(c.spesa, 2);
  vicino(c.vincere, 0.75); // il 2 (0-1) della prima perde, la seconda vince sempre
  vicino(c.max, 8); vicino(c.pMax, 0.25 * 0.25); // 4 x 4 x 0,50
  // valori: 4x4=16, 4x1,5=6, 2x4=8, 2x1,5=3; servono almeno 4 colonne
  vicino(c.riprendere, 0.25 + 0.5 * 0.25);
  assert.equal(c.dieci, 0);
});

test("conti: una quota mancante toglie gli incassi ma non colonne e probabilita' di vincere", () => {
  const c = conti([{ m: M, ids: ["1", "GG"], quote: [1.9, null] }], 0.05);
  assert.equal(c.mancano, 1); assert.equal(c.max, null); assert.equal(c.riprendere, null);
  assert.equal(c.colonne, 2); vicino(c.vincere, analisi(M, ["1", "GG"]).almenoUno);
  assert.equal(conti([], 0.05).colonne, 0);
});

test("conti: con molte partite resta veloce e le probabilita' restano giuste", () => {
  const ids = ["1", "GG", G4, "U2.5", "X"], x = { m: M, ids, quote: ids.map((id) => M.es[id].q) }, t = Date.now();
  const c = conti(Array(12).fill(x), 0.05);
  assert.ok(Date.now() - t < 2000);
  assert.ok(c.riprendere > 0 && c.riprendere < c.vincere && c.dieci <= c.riprendere);
  vicino(c.vincere, analisi(M, ids).almenoUno ** 12);
});

test("testoGiocata: una riga per partita con il nome del mercato multi esiti", () => {
  assert.equal(testoGiocata([{ m: M, ids: ["1X", "GG", G4] }]), "Casa - Ospite: 1X | Goal | Multi esiti 4 2-2/2-3/3-2/3-3");
  assert.equal(testoGiocata([{ m: M, ids: ["1X"] }]), "Casa - Ospite: 1X (fissa)");
});

const CORNER = "C+8.5=1.5;C-8.5=2.5;C+9.5=1.9;C-9.5=1.9;C+10.5=2.6;C-10.5=1.47;C+20.5=50";
const [K] = partiteSistema(feed(riga("Corner", { "Q.altre": `${ESATTI};${CORNER}` })));

test("multigol: esce per i gol totali, con la quota stimata dalle quote del bookmaker", () => {
  assert.ok(vince("T2-4", 1, 1) && vince("T2-4", 2, 2) && !vince("T2-4", 1, 0) && !vince("T2-4", 3, 2));
  vicino(M.es["T2-4"].p, p((i, j) => i + j >= 2 && i + j <= 4));
  // 2-3 gol = Over 1.5 meno Over 3.5 del bookmaker, senza margine, piu' l'8% della stima
  const over = (a, b) => 1 / a / (1 / a + 1 / b);
  vicino(M.es["T2-3"].q, 1 / ((over(1.2, 4.5) - over(2.9, 1.4)) * 1.08), 0.01);
  assert.ok(M.es["T1-5"].q < M.es["T1-3"].q);
  assert.equal(partiteSistema(feed(riga("Senza", { "Q.U3.5": "" })))[0].es["T2-4"].q, null);
  assert.equal(nomeEsito(M, "T2-4"), "Multigol 2-4"); assert.equal(mercatoEsito("T2-4"), "Multigol");
});

test("corner: probabilita' dalle quote senza margine, solo linee con Over e Under", () => {
  const { es, c } = cornerPartita(CORNER);
  assert.deepEqual(Object.keys(es).sort(), ["C+10.5", "C+8.5", "C+9.5", "C-10.5", "C-8.5", "C-9.5"]);
  vicino(es["C+9.5"].p, 0.5); vicino(es["C+8.5"].p + es["C-8.5"].p, 1);
  vicino(c.reduce((a, x) => a + x[1], 0), 1);
  for (const id of Object.keys(es)) vicino(c.reduce((a, [n, x]) => a + (vince(id, 0, 0, n) ? x : 0), 0), es[id].p);
  assert.deepEqual(cornerPartita("E1-0=7"), { es: {}, c: null });
  assert.equal(nomeEsito(K, "C-9.5"), "Under 9.5 corner"); assert.equal(mercatoEsito("C-9.5"), "Corner");
});

test("i corner si combinano con i gol come eventi indipendenti", () => {
  const a = analisi(K, ["GG", "C+9.5"], [1.65, 1.9]), g = p((i, j) => i && j);
  vicino(a.tutti, g * 0.5); vicino(a.almenoUno, 1 - (1 - g) * 0.5);
  vicino(a.ripaga, g * 0.5); // da soli 1,65 e 1,90 non ripagano due puntate
  assert.equal(a.presi[1][1], 1); // la tabella conta solo i pronostici sul risultato
  const c = conti([{ m: K, ids: ["GG", "C+9.5"], quote: [1.65, 1.9] }], 1);
  vicino(c.vincere, a.almenoUno); vicino(c.pMax, a.tutti); vicino(c.max, 3.55);
  // i corner non coprono i gol, ma un pronostico sui corner puo' avere una copertura
  assert.ok(suggerisci(K, ["GG", G4]).every((x) => x.id[0] !== "C"));
  assert.ok(suggerisci(K, ["C+9.5", G4]).every((x) => x.id[0] !== "C"));
  assert.ok(suggerisci(K, ["C+9.5"]).every((x) => x.q >= 2 && x.s >= 0.3));
});

test("alternative: un multigol e un corner, mai quelli gia' scelti", () => {
  const l = alternative(K, []);
  assert.deepEqual(l.map((id) => id[0]), ["T", "C"]);
  assert.ok(l.every((id) => K.es[id].p >= 0.5 && K.es[id].q >= 1.5));
  assert.ok(!alternative(K, l).some((id) => l.includes(id)));
  assert.ok(alternative(M, []).every((id) => id[0] !== "C")); // senza quote niente corner
});

test("sistemaParams: tutti i pronostici di ogni partita con i nomi di BankBet", () => {
  const [a, b] = partiteSistema(feed(riga("Casa"), riga("Altra")));
  const p = sistemaParams([{ m: a, ids: ["O2.5", G4, "T2-4"], quote: [1.75, 6.1, null] }, { m: b, ids: ["1"], quote: [1.9] }], 0.05, { stimata: (m, id) => /^[MT]/.test(id), vincere: 0.4 });
  assert.equal(p.ev, "Sistema 27/12 (2 partite)");
  assert.equal(p.date, "2026-12-27"); assert.equal(p.col, "0.05"); assert.match(p.note, /40%/);
  assert.deepEqual(JSON.parse(p.sis), [
    { e: "Casa - Ospite", q: "2026-12-27 15:00", p: [{ m: "Over/Under", s: "Over 2.5", o: 1.75 }, { m: "Multi esiti 4", s: "2-2/2-3/3-2/3-3", o: 6.1, x: 1 }, { m: "Multigol", s: "Multigol 2-4", o: 0 }] },
    { e: "Altra - Ospite", q: "2026-12-27 15:00", p: [{ m: "1X2", s: "1", o: 1.9 }] }]);
  assert.equal(new URLSearchParams(buildUrl(p).split("#new?")[1]).get("sis"), p.sis);
});
