// Dati dietro i pronostici (sezione "calcio_dati" del feed): gol a partita, Over, xG e gol medi del campionato.

export const METRICHE = [
  { k: "gph", col: "gph", etichetta: "gph", titolo: "Gol a partita della squadra di casa", dec: 2 },
  { k: "gpa", col: "gpa", etichetta: "gpa", titolo: "Gol a partita della squadra ospite", dec: 2 },
  { k: "gm", col: "Gol camp.", etichetta: "Gol camp.", titolo: "Gol medi a partita nel campionato", dec: 2 },
  { k: "o15", col: "O1.5", etichetta: "O1.5 %", titolo: "Probabilità Over 1.5 (modello)", dec: 0 },
  { k: "o25", col: "O2.5", etichetta: "O2.5 %", titolo: "Probabilità Over 2.5 (modello)", dec: 0 },
  { k: "o35", col: "O3.5", etichetta: "O3.5 %", titolo: "Probabilità Over 3.5 (modello)", dec: 0 },
  { k: "gg", col: "GG %", etichetta: "Goal %", titolo: "Probabilità Goal (modello)", dec: 0 },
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

// Map(chiave -> {gph, gpa, ...}), null dove il dato manca.
export function parseDati(sec) {
  const col = sec?.colonne || [], idx = (c) => col.indexOf(c), out = new Map();
  for (const r of sec?.righe || []) {
    const casa = String(r[idx("Home")] ?? "").trim(), osp = String(r[idx("Away")] ?? "").trim();
    if (!casa || !osp) continue;
    const m = Object.fromEntries(METRICHE.map((x) => [x.k, idx(x.col) >= 0 ? num(r[idx(x.col)]) : null]));
    out.set(chiaveDati(String(r[idx("Date")] ?? "").slice(0, 10), `${casa} - ${osp}`), m);
  }
  return out;
}
