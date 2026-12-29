// Una voce alla volta ("Over 2.5", "Multigol 1-3", "Goal", "Over 9.5 corner"): tutte le partite di calcio con la loro probabilita', divise
// in fasce, le piu' probabili segnate TOP, e quante volte ogni fascia e' uscita finora (storico della VM).
import { righe, num, chiave } from "./mercati.js";
import { quoteAltre } from "./dati.js";

const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const voce = (nome, mercato, sel, p, q = () => null) => ({ nome, mercato, sel, p, q });
const lati = (linee, fai) => ["Over", "Under"].flatMap((lato) => linee.map((l) => fai(lato, l)));
const complementare = (lato, x) => (x === null ? null : lato === "Over" ? x : 100 - x);
const goal = (d) => num(d["GG %"]);
const attesi = (d) => { const c = num(d["xG H"]), o = num(d["xG A"]); return c === null || o === null ? "" : r1(c + o); };
const dato = (c) => (d) => d[c] ?? "";
const GOL = [["Gol attesi", attesi], ["xG casa", dato("xG H")], ["xG ospite", dato("xG A")], ["Gol casa", dato("gph")], ["Gol ospite", dato("gpa")]];
const linea = (l) => [`Prob. ${l[0]}${l.slice(1)} %`, (d) => { const x = complementare(l[0] === "O" ? "Over" : "Under", num(d[`O${l.slice(1)}`])); return x === null ? "" : r1(x); }];

// Per sezione: il nome del pulsante con le scelte dell'app, gli eventuali filtri su un lato, le voci, le altre colonne (accese di partenza
// quelle in "accese") e il dato scritto anche sul telefono.
export const VOCI = {
  calcio_ou: { scelte: "Over e under", filtri: ["Over", "Under"], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "Gol casa", "Gol ospite"],
    voci: lati(["1.5", "2.5", "3.5"], (lato, l) => voce(`${lato} ${l}`, "Over/Under", `${lato} ${l}`, (d) => complementare(lato, num(d[`O${l}`])), (d) => num(d[`Q.${lato[0]}${l}`]))),
    altre: [...GOL, ...["O1.5", "O2.5", "O3.5", "U1.5", "U2.5", "U3.5"].map(linea), ["Pl_H", dato("Pl_H")], ["Pl_A", dato("Pl_A")]] },
  calcio_multigol: { scelte: "Il migliore", filtri: [], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "Gol casa", "Gol ospite"],
    voci: ["0-2", "1-3", "2-4", "3-5", "1-4", "2-5"].map((l) => voce(l, "Multigol", `Multigol ${l}`, (d) => num(d[`Prob. ${l} %`]))),
    altre: [...GOL, ...["0-2", "1-3", "2-4", "3-5", "1-4", "2-5"].map((l) => [`Prob. ${l} %`, dato(`Prob. ${l} %`)])] },
  calcio_goal: { scelte: "Goal e No Goal", filtri: [], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "xG casa", "xG ospite"],
    voci: [voce("Goal", "Goal/No Goal", "Goal", goal, (d) => num(d["Q.GG"])), voce("No Goal", "Goal/No Goal", "No Goal", (d) => complementare("Under", goal(d)), (d) => num(d["Q.NG"]))],
    altre: [...GOL, ["Pl_H", dato("Pl_H")], ["Pl_A", dato("Pl_A")]] },
  calcio_corner: { scelte: "Over e under", filtri: [], sotto: "Corner attesi", accese: ["Corner attesi", "Corner fatti casa", "Corner fatti ospite"],
    voci: lati(["8.5", "9.5", "10.5"], (lato, l) => voce(`${lato} ${l}`, "Corner", `${lato} ${l} corner`, (d) => complementare(lato, num(d[`Prob. O${l} %`])), (d) => quoteAltre(d["Q.altre"])[`${lato} ${l} corner`] ?? null)),
    altre: ["Corner attesi", "Linea book", "Corner fatti casa", "Corner subiti casa", "Corner fatti ospite", "Corner subiti ospite"].map((c) => [c, dato(c)]) },
};
export const voceDi = (id, nome) => VOCI[id]?.voci.find((v) => v.nome === nome) || null;

export const FASCE = [[65, "Dal 65% in su"], [50, "Dal 50 al 65%"], [0, "Sotto il 50%"]];
export const fasciaDi = (p) => FASCE.findIndex(([min]) => p >= min);

// La sezione sec con tutte le partite sulla voce scelta, dalla piu' probabile. dati = calcio_dati; Multigol e Corner hanno gia' una riga per partita.
export function sezioneVoce(sec, dati, nome) {
  const v = voceDi(sec?.id, nome);
  if (!v || !dati) return sec;
  const def = VOCI[sec.id], base = ["calcio_multigol", "calcio_corner"].includes(sec.id) ? sec : dati, per = new Map();
  if (base !== dati) for (const d of righe(dati)) per.set(chiave(d.Date, d.Home, d.Away), d);
  const pos = ["Pos. casa", "Pos. ospite"].filter((c) => base.colonne.includes(c));
  const out = [];
  for (const x of righe(base)) {
    const d = { ...per.get(chiave(x.Date, x.Home, x.Away)), ...x }, p0 = v.p(d);
    if (p0 === null) continue;
    const p = r1(p0), q = v.q(d);
    out.push([d.Date, d.League, d.Home, d.Away, v.sel, p, q > 1 ? q : "", p > 0 ? r2(100 / p) : "", ...def.altre.map(([, f]) => f(d)), ...pos.map((c) => d[c] ?? "")]);
  }
  out.sort((a, b) => b[5] - a[5]);
  return { ...sec, titolo: v.sel, linea: v.sel, mercato: v.mercato, html: null, righe: out,
    colonne: ["Date", "League", "Home", "Away", "Scelta", "Prob %", "Quota", "Quota equa", ...def.altre.map(([c]) => c), ...pos], ...(base.giorniInCorso ? { giorniInCorso: base.giorniInCorso } : {}) };
}

// La probabilita' minima per l'etichetta TOP: il quinto piu' alto, mai sotto il 50%; null = nessun TOP. Dove sulle 357 partite chiuse di
// dicembre 2026 il quinto piu' alto non usciva piu' delle altre (Over 1.5: 80% contro 82; Multigol 2-4: 58 contro 61) l'etichetta non c'e'.
export const SENZA_TOP = ["Over 1.5", "Multigol 2-4"];
export function sogliaTop(sel, prob) {
  const n = Math.round(prob.length / 5);
  if (SENZA_TOP.includes(sel) || !n) return null;
  const s = [...prob].sort((a, b) => b - a)[n - 1];
  return Math.max(s, 50);
}

// Dai mesi dello storico: { "Over 2.5": [[partite chiuse, uscite], ...una per fascia] }. Le scelte "under" e "multigol" sono la copia di
// una delle linee, che sono gia' registrate una per una. I corner alle linee fisse e i multigol 1-4 e 2-5 la VM non li registra.
const COPIE = ["under", "multigol"];
export function esitiFasce(mesi) {
  const out = {};
  for (const m of mesi) for (const r of m?.righe || []) {
    if (r[0] !== "mercati" || r[2] !== "Calcio") continue;
    for (const [tipo, mercato, sel, p, , esito] of r[7] || []) {
      if (!["Over/Under", "Multigol", "Goal/No Goal"].includes(mercato) || COPIE.includes(tipo) || !(p > 0) || (esito !== 0 && esito !== 1)) continue;
      const f = (out[sel] ??= FASCE.map(() => [0, 0]))[fasciaDi(p)];
      f[0]++; f[1] += esito;
    }
  }
  return out;
}
