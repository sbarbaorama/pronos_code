// Elenchi della pagina Oggi (gli stessi per la pagina e per l'esportazione in CSV).
import { migliorePerPartita } from "./builder.js";
import { consigliate } from "./auto.js";
import { conTipi } from "./tipi.js";
import { inPreferiti } from "./preferiti.js";

export const TITOLI = { consigliate: "Scommesse consigliate", prossime: "Prossime partite", preferiti: "I tuoi preferiti", valore: "Miglior valore",
  sicure: "Più probabili", accordo: "Sezioni d'accordo", contro: "Scelte che si contraddicono" };

// Tutti gli elenchi, interi: le scelte (consigliate, valore, sicure, accordo) e le partite (prossime, preferiti, contro).
export function elenchi({ pool, partite, pref, tipi, criteri }) {
  return {
    consigliate: consigliate(conTipi(pool, tipi), criteri, Infinity),
    prossime: partite,
    preferiti: partite.filter((p) => inPreferiti(pref, p)),
    valore: migliorePerPartita(pool.filter((r) => r.valore > 0 && r.prob >= 55 && !r.contrasti.length), "valore").sort((a, b) => b.valore - a.valore),
    sicure: migliorePerPartita(pool.filter((r) => r.quota > 1 && r.prob >= 70 && !r.contrasti.length), "prob").sort((a, b) => b.prob - a.prob),
    accordo: migliorePerPartita(pool.filter((r) => r.consenso >= 3), "consenso").sort((a, b) => b.consenso - a.consenso || (b.prob ?? 0) - (a.prob ?? 0)),
    contro: partite.filter((p) => p.scelte.some((r) => r.contrasti.length)),
  };
}

const dec = (v, n = 2) => (v === null || v === undefined || v === "" ? "" : String(Math.round(v * 10 ** n) / 10 ** n).replace(".", ","));

// Una riga per scelta, con l'elenco di Oggi da cui viene e la posizione nell'elenco. Per le partite si esporta la scelta
// mostrata in Oggi (la piu' probabile); per i contrasti tutte le scelte in contrasto.
export function esportaOggi(e) {
  const colonne = ["Elenco di Oggi", "Posizione", "Data", "Sport", "Lega", "Partita", "Scelta", "Mercato", "Quota", "Prob. %", "Valore %",
    "Sezioni d'accordo", "In contrasto con", "Origine"];
  const riga = (k, n, r) => [TITOLI[k], n, r.quando, r.sport, r.lega, r.partita, r.selezione, r.mercato, dec(r.quota), dec(r.prob, 1), dec(r.valore, 1),
    r.consenso ?? "", (r.contrasti || []).join(" / "), (r.fonti || []).join(" + ")];
  const righe = [];
  for (const k of Object.keys(TITOLI)) {
    (e[k] || []).forEach((x, i) => {
      if (!x.scelte) righe.push(riga(k, i + 1, x));
      else if (k === "contro") x.scelte.filter((r) => r.contrasti.length).forEach((r) => righe.push(riga(k, i + 1, r)));
      else righe.push(riga(k, i + 1, x.scelte[0]));
    });
  }
  return { colonne, righe };
}
