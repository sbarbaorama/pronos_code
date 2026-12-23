// Elenchi della pagina Oggi (gli stessi per la pagina e per l'esportazione in CSV).
import { dellaVm } from "./tutte.js";
import { consigli, bollini } from "./strategia.js";
import { inPreferiti } from "./preferiti.js";
import { isoGiorno, inCorso } from "./model.js";

export const TITOLI = { consigli: "Consigli", inCorso: "Partite in corso", prossime: "Prossime partite", preferiti: "I tuoi preferiti", contro: "Scelte che si contraddicono" };

// Filtro per giorno di Oggi: "" = tutti i giorni pubblicati, "oggi", "domani".
export const GIORNI = { oggi: "Oggi", domani: "Domani", "": "Tutti i giorni" };
const giornoDi = (x) => String(x.giorno || x.quando || "").slice(0, 10);
export function delGiorno(l, g, adesso = new Date()) {
  if (!g) return l;
  const d = isoGiorno(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + (g === "domani" ? 1 : 0)));
  // una partita di ieri sera ancora in corso dopo mezzanotte resta in Oggi
  return l.filter((x) => giornoDi(x) === d || (g === "oggi" && inCorso(x.quando, adesso)));
}

// I consigli seguono la strategia attiva; prossime partite, preferiti e contrasti sono elenchi di partite.
export function elenchi({ pool, partite, pref, strategia, giorno = "", adesso = new Date() }) {
  pool = delGiorno(pool, giorno, adesso);
  partite = delGiorno(partite, giorno, adesso);
  return {
    consigli: consigli(pool, strategia),
    inCorso: partite.filter((p) => inCorso(p.quando, adesso)),
    prossime: partite.filter((p) => !inCorso(p.quando, adesso)),
    preferiti: partite.filter((p) => inPreferiti(pref, p)),
    contro: partite.filter((p) => p.scelte.some((r) => r.contrasti.length)),
  };
}

// I consigli filtrati per bollino ("" = tutti).
export const conBollino = (l, k) => (k ? l.filter((r) => bollini(r).some(([x]) => x === k)) : l);

const dec = (v, n = 2) => (v === null || v === undefined || v === "" ? "" : String(Math.round(v * 10 ** n) / 10 ** n).replace(".", ","));

// Una riga per scelta, con l'elenco di Oggi da cui viene e la posizione nell'elenco. Per le partite si esporta la scelta
// mostrata in Oggi (la piu' probabile); per i contrasti tutte le scelte in contrasto.
export function esportaOggi(e, nomeStrategia = "") {
  const colonne = ["Elenco di Oggi", "Posizione", "Data", "Sport", "Lega", "Partita", "Scelta", "Mercato", "Quota", "Prob. %", "Valore %",
    "Sezioni d'accordo", "Perché", "In contrasto con", "Origine"];
  const riga = (k, n, r) => [k === "consigli" && nomeStrategia ? `Consigli (${nomeStrategia})` : TITOLI[k], n, r.quando, r.sport, r.lega, r.partita, r.selezione, r.mercato,
    dec(r.quota), dec(r.prob, 1), dec(r.valore, 1), r.consenso ?? "", bollini(r).map((b) => b[1]).join(" · "), (r.contrasti || []).join(" / "), (r.fonti || []).join(" + ")];
  const righe = [];
  for (const k of Object.keys(TITOLI)) {
    (e[k] || []).forEach((x, i) => {
      if (!x.scelte) righe.push(riga(k, i + 1, x));
      else if (k === "contro") x.scelte.filter((r) => r.contrasti.length).forEach((r) => righe.push(riga(k, i + 1, r)));
      else righe.push(riga(k, i + 1, dellaVm(x.scelte) || x.scelte[0]));
    });
  }
  return { colonne, righe };
}
