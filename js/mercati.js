// Mercati calcolati dall'app con i numeri che la VM pubblica gia' (nessun dato nuovo, nessuna chiamata a pagamento).
// Ogni funzione restituisce una sezione nel formato del feed ({id, titolo, sport, colonne, righe, calcolata}), cosi'
// le nuove scelte passano dagli stessi adattatori, filtri, multipla e scheda partita delle sezioni della VM.
//   calcio:    doppia chance, multigol, under, over 2.5 / 3.5, primo tempo, risultato esatto anche multi esiti, squadra segna, combo e handicap  (dagli xG e dal modello 1X2 della VM)
//   pallavolo: risultato in set                                                (dalla probabilita' di vittoria)
//   basket:    handicap e punti di squadra                                     (da scarto e punti previsti)
// Quote del bookmaker solo per doppia chance e under (le scarica gia' Betwin); per gli altri si mostra la quota equa
// (100 / probabilita'), calcolata.

export const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return v === null || v === undefined || v === "" || !Number.isFinite(n) ? null : n; };
const r1 = (x) => Math.round(x * 10) / 10;
const pc = (x) => r1(x * 100);
const equa = (p) => (p > 0 ? Math.round(10000 / p) / 100 : null);
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const chiave = (quando, casa, osp) => `${String(quando ?? "").slice(0, 10)}|${norm(casa)}|${norm(osp)}`;

export function righe(sec) {
  const c = sec?.colonne || [];
  return (sec?.righe || []).map((r) => Object.fromEntries(c.map((k, i) => [k, r[i]])));
}

// --- distribuzioni -----------------------------------------------------------------------------
const poisson = (l, max) => { const p = [Math.exp(-l)]; for (let k = 1; k <= max; k++) p.push(p[k - 1] * l / k); return p; };

// Probabilita' dei risultati (gol casa, gol ospite) con due Poisson sugli xG e la correzione di Dixon e Coles sui
// punteggi bassi (0-0, 1-0, 0-1, 1-1), che con due Poisson indipendenti escono un po' sbagliati. rho = -0,13 e' il
// valore tipico dei campionati europei. Restituisce una matrice normalizzata (somma 1).
export function griglia(xgC, xgO, { rho = -0.13, max = 10 } = {}) {
  if (!(xgC > 0) || !(xgO > 0)) return null;
  const a = poisson(xgC, max), b = poisson(xgO, max), g = [];
  let tot = 0;
  for (let i = 0; i <= max; i++) {
    g.push([]);
    for (let j = 0; j <= max; j++) {
      let t = 1;
      if (i === 0 && j === 0) t = 1 - xgC * xgO * rho;
      else if (i === 0 && j === 1) t = 1 + xgC * rho;
      else if (i === 1 && j === 0) t = 1 + xgO * rho;
      else if (i === 1 && j === 1) t = 1 - rho;
      const p = Math.max(0, a[i] * b[j] * t);
      g[i].push(p); tot += p;
    }
  }
  return g.map((r) => r.map((p) => p / tot));
}
export const somma = (g, f) => { let s = 0; g.forEach((r, i) => r.forEach((p, j) => { if (f(i, j)) s += p; })); return s; };

// I primi n risultati esatti [punteggio, probabilita'], il primo e' il pronostico. Il punteggio piu' probabile in assoluto
// e' quasi sempre 1-1 (64% dei pronostici contro il 12% dei finali, su 477 partite di novembre e dicembre 2026) anche dove
// e' favorita una squadra: i punteggi con cui vince sono tanti e si dividono la sua probabilita'. Il pronostico e' quindi
// il punteggio piu' probabile fra quelli del segno previsto (1, X o 2); il segno e' X se e' il piu' probabile o se 1 e 2
// distano meno di SCARTO_PARI. Gli altri sono i piu' probabili fra quelli rimasti, qualunque sia il segno.
// Stessa regola di betting_max/core/mercati.py.
const SCARTO_PARI = 0.05;
export function risultatiEsatti(g, [p1, px, p2], n = 3) {
  const segno = px >= Math.max(p1, p2) || Math.abs(p1 - p2) < SCARTO_PARI ? 0 : p1 > p2 ? 1 : -1;
  const ris = g.flatMap((r, i) => r.map((q, j) => [`${i}-${j}`, q, Math.sign(i - j)])).sort((a, b) => b[1] - a[1]);
  const primo = ris.find((x) => x[2] === segno);
  return [primo, ...ris.filter((x) => x !== primo)].slice(0, n).map(([sel, q]) => [sel, q]);
}

// --- calcio: una sola fonte di probabilita' ------------------------------------------------------
// La griglia g riportata a quello che dicono le quote Bet365 tolto il margine: segno, numero di gol e Goal / No Goal si aggiustano a
// turno finche' tornano tutti. q(id) = quota di "1", "GG", "O2.5"...; null se ne manca una.
const QUOTE_GRIGLIA = ["1", "X", "2", "GG", "NG", "O1.5", "U1.5", "O2.5", "U2.5", "O3.5", "U3.5"];
export function grigliaQuote(g, q) {
  if (QUOTE_GRIGLIA.some((id) => !(q(id) > 1))) return null;
  const quote = (...ids) => { const t = ids.reduce((a, id) => a + 1 / q(id), 0); return ids.map((id) => 1 / q(id) / t); };
  const o1 = quote("O1.5", "U1.5")[0], o2 = Math.min(o1, quote("O2.5", "U2.5")[0]), o3 = Math.min(o2, quote("O3.5", "U3.5")[0]);
  const vincoli = [[(i, j) => (i > j ? 0 : i === j ? 1 : 2), quote("1", "X", "2")], [(i, j) => Math.max(0, Math.min(3, i + j - 1)), [1 - o1, o1 - o2, o2 - o3, o3]], [(i, j) => (i && j ? 0 : 1), quote("GG", "NG")]];
  for (let giro = 0; giro < 30; giro++) for (const [classe, voluta] of vincoli) {
    const ora = voluta.map(() => 0);
    g.forEach((r, i) => r.forEach((p, j) => { ora[classe(i, j)] += p; }));
    g = g.map((r, i) => r.map((p, j) => { const k = classe(i, j); return ora[k] ? (p * voluta[k]) / ora[k] : 0; }));
  }
  const t = somma(g, () => true);
  return g.map((r) => r.map((p) => p / t));
}

