// Dati dietro i pronostici (sezione "calcio_dati" del feed): gol a partita, Over, xG e gol medi del campionato.

export const METRICHE = [
  { k: "gph", col: "gph", etichetta: "gph", titolo: "Gol a partita della squadra di casa", dec: 2 },
  { k: "gpa", col: "gpa", etichetta: "gpa", titolo: "Gol a partita della squadra ospite", dec: 2 },
  { k: "gm", col: "Gol camp.", etichetta: "Gol camp.", titolo: "Gol medi a partita nel campionato", dec: 2 },
  { k: "o15", col: "O1.5", etichetta: "O1.5 %", titolo: "Probabilità Over 1.5 (media fra modello e quote)", dec: 0 },
  { k: "o25", col: "O2.5", etichetta: "O2.5 %", titolo: "Probabilità Over 2.5 (media fra modello e quote)", dec: 0 },
  { k: "o35", col: "O3.5", etichetta: "O3.5 %", titolo: "Probabilità Over 3.5 (media fra modello e quote)", dec: 0 },
  { k: "gg", col: "GG %", etichetta: "Goal %", titolo: "Probabilità Goal (media fra modello e quote)", dec: 0 },
  { k: "xgh", col: "xG H", etichetta: "xG casa", titolo: "Gol attesi squadra di casa", dec: 2 },
  { k: "xga", col: "xG A", etichetta: "xG osp.", titolo: "Gol attesi squadra ospite", dec: 2 },
  { k: "pl_h", col: "Pl_H", etichetta: "G casa", titolo: "Partite giocate dalla squadra di casa", dec: 0 },
  { k: "pl_a", col: "Pl_A", etichetta: "G osp.", titolo: "Partite giocate dalla squadra ospite", dec: 0 },
];
export const COLONNE_DEFAULT = ["gph", "gpa", "gm"];

const num = (v) => {
  const s = String(v ?? "").trim().replace(",", ".");
  const n = Number(s);
  return s !== "" && Number.isFinite(n) ? n : null;
};

// chiave di una partita: "giorno|casa - ospite" in minuscolo
export const chiaveDati = (giorno, partita) => `${giorno}|${String(partita).trim().toLowerCase()}`;

// quote Bet365 della partita (colonne Q.* che la VM prende dalla tabella odds di Betwin): selezione -> colonna
const QUOTE = { "1": "Q.1", X: "Q.X", "2": "Q.2", "1X": "Q.1X", X2: "Q.X2", "12": "Q.12", Goal: "Q.GG", "No Goal": "Q.NG",
  "Over 1.5": "Q.O1.5", "Over 2.5": "Q.O2.5", "Over 3.5": "Q.O3.5", "Under 1.5": "Q.U1.5", "Under 2.5": "Q.U2.5", "Under 3.5": "Q.U3.5" };

// Quote su una squadra: stesse chiavi di betting_max (betwin/odds.py, core/mercati.py).
const SQUADRE = { S1: "Casa segna", S2: "Ospite segna", D1: "Casa over 1.5", D2: "Ospite over 1.5", H1: "1 vince di 2+", H2: "2 vince di 2+",
  P1: "1 rimborso se pari", P2: "2 rimborso se pari", R1: "1 + Over 1.5", R2: "2 + Over 1.5" };

// La cella Q.altre ("E1-0=7;T+0.5=1.33;C+6.5=1.2": risultato esatto, gol del primo tempo, corner) come
// {selezione come nell'app: quota}: "1-0", "Over 0.5 1T", "Under 13.5 corner".
export function quoteAltre(cella) {
  const out = {};
  for (const parte of String(cella ?? "").split(";")) {
    const [k, v] = parte.split("="), q = num(v);
    if (!k || !(q > 1)) continue;
    if (SQUADRE[k]) out[SQUADRE[k]] = q;
    else if (k[0] === "E") out[k.slice(1)] = q;
    else if ((k[0] === "T" || k[0] === "C") && k.length > 2) out[`${k[1] === "+" ? "Over" : "Under"} ${k.slice(2)} ${k[0] === "T" ? "1T" : "corner"}`] = q;
  }
  return out;
}

// Quota del bookmaker per una scelta di calcio (mercato e selezione come nel pool), o null.
// Nell'1X2 la selezione puo' essere il nome della squadra: casa = 1, ospite = 2.
export function quotaDati(d, mercato, selezione, casa, osp) {
  const q = d?.quote;
  if (!q) return null;
  let s = String(selezione ?? "").trim();
  if (mercato === "1X2") s = s === casa ? "1" : s === osp ? "2" : /^pareggio$/i.test(s) ? "X" : s;
  return q[s] > 1 ? q[s] : null;
}

// Map(chiave -> {gph, gpa, ..., quote: {selezione: quota}}), null dove il dato manca.
export function parseDati(sec) {
  const col = sec?.colonne || [], idx = (c) => col.indexOf(c), out = new Map();
  for (const r of sec?.righe || []) {
    const casa = String(r[idx("Home")] ?? "").trim(), osp = String(r[idx("Away")] ?? "").trim();
    if (!casa || !osp) continue;
    const m = Object.fromEntries(METRICHE.map((x) => [x.k, idx(x.col) >= 0 ? num(r[idx(x.col)]) : null]));
    m.quote = { ...quoteAltre(idx("Q.altre") >= 0 ? r[idx("Q.altre")] : ""),
      ...Object.fromEntries(Object.entries(QUOTE).map(([s, c]) => [s, idx(c) >= 0 ? num(r[idx(c)]) : null]).filter(([, v]) => v > 1)) };
    out.set(chiaveDati(String(r[idx("Date")] ?? "").slice(0, 10), `${casa} - ${osp}`), m);
  }
  return out;
}
