// Over / Under, una linea alla volta ("Over 2.5"): tutte le partite di calcio con la loro probabilita', divise in fasce, le piu'
// probabili segnate TOP, e quante volte ogni fascia e' uscita finora (storico della VM).
import { righe, num } from "./mercati.js";

export const LINEE = ["Over 1.5", "Over 2.5", "Over 3.5", "Under 1.5", "Under 2.5", "Under 3.5"];
export const eLinea = (v) => LINEE.includes(v);
export const FASCE = [[65, "Dal 65% in su"], [50, "Dal 50 al 65%"], [0, "Sotto il 50%"]];
export const fasciaDi = (p) => FASCE.findIndex(([min]) => p >= min);
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;

// La sezione sec (Over / Under) con tutte le partite di calcio_dati sulla linea scelta, dalla piu' probabile.
export function sezioneLinea(sec, dati, linea) {
  if (!dati || !eLinea(linea)) return sec;
  const [lato, l] = linea.split(" ");
  const pos = ["Pos. casa", "Pos. ospite"].filter((c) => dati.colonne.includes(c));
  const colonne = ["Date", "League", "Home", "Away", "Scelta", "Prob %", "Quota", "Quota equa", "Gol attesi", "Gol casa", "Gol ospite",
    "Prob. O1.5 %", "Prob. O2.5 %", "Prob. O3.5 %", "Prob. U1.5 %", "Prob. U2.5 %", "Prob. U3.5 %", "Pl_H", "Pl_A", ...pos];
  const out = righe(dati).map((d) => {
    const over = ["1.5", "2.5", "3.5"].map((x) => num(d[`O${x}`])), o = num(d[`O${l}`]);
    if (o === null) return null;
    const p = r1(lato === "Over" ? o : 100 - o), q = num(d[`Q.${lato[0]}${l}`]), xc = num(d["xG H"]), xo = num(d["xG A"]);
    return { p, riga: [d.Date, d.League, d.Home, d.Away, linea, p, q > 1 ? q : "", p > 0 ? r2(100 / p) : "",
      xc !== null && xo !== null ? r1(xc + xo) : "", d.gph ?? "", d.gpa ?? "", ...over.map((x) => x ?? ""), ...over.map((x) => (x === null ? "" : r1(100 - x))),
      d.Pl_H ?? "", d.Pl_A ?? "", ...pos.map((c) => d[c] ?? "")] };
  }).filter(Boolean).sort((a, b) => b.p - a.p);
  return { ...sec, titolo: linea, linea, html: null, colonne, righe: out.map((x) => x.riga), ...(dati.giorniInCorso ? { giorniInCorso: dati.giorniInCorso } : {}) };
}

// La probabilita' minima per l'etichetta TOP: il quinto piu' alto, mai sotto il 50%; null = nessun TOP. Nell'Over 1.5 non c'e': sulle 357
// partite chiuse di dicembre 2026 il quinto piu' alto usciva quanto le altre (80% contro 82%).
export function sogliaTop(linea, prob) {
  const n = Math.round(prob.length / 5);
  if (linea === "Over 1.5" || !n) return null;
  const s = [...prob].sort((a, b) => b - a)[n - 1];
  return Math.max(s, 50);
}

// Dai mesi dello storico: { "Over 2.5": [[partite chiuse, uscite], ...una per fascia] }. La scelta "under" e' la copia di una delle
// tre linee, che sono gia' registrate una per una.
export function esitiFasce(mesi) {
  const out = Object.fromEntries(LINEE.map((l) => [l, FASCE.map(() => [0, 0])]));
  for (const m of mesi) for (const r of m?.righe || []) {
    if (r[0] !== "mercati" || r[2] !== "Calcio") continue;
    for (const [chiave, mercato, sel, p, , esito] of r[7] || []) {
      if (mercato !== "Over/Under" || chiave === "under" || !eLinea(sel) || !(p > 0) || (esito !== 0 && esito !== 1)) continue;
      const f = out[sel][fasciaDi(p)];
      f[0]++; f[1] += esito;
    }
  }
  return out;
}