// Le probabilita' di una partita di calcio_dati, uguali in tutta l'app: {g, p: [p1, px, p2], gg, o: {"1.5", "2.5", "3.5"}, unica}.
// Con xG e quote Bet365 (unica = true) la griglia e' la media fra quella dagli xG della VM e la stessa riportata alle quote, e tutto il resto si legge
// da li': su 496 partite di dicembre 2026 sbaglia meno dei soli calcoli della VM su segno, Goal, Over e risultato esatto. Senza una quota restano i
// numeri della VM (vm1x2 = 1-X-2 dei suoi modelli, se c'e'); null dove il dato manca. Stesse regole di betting_max/core/mercati.py.
const segni = (g) => [somma(g, (i, j) => i > j), somma(g, (i, j) => i === j), somma(g, (i, j) => i < j)];
export function modelloCalcio(d, vm1x2 = null) {
  const vm = griglia(num(d["xG H"]), num(d["xG A"])), book = vm && grigliaQuote(vm, (id) => num(d[`Q.${id}`]));
  if (book) {
    const g = vm.map((r, i) => r.map((x, j) => (x + book[i][j]) / 2)), over = (l) => somma(g, (i, j) => i + j > l);
    return { g, p: segni(g), gg: somma(g, (i, j) => i > 0 && j > 0), o: { "1.5": over(1.5), "2.5": over(2.5), "3.5": over(3.5) }, unica: true };
  }
  const v = (c) => { const x = num(d[c]); return x === null ? null : x / 100; };
  return { g: vm, p: vm1x2 || (vm && segni(vm)), gg: v("GG %"), o: { "1.5": v("O1.5"), "2.5": v("O2.5"), "3.5": v("O3.5") }, unica: false };
}

// Le sezioni della VM che mostrano Over e Goal, con le probabilita' di modelloCalcio: calcio_dati, Over 1.5 e Goal / No Goal. Da chiamare subito
// dopo buildSections. Non cambiano le favorite e i segni (la loro «Finale %» della VM e' gia' una media con le quote) ne' le scelte del piano.
export function conProbabilitaUniche(sections) {
  const modelli = new Map();
  for (const d of righe(sections.find((s) => s.id === "calcio_dati"))) { const m = modelloCalcio(d); if (m.unica) modelli.set(chiave(d.Date, d.Home, d.Away), m); }
  if (!modelli.size) return sections;
  const over = (m) => ({ "O1.5": pc(m.o["1.5"]), "O2.5": pc(m.o["2.5"]), "O3.5": pc(m.o["3.5"]) });
  const goal = (m, r) => {
    // la sezione sceglie il lato piu' probabile: se cambia, la quota del bookmaker e' quella dell'altro lato
    const pick = m.gg >= 0.5 ? "Goal" : "No Goal", p = pc(Math.max(m.gg, 1 - m.gg)), q = num(pick === r.Pick ? r["Q.Bet365"] : r[pick === "Goal" ? "Q.GG" : "Q.NG"]);
    return { Pick: pick, "Prob %": p, "Q.fair": equa(p), "Q.Bet365": q ?? "", "Valore %": q > 1 ? r1(p * q - 100) : "" };
  };
  const NUOVE = { calcio_dati: (m) => ({ ...over(m), "GG %": pc(m.gg) }), calcio_over15: over, calcio_goal: goal };
  const quote = new Map(righe(sections.find((s) => s.id === "calcio_dati")).map((d) => [chiave(d.Date, d.Home, d.Away), { "Q.GG": d["Q.GG"], "Q.NG": d["Q.NG"] }]));
  return sections.map((s) => {
    if (!NUOVE[s.id]) return s;
    const dati = righe(s);
    return { ...s, righe: s.righe.map((r, i) => {
      const k = chiave(dati[i].Date, dati[i].Home, dati[i].Away), m = modelli.get(k);
      if (!m) return r;
      const n = NUOVE[s.id](m, { ...quote.get(k), ...dati[i] });
      return s.colonne.map((c, j) => (c in n ? String(n[c]) : r[j]));
    }) };
  });
}

// Funzione di ripartizione della normale standard (Abramowitz-Stegun 7.1.26, errore < 1e-7) e la sua inversa.
export function phi(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
}
export function phiInv(p) {
  let lo = -8, hi = 8;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (phi(m) < p) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// --- pallavolo: dal match al set ---------------------------------------------------------------
// Lo stesso modello della VM (volleybet/model.py, e core/mercati.py): dalla probabilita' di vincere uno scambio al set a 25 (il quinto a 15,
// sempre con 2 punti di scarto) e alla partita. I set non sono indipendenti: chi ne vince uno parte un po' avanti nel successivo (SLANCIO, in logit).
// Con set indipendenti il 3-0 della favorita era dato al 32% e usciva il 39% (1.811 partite, novembre e dicembre 2026).
export const SLANCIO = 0.3;
const logit = (p) => Math.log(p / (1 - p)), sigma = (x) => 1 / (1 + Math.exp(-x));
// Probabilita' di vincere un set a t punti vincendo ogni scambio con probabilita' r.
function setDaScambio(r, t) {
  const q = 1 - r;
  let c = 1, tot = 0; // c = modi di arrivare a t-1 punti fatti e k subiti
  for (let k = 0; k <= t - 2; k++) { tot += c * r ** t * q ** k; c = (c * (t + k)) / (k + 1); }
  return tot + c * (r * q) ** (t - 1) * (r * r / (r * r + q * q)); // dal pari a t-1 si va ai vantaggi
}
// Il valore in (0, 1) dove f, crescente, arriva a y.
function cercaP(f, y) {
  let lo = 0.02, hi = 0.98;
  for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (f(m) < y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const PUNTEGGI = ["3-0", "3-1", "3-2", "2-3", "1-3", "0-3"];
function partitaDaScambio(r) {
  const set = [setDaScambio(r, 25), setDaScambio(r, 15)], out = Object.fromEntries(PUNTEGGI.map((x) => [x, 0]));
  const gioca = (h, a, ultimo, p) => {
    if (h === 3 || a === 3) { out[`${h}-${a}`] += p; return; }
    const v = sigma(logit(set[h + a === 4 ? 1 : 0]) + SLANCIO * ultimo);
    gioca(h + 1, a, 1, p * v); gioca(h, a + 1, -1, p * (1 - v));
  };
  gioca(0, 0, 0, 1);
  return out;
}
const vittoria = (s) => s["3-0"] + s["3-1"] + s["3-2"];
// I sei risultati dalla probabilita' p di vincere il primo set.
export const setDaP = (p) => partitaDaScambio(cercaP((r) => setDaScambio(r, 25), p));
// Probabilita' di vincere il primo set che rende quella di vincere la partita.
export const pSet = (pMatch) => (pMatch > 0 && pMatch < 1 ? setDaScambio(cercaP((r) => vittoria(partitaDaScambio(r)), pMatch), 25) : null);

// --- risultato esatto multi esiti (Sisal) --------------------------------------------------------
// I cinque mercati "Risultato esatto multi esiti" di Sisal: i gruppi di punteggi, nell'ordine del bookmaker. In ognuno i
// punteggi da 0-0 a 4-4 compaiono una volta sola; "Altro" sono tutti quelli con almeno 5 gol di una squadra.
// Stessi gruppi di betting_max/core/mercati.py.
const ALTRO = "Altro";
export const MULTI_ESITI = [
  "0-0 1-1|2-2 3-3 4-4|1-0 2-0 2-1|0-1 0-2 1-2|3-0 3-1 3-2|0-3 1-3 2-3|4-1 4-2 4-3|1-4 2-4 3-4|4-0 0-4 Altro",
  "0-0 1-0|2-0 3-0|1-1 2-1|3-1 3-2 2-2|4-0 4-1|4-2 4-3|0-1 0-2|1-2 0-3|1-3 2-3|0-4 1-4|2-4 3-4|3-3 4-4 Altro",
  "0-0 0-1|0-2 0-3|1-1 1-2|1-3 2-3 2-2|0-4 3-4|1-4 2-4|1-0 2-0|3-0 2-1|3-1 3-2|4-0 4-3|4-1 4-2|3-3 4-4 Altro",
  "0-0 1-1 0-1 1-0|2-0 2-1 3-0 3-1|0-2 1-2 0-3 1-3|2-2 2-3 3-2 3-3|4-0 4-1 4-2 4-3|0-4 1-4 2-4 3-4|4-4 Altro",
  "0-0 1-0 0-1|2-0 3-0 4-0|0-2 0-3 0-4|1-1 2-1 1-2 2-2|3-1 3-2 4-1 4-2|1-3 2-3 1-4 2-4|3-3 4-3 3-4 4-4 Altro",
].map((m) => m.split("|").map((g) => g.split(" ")));
export const MULTI = "calcio_multi_esiti";
export const mercatoMulti = (n) => `Multi esiti ${n}`;

// I gruppi del multi esiti n (1-5) come [["1-0 / 2-0 / 2-1", probabilita'], ...], nell'ordine di Sisal.
export function gruppiMulti(g, n) {
  const gruppi = MULTI_ESITI[n - 1], dove = new Map(gruppi.flatMap((gr, k) => gr.map((s) => [s, k])));
  const p = gruppi.map(() => 0);
  g.forEach((r, i) => r.forEach((q, j) => { p[dove.get(`${i}-${j}`) ?? dove.get(ALTRO)] += q; }));
  return gruppi.map((gr, k) => [gr.join(" / "), p[k]]);
}

// Una riga per partita e multi esiti: il gruppo piu' probabile, i due successivi e poi tutti i gruppi con probabilita' e quota
// equa, da confrontare con le quote del bookmaker. I multi esiti hanno da 7 a 12 gruppi: le colonne in piu' restano vuote.
const MAX_GRUPPI = Math.max(...MULTI_ESITI.map((m) => m.length));
export const COLONNE_GRUPPI = Array.from({ length: MAX_GRUPPI }, (_, k) => `Gruppo ${k + 1}`);
// Il testo di una colonna Gruppo, e la sua lettura per la tabella di «Dettagli»: [gruppo, probabilita', quota equa].
const it = (x) => String(x).replace(".", ",");
const scriviGruppo = ([sel, q]) => `${sel}: ${it(pc(q))}%${pc(q) > 0 ? `, quota equa ${it(equa(pc(q)))}` : ""}`;
export const leggiGruppo = (t) => { const m = /^(.*): ([\d,]+%)(?:, quota equa ([\d,]+))?$/.exec(t); return m ? [m[1], m[2], m[3] ?? ""] : null; };
const COLONNE_MULTI = ["Date", "League", "Home", "Away", "Multi esiti", "Scelta", "Prob %", "Quota equa", "Secondo", "Terzo", ...COLONNE_GRUPPI];
function righeMulti(g, base) {
  const breve = ([sel, q]) => `${sel} (${it(pc(q))}%)`;
  return MULTI_ESITI.map((_, k) => {
    const gruppi = gruppiMulti(g, k + 1), [a, b, c] = [...gruppi].sort((x, y) => y[1] - x[1]);
    const tutti = gruppi.map(scriviGruppo);
    return [...base, k + 1, a[0], pc(a[1]), equa(pc(a[1])), breve(b), breve(c), ...COLONNE_GRUPPI.map((_, i) => tutti[i] ?? "")];
  });
}

// La sezione con una riga per partita: il multi esiti n (1-5) o, con n = 0, quello dei cinque col gruppo piu' probabile. La sezione completa ha cinque righe di fila per partita e
// serve al pool, allo Storico e alla scheda della partita.
export function soloMulti(sec, n) {
  const i = sec.colonne.indexOf("Multi esiti"), p = sec.colonne.indexOf("Prob %"), migliori = new Map();
  if (!n) for (const r of sec.righe) { const k = r.slice(0, 4).join("|"); if (!migliori.has(k) || r[p] > migliori.get(k)[p]) migliori.set(k, r); }
  return { ...sec, righe: sec.righe.filter((r) => (n ? r[i] === n : migliori.get(r.slice(0, 4).join("|")) === r)),
    ...(sec.giorniInCorso ? { giorniInCorso: sec.giorniInCorso.filter((_, k) => k % MULTI_ESITI.length === 0) } : {}) };
}

// --- calcio: squadra segna, combo e handicap ------------------------------------------------------
// Tutto dalla stessa griglia dei gol. Le selezioni non hanno il nome della squadra, cosi' app, VM e BankBet le chiudono allo stesso modo:
// "Casa segna", "Ospite over 1.5", "1X + Over 1.5", "2 vince di 2+", "1 rimborso se pari" (se pareggia la puntata torna: probabilita' senza
// contare i pareggi). Stesse regole di betting_max/core/mercati.py.
export const SQUADRA = "calcio_squadra", COMBO = "calcio_combo";
export function squadraSegna(g) {
  return [["Casa segna", somma(g, (i) => i > 0)], ["Ospite segna", somma(g, (i, j) => j > 0)], ["Casa over 1.5", somma(g, (i) => i > 1)], ["Ospite over 1.5", somma(g, (i, j) => j > 1)]];
}
// La favorita e' quella che vince piu' spesso nella griglia; [selezione, probabilita', mercato].
export function comboFavorita(g) {
  const casa = somma(g, (i, j) => i > j) >= somma(g, (i, j) => i < j), s = casa ? "1" : "2", d = (i, j) => (casa ? i - j : j - i), p = (f) => somma(g, (i, j) => f(d(i, j), i + j));
  return [[`${casa ? "1X" : "X2"} + Over 1.5`, p((x, t) => x >= 0 && t > 1), "Combo"], [`${s} + Over 1.5`, p((x, t) => x > 0 && t > 1), "Combo"],
    [`${s} vince di 2+`, p((x) => x > 1), "Handicap gol"], [`${s} rimborso se pari`, p((x) => x > 0) / p((x) => x !== 0), "Rimborso se pari"]];
}
export const COLONNE_COMBO = ["Prob. favorita o X + Over 1.5 %", "Prob. favorita + Over 1.5 %", "Prob. favorita di 2+ %", "Prob. rimborso se pari %"];
export const COLONNE_SQUADRA = ["Prob. casa segna %", "Prob. ospite segna %", "Prob. casa over 1.5 %", "Prob. ospite over 1.5 %"];

// --- sezioni -----------------------------------------------------------------------------------
const BASE = ["Date", "League", "Home", "Away"];
const sezione = (id, titolo, sport, colonne, righe) => ({ id, titolo, sport, colonne, righe, calcolata: true });
const piu = (a, b) => (b[1] > a[1] ? b : a);
// quota del bookmaker di Betwin (colonne Q.* di calcio_dati, per doppia chance e under); "" se manca
const quotaBook = (v) => { const q = num(v); return q > 1 ? q : ""; };

// 1X2 del modello della VM (favorita multi-modello o segno 1), dove c'e'; altrimenti dagli xG.
export function indice1x2(sections) {
  const m = new Map();
  for (const [id, c] of [["calcio_favorita", ["Ens 1%", "Ens X%", "Ens 2%"]], ["calcio_segno1", ["1 %", "X %", "2 %"]], ["calcio_segno2", ["1 %", "X %", "2 %"]]]) {
    for (const r of righe(sections.find((s) => s.id === id))) {
      const p = c.map((k) => num(r[k]));
      const k = chiave(r.Date, r.Home, r.Away);
      if (p.every((x) => x !== null) && !m.has(k)) m.set(k, p.map((x) => x / 100));
    }
  }
  return m;
}

export function sezioniCalcio(sections) {
  const dati = righe(sections.find((s) => s.id === "calcio_dati"));
  if (!dati.length) return [];
  const m1x2 = indice1x2(sections);
  const dc = [], mg = [], un = [], ovr = [], pt = [], es = [], me = [], sq = [], co = [];
  for (const d of dati) {
    const base = [d.Date, d.League, d.Home, d.Away], { g, p, o } = modelloCalcio(d, m1x2.get(chiave(d.Date, d.Home, d.Away)));
    if (p) {
      const [p1, px, p2] = p, c = [["1X", p1 + px], ["X2", px + p2], ["12", p1 + p2]], b = c.reduce(piu);
      dc.push([...base, pc(c[0][1]), pc(c[1][1]), pc(c[2][1]), b[0], pc(b[1]), quotaBook(d[`Q.${b[0]}`]), equa(pc(b[1]))]);
    }
    if (g) {
      // multigol: la fascia di tre risultati di gol consecutivi piu' probabile (0-2, 1-3, 2-4, 3-5); 1-4 e 2-5 sono piu'
      // larghe, quindi vincerebbero sempre: si mostrano come probabilita' ma non fanno da scelta
      const f = [[0, 2], [1, 3], [2, 4], [3, 5]].map(([a, z]) => [`${a}-${z}`, somma(g, (i, j) => i + j >= a && i + j <= z)]);
      const b = f.reduce(piu);
      mg.push([...base, ...f.map((x) => pc(x[1])), pc(somma(g, (i, j) => i + j >= 1 && i + j <= 4)), pc(somma(g, (i, j) => i + j >= 2 && i + j <= 5)), `Multigol ${b[0]}`, pc(b[1]), equa(pc(b[1]))]);
      // primo tempo: nel calcio circa il 45% dei gol arriva nel primo tempo
      const media = (f) => g.reduce((a, r, i) => a + r.reduce((b, x, j) => b + x * f(i, j), 0), 0);
      const h = griglia(media((i) => i) * 0.45, media((i, j) => j) * 0.45);
      const ht = [["1 1T", somma(h, (i, j) => i > j)], ["X 1T", somma(h, (i, j) => i === j)], ["2 1T", somma(h, (i, j) => i < j)],
        ["Over 0.5 1T", somma(h, (i, j) => i + j >= 1)], ["Under 1.5 1T", somma(h, (i, j) => i + j <= 1)]];
      const bh = ht.slice(3).reduce(piu);
      pt.push([...base, ...ht.map((x) => pc(x[1])), bh[0], pc(bh[1]), equa(pc(bh[1]))]);
      // risultato esatto: quello del segno previsto e gli altri due piu' probabili
      const ris = risultatiEsatti(g, p);
      es.push([...base, ris[0][0], pc(ris[0][1]), equa(pc(ris[0][1])), `${ris[1][0]} (${pc(ris[1][1])}%)`, `${ris[2][0]} (${pc(ris[2][1])}%)`]);
      me.push(...righeMulti(g, base));
      const seg = squadraSegna(g), bs = piu(seg[0], seg[1]), com = comboFavorita(g);
      sq.push([...base, ...seg.map((x) => pc(x[1])), bs[0], pc(bs[1]), equa(pc(bs[1]))]);
      co.push([...base, com[1][0][0], ...com.map((x) => pc(x[1])), com[0][0], pc(com[0][1]), equa(pc(com[0][1]))]);
    }
    // under: dalle probabilita' over (le stesse delle sezioni Over); la linea piu' bassa al 65%,
    // altrimenti la piu' probabile
    const ov = Object.entries(o);
    if (ov.every(([, x]) => x !== null)) {
      const u = ov.map(([l, x]) => [`Under ${l}`, 1 - x]);
      const b = u.find((x) => x[1] >= 0.65) || u.reduce(piu);
      un.push([...base, ...u.map((x) => pc(x[1])), b[0], pc(b[1]), quotaBook(d[`Q.U${b[0].slice(6)}`]), equa(pc(b[1]))]);
      // over 2.5 / 3.5 (l'Over 1.5 ha la sua sezione): Over 3.5 se arriva al 65%, altrimenti Over 2.5
      const alti = ov.slice(1).map(([l, x]) => [`Over ${l}`, x]);
      const bo = alti[1][1] >= 0.65 ? alti[1] : alti[0];
      ovr.push([...base, pc(alti[0][1]), pc(alti[1][1]), bo[0], pc(bo[1]), quotaBook(d[`Q.O${bo[0].slice(5)}`]), equa(pc(bo[1]))]);
    }
  }
  return [
    sezione("calcio_doppia", "Calcio: doppia chance", "calcio", [...BASE, "Prob. 1X %", "Prob. X2 %", "Prob. 12 %", "Scelta", "Prob %", "Quota", "Quota equa"], dc),
    sezione("calcio_multigol", "Calcio: multigol", "calcio", [...BASE, "Prob. 0-2 %", "Prob. 1-3 %", "Prob. 2-4 %", "Prob. 3-5 %", "Prob. 1-4 %", "Prob. 2-5 %", "Scelta", "Prob %", "Quota equa"], mg),
    sezione("calcio_under", "Calcio: under", "calcio", [...BASE, "Prob. U1.5 %", "Prob. U2.5 %", "Prob. U3.5 %", "Scelta", "Prob %", "Quota", "Quota equa"], un),
    sezione("calcio_over", "Calcio: over 2.5 / 3.5", "calcio", [...BASE, "Prob. O2.5 %", "Prob. O3.5 %", "Scelta", "Prob %", "Quota", "Quota equa"], ovr),
    sezione("calcio_primo_tempo", "Calcio: primo tempo", "calcio", [...BASE, "Prob. 1 1T %", "Prob. X 1T %", "Prob. 2 1T %", "Prob. O0.5 1T %", "Prob. U1.5 1T %", "Scelta", "Prob %", "Quota equa"], pt),
    sezione("calcio_esatto", "Calcio: risultato esatto", "calcio", [...BASE, "Scelta", "Prob %", "Quota equa", "Secondo", "Terzo"], es),
    sezione(MULTI, "Calcio: risultato esatto multi esiti", "calcio", COLONNE_MULTI, me),
    sezione(SQUADRA, "Calcio: squadra segna", "calcio", [...BASE, ...COLONNE_SQUADRA, "Scelta", "Prob %", "Quota equa"], sq),
    sezione(COMBO, "Calcio: combo e handicap", "calcio", [...BASE, "Segno", ...COLONNE_COMBO, "Scelta", "Prob %", "Quota equa"], co),
  ].filter((s) => s.righe.length);
}

// Le tre sezioni sui gol totali in una sola voce: Over 1.5 della VM, Over 2.5 / 3.5 e Under dell'app. Una riga per scelta,
// le scelte della stessa partita vicine, con le probabilita' di tutte le linee. E' solo una vista: le tre sezioni restano
// nell'elenco (nascoste nel menu) perche' il pool, l'accordo tra sezioni e i consigli contano le origini una per una.
// In piu', solo qui, l'Over 3.5 di ogni partita che arriva almeno a OVER35_MIN: nella sezione "over 2.5 / 3.5" e' una scelta
// solo dal 65%, che non si raggiunge quasi mai (18 partite su 1153 fra il 27/11 e il 26/12/2026).
export const OVER_UNDER = "calcio_ou";
export const UNITE = ["calcio_over15", "calcio_over", "calcio_under"];
const OVER35_MIN = 50;
const over35 = (dati, gia) => ({ colonne: [...BASE, "Scelta", "Prob %", "Quota", "Quota equa"], righe: [...dati]
  .filter(([k, d]) => num(d["O3.5"]) >= OVER35_MIN && !gia.has(k))
  .map(([, d]) => { const p = num(d["O3.5"]); return [d.Date, d.League, d.Home, d.Away, "Over 3.5", r1(p), quotaBook(d["Q.O3.5"]), equa(p)]; }) });
export function conOverUnder(sections) {
  const parti = UNITE.map((id) => sections.find((s) => s.id === id));
  if (!parti.some((s) => s?.righe.length)) return sections;
  const dati = new Map(righe(sections.find((s) => s.id === "calcio_dati")).map((d) => [chiave(d.Date, d.Home, d.Away), d]));
  const gia = new Set(righe(parti[1]).filter((r) => r.Scelta === "Over 3.5").map((r) => chiave(r.Date, r.Home, r.Away)));
  const out = [parti[0], parti[1], over35(dati, gia), parti[2]].flatMap((s, i) => righe(s).map((r) => {
    const d = dati.get(chiave(r.Date, r.Home, r.Away)) || {}, v = (k) => r[k] || d[k] || "";
    const over = ["1.5", "2.5", "3.5"].map((l) => num(v(`O${l}`))), sc = i ? r.Scelta : "Over 1.5", prob = i ? r["Prob %"] : num(r["O1.5"]);
    return [r.Date, d.League || r.League, r.Home, r.Away, ...over.map((o) => o ?? ""), ...over.map((o) => (o === null ? "" : pc((100 - o) / 100))),
      sc, prob ?? "", i ? r.Quota : quotaBook(v("Q.O1.5")), i ? r["Quota equa"] : equa(prob) ?? "", v("gph"), v("gpa"), v("Pl_H"), v("Pl_A"), r.Modo || ""];
  })).filter((r) => r[11] !== "");
  const k = (r) => `${r[0]}|${r[2]}|${r[3]}`;
  out.sort((a, b) => k(a).localeCompare(k(b))); // l'ordinamento e' stabile: in ogni partita prima gli Over, poi l'Under
  const sec = sezione(OVER_UNDER, "Calcio: over / under", "calcio", [...BASE, "Prob. O1.5 %", "Prob. O2.5 %", "Prob. O3.5 %", "Prob. U1.5 %", "Prob. U2.5 %", "Prob. U3.5 %",
    "Scelta", "Prob %", "Quota", "Quota equa", "gph", "gpa", "Pl_H", "Pl_A", "Modo"], out);
  return [...sections, { ...sec, html: parti[0]?.html || null }];
}

// La VM mette in calcio_segno1 sia le vittorie in casa sia quelle in trasferta oltre la soglia (REPORT_SIGN = 1,2): qui
// il segno 2 diventa una sezione sua, che resta in elenco anche vuota.
export const conSegni = (sections) => sections.flatMap((s) => {
  if (s.id !== "calcio_segno1") return [s];
  const i = s.colonne.indexOf("Segno"), due = (r) => String(r[i]) === "2";
  return [{ ...s, righe: s.righe.filter((r) => !due(r)) }, { ...s, id: "calcio_segno2", titolo: "Segno 2 oltre la soglia", righe: s.righe.filter(due) }];
});

// Filtro della voce unica: "" = tutto, "Over" o "Under" = un lato, "Over 2.5" = una linea.
export const sceltaOu = (sel, f) => !f || sel === f || (!/\d/.test(f) && String(sel).startsWith(`${f} `));

// Di pallavolo si propongono solo il vincente e i risultati in set (scheda «Set»): -1.5 set e Over/Under 3.5 set no, Stefano
// non li trova dai bookmaker. Le giocate della VM pubblicate prima della modifica (volleybet/report.py) possono ancora averli.
export const senzaMercatiSet = (s) => {
  const i = s.id === "volley_giocate" ? s.colonne.indexOf("market") : -1;
  return i < 0 ? s : { ...s, righe: s.righe.filter((r) => r[i] !== "Handicap set" && r[i] !== "Totale set") };
};

export function sezioniVolley(sections) {
  const out = [];
  for (const r of righe(sections.find((s) => s.id === "volley_tutte"))) {
    const pm = num(r.p_home);
    const p = pm === null ? null : pSet(pm > 1 ? pm / 100 : pm);
    if (p === null) continue;
    const s = setDaP(p);
    out.push([r.date, r.league, r.home, r.away, pc(p), ...Object.values(s).map(pc)]);
  }
  return out.length ? [sezione("volley_set", "Pallavolo: set", "volley",
    ["date", "league", "home", "away", "Prob. set casa %", "Prob. 3-0 %", "Prob. 3-1 %", "Prob. 3-2 %", "Prob. 2-3 %", "Prob. 1-3 %", "Prob. 0-3 %"], out)] : [];
}

// Linea a mezzo punto: la piu' lontana con probabilita' almeno pMin (f(l) = probabilita' sulla linea l).
function linea(f, da, a, pMin) {
  let best = null;
  for (let l = da; l <= a; l += 1) if (f(l) >= pMin) best = l;
  return best;
}

// Quota del bookmaker per l'handicap scelto, solo se la linea e' proprio quella dello spread che BasketBet ha gia'
// letto (mkt_spread_home: linea della squadra di casa, es. -4.5); altrimenti "".
function quotaSpread(r, hand) {
  const s = num(r.mkt_spread_home), m = String(hand).match(/^(.*) ([+-]\d+(?:\.\d+)?)$/);
  if (s === null || !m) return "";
  const casa = m[1] === r.home_team, linea = Number(m[2]);
  const q = num(casa ? r.mkt_spread_home_odds : r.mkt_spread_away_odds);
  return (casa ? linea === s : linea === -s) && q > 1 ? q : "";
}

export function sezioniBasket(sections) {
  const alt = new Map(righe(sections.find((s) => s.id === "basket_linee_alt")).map((r) => [chiave(r.date, r.home_team, r.away_team), r]));
  const out = [];
  for (const r of righe(sections.find((s) => s.id === "basket_favorite"))) {
    const rating = num(r.margin), t = num(r.total), pf = num(r.favorite_prob);
    if (rating === null || t === null) continue;
    // deviazioni standard del modello della VM (sigma, sigma_total); senza, valori tipici NBA o la linea alternativa
    // (che la VM pubblica con la sua probabilita')
    const pFav = pf === null ? null : pf > 1 ? pf / 100 : pf;
    const sm = num(r.sigma) || 13;
    const a = alt.get(chiave(r.date, r.home_team, r.away_team)), lo = num(a?.alt_over_line), po = num(a?.alt_over_p);
    const st = num(r.sigma_total) || (lo !== null && po > 0.5 && po < 1 && t > lo ? (t - lo) / phiInv(po) : 20);
    // lo scarto e' quello che da' la probabilita' finale della favorita (rating + Elo): cosi' handicap, punti e
    // favorita non si contraddicono. Senza la probabilita' resta lo scarto dei rating.
    const conProb = pFav !== null && pFav >= 0.5 && pFav < 1;
    const casa = conProb && r.favorite_team ? r.favorite_team === r.home_team : rating >= 0;
    const m = conProb ? sm * phiInv(pFav) * (casa ? 1 : -1) : rating;
    const fav = casa ? r.home_team : r.away_team, dog = casa ? r.away_team : r.home_team, mm = Math.abs(m);
    // handicap: la favorita con lo svantaggio piu' grande che resta al 65%; se non regge nemmeno -1.5, la sfavorita con +
    const pMeno = (l) => phi((mm - l) / sm);
    const lf = linea((k) => pMeno(k + 0.5), 1, 30, 0.65);
    const hand = lf !== null ? [`${fav} -${lf + 0.5}`, pMeno(lf + 0.5)] : (() => {
      const ld = [...Array(30).keys()].map((k) => k + 1.5).find((l) => phi((l - mm) / sm) >= 0.65) ?? 1.5;
      return [`${dog} +${ld}`, phi((ld - mm) / sm)];
    })();
    // punti della favorita: over della linea piu' alta al 75%
    // punti = (totale + scarto) / 2: contano sia l'incertezza del totale sia quella dello scarto
    const pts = (t + mm) / 2, sp = Math.sqrt(st * st + sm * sm) / 2;
    const lp = linea((k) => phi((pts - (k + 0.5)) / sp), 60, 180, 0.75);
    const punti = lp !== null ? [`${fav} over ${lp + 0.5} punti`, phi((pts - (lp + 0.5)) / sp)] : null;
    out.push([r.date, r.league, r.home_team, r.away_team, r1(m), r1(t), r1((t + m) / 2), r1((t - m) / 2), hand[0], pc(hand[1]),
      quotaSpread(r, hand[0]), punti?.[0] ?? "", punti ? pc(punti[1]) : ""]);
  }
  return out.length ? [sezione("basket_handicap", "Basket: handicap e punti squadra", "basket",
    ["date", "league", "home_team", "away_team", "Scarto previsto", "Punti previsti", "Punti casa", "Punti ospite", "Handicap", "Prob. handicap %", "Quota handicap", "Punti squadra", "Prob. punti %"], out)] : [];
}

// --- corner: le partite di TotalCorner abbinate a quelle del calcio dell'app ---------------------------
// La VM pubblica i corner di tutto il calendario di TotalCorner (centinaia di partite, nomi scritti a modo suo).
// Restano quelle di calcio_dati (le partite che l'app mostra), con i nomi e il campionato di calcio_dati:
// stesso giorno, orario entro 20 minuti, e per entrambe le squadre una parola importante in comune (o un nome
// contenuto nell'altro: "Inter" / "Inter Milano").
const GENERICHE = new Set(["fc", "cf", "sc", "ac", "as", "afc", "ssc", "club", "cd", "ca", "sv", "fk", "sk", "nk", "us", "ss", "calcio", "de", "the",
  "real", "sporting", "united", "city", "town", "athletic", "atletico", "deportivo", "union", "olympique", "racing", "1", "2", "ii", "b", "al"]);
const LETTERE = { "ı": "i", "ß": "ss", "ø": "o", "æ": "ae", "đ": "d", "ł": "l", "œ": "oe" };
// nomi che TotalCorner scrive in italiano (o in un altro modo) e Betwin no; stesso elenco in betting_max/core/mercati.py
const ITALIANI = { amburgo: "hamburger", anversa: "antwerp", colonia: "koln", friburgo: "freiburg", guimaraes: "vitoria", lipsia: "leipzig",
  lucerna: "luzern", maastricht: "mvv", maiorca: "mallorca", norimberga: "nurnberg", siviglia: "sevilla", feiha: "fayha" };
const pulito = (s) => norm(String(s ?? "").toLowerCase().replace(/[ıßøæđłœ]/g, (c) => LETTERE[c])).split(" ").map((x) => ITALIANI[x] || x).join(" ");
const tokens = (s) => pulito(s).split(" ").filter((t) => t.length >= 3 && !GENERICHE.has(t));
// Stessa squadra con certezza: nome uguale o contenuto nell'altro, o una parola importante (4+ lettere) in comune.
function stessaSquadra(a, b) {
  const na = pulito(a).replace(/ /g, ""), nb = pulito(b).replace(/ /g, "");
  if (na && nb && (na === nb || (Math.min(na.length, nb.length) >= 5 && (na.includes(nb) || nb.includes(na))))) return true;
  const tb = new Set(tokens(b));
  return tokens(a).some((t) => t.length >= 4 && tb.has(t));
}
// Somiglianza piu' larga, accettata solo se l'altra squadra della partita coincide con certezza: abbreviazioni
// ("Man City" / "Manchester City", "Wolves" / "Wolverhampton"), nomi tradotti ("Barcelona" / "Barcellona"),
// sigle ("PSG" / "Paris Saint Germain").
function simile(a, b) {
  const ta = pulito(a).split(" ").filter(Boolean), tb = pulito(b).split(" ").filter(Boolean);
  const sigla = (t) => t.map((x) => x[0]).join("");
  if (ta.length === 1 && ta[0].length >= 3 && sigla(tb) === ta[0]) return true;
  if (tb.length === 1 && tb[0].length >= 3 && sigla(ta) === tb[0]) return true;
  const pre = (x, y) => { let k = 0; while (k < x.length && k < y.length && x[k] === y[k]) k++; return k; };
  return ta.some((x) => x.length >= 3 && !GENERICHE.has(x) && tb.some((y) => y.length >= 3 && !GENERICHE.has(y) && pre(x, y) >= Math.min(4, x.length, y.length)));
}
const minuti = (q) => { const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(String(q ?? "")); return m ? [m[1], Number(m[2]) * 60 + Number(m[3])] : null; };

// Corner fatti e subiti a partita dalle due squadre, dalla VM; con un feed di prima dell'aggiornamento non ci sono.
export const CORNER_SQUADRE = ["Corner fatti casa", "Corner subiti casa", "Corner fatti ospite", "Corner subiti ospite"];

// traccia (facoltativa) riceve le coppie [partita dell'app, partita di TotalCorner]: serve a controllare gli abbinamenti.
export function sezioneCorner(sections, traccia = null) {
  const sc = sections.find((s) => s.id === "calcio_corner");
  const dati = righe(sections.find((s) => s.id === "calcio_dati"));
  if (!sc || !dati.length) return null;
  const per = new Map();
  for (const d of dati) { const t = minuti(d.Date); if (t) per.set(t[0], [...(per.get(t[0]) || []), [t[1], d]]); }
  const medie = CORNER_SQUADRE.filter((c) => sc.colonne.includes(c));
  const out = [], usate = new Set();
  for (const r of righe(sc)) {
    const t = minuti(r.date);
    if (!t) continue;
    const vicine = (per.get(t[0]) || []).filter(([m, x]) => Math.abs(m - t[1]) <= 20 && !usate.has(x)).map(([, x]) => x);
    const d = vicine.find((x) => stessaSquadra(x.Home, r.home) && stessaSquadra(x.Away, r.away))
      || vicine.find((x) => (stessaSquadra(x.Home, r.home) && simile(x.Away, r.away)) || (stessaSquadra(x.Away, r.away) && simile(x.Home, r.home)));
    if (!d) continue;
    usate.add(d);
    traccia?.push([`${d.Home} - ${d.Away}`, `${r.home} - ${r.away}`]);
    out.push([d.Date, d.League, d.Home, d.Away, r["Linea book"], r["Corner attesi"], r.Over, r["Prob. over %"], r.Under, r["Prob. under %"],
      r["Prob. O8.5 %"], r["Prob. O9.5 %"], r["Prob. O10.5 %"], ...medie.map((c) => r[c])]);
  }
  return sezione("calcio_corner", "Calcio: corner", "calcio", [...BASE, "Linea book", "Corner attesi", "Over", "Prob. over %", "Under", "Prob. under %",
    "Prob. O8.5 %", "Prob. O9.5 %", "Prob. O10.5 %", ...medie], out);
}

// I cartellini della VM hanno gia' i nomi delle partite di Betwin: cambiano le intestazioni delle quattro colonne di base.
export const CARTELLINI = "calcio_cartellini";
// Le quote degli altri bookmaker nelle linee che Bet365 non da' ("O2.5=1.23 Betano;U6.5=1.2 Betano"): quella di una linea, o null.
export function altraQuota(cella, lato, linea) {
  const m = String(cella ?? "").split(";").map((x) => /^([OU][\d.]+)=([\d.]+) (.+)$/.exec(x)).find((x) => x?.[1] === `${lato[0]}${linea}`);
  return m && Number(m[2]) > 1 ? { quota: Number(m[2]), libro: m[3] } : null;
}
function conCartellini(s) {
  if (s.id !== CARTELLINI) return s;
  const i = s.colonne.indexOf("fixture_id"), senza = (l) => l.filter((_, k) => k !== i); // il numero della partita serve solo alla VM
  return { ...s, colonne: senza(s.colonne).map((c) => ({ date: "Date", league: "League", home: "Home", away: "Away" })[c] || c), righe: s.righe.map(senza) };
}

// Tutte le sezioni calcolate dall'app.
export const sezioniMercati = (sections) => [...sezioniCalcio(sections), ...sezioniVolley(sections), ...sezioniBasket(sections)];

// Le sezioni della VM con i mercati dell'app; i corner della VM diventano quelli abbinati alle partite dell'app.
export function conMercati(vm) {
  const corner = sezioneCorner(vm);
  return [...vm.filter((s) => s.id !== "calcio_corner").map(conCartellini).map(senzaMercatiSet), ...sezioniMercati(vm), ...(corner?.righe.length ? [corner] : [])];
}
