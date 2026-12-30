// Pallavolo, «Favorite convenienti»: la favorita vincente quando il modello la dà quasi sicura e la quota paga abbastanza. Funzioni pure.
// La regola e' stata scelta il 29/12/2026 sullo storico: 181 partite (quasi tutte di dicembre), 171 prese, 1,08 euro resi per ogni euro.
// Sono gli stessi dati con cui e' stata scelta: vale il conto delle partite dal giorno dopo, contaFavorite.
import { num, righe } from "./mercati.js";

export const FAVORITE = "volley_valore";
export const REGOLA = { prob: 80, quotaMax: 1.45, resa: 1 }; // probabilita' minima (%), quota massima, probabilita' x quota minima
export const PROVA = { n: 181, prese: 171, resa: 1.08 };
export const DAL = "2026-12-30";

export const conviene = (prob, quota, r = REGOLA) => prob >= r.prob - 1e-9 && quota > 1 && quota <= r.quotaMax + 1e-9 && (prob * quota) / 100 >= r.resa - 1e-9;

// La sezione, dalle partite di "volley_tutte": una riga per partita, prima quelle che rendono di piu'. null se la VM non le pubblica.
export function sezioneFavorite(sections) {
  const tutte = sections.find((s) => s.id === "volley_tutte"), out = [];
  if (!tutte) return null;
  for (const r of righe(tutte)) {
    const n = num(r.p_home), p1 = n > 1 ? n / 100 : n;
    if (!(p1 > 0 && p1 < 1)) continue;
    const casa = p1 >= 0.5, prob = Math.round((casa ? p1 : 1 - p1) * 1000) / 10, quota = num(casa ? r.q_home : r.q_away);
    if (conviene(prob, quota)) out.push([r.date, r.league, r.home, r.away, casa ? r.home : r.away, prob, quota, Math.ceil(10000 / prob - 1e-9) / 100, (casa ? r.q_book_home : r.q_book_away) || ""]);
  }
  out.sort((a, b) => b[5] * b[6] - a[5] * a[6]);
  return { id: FAVORITE, titolo: "Pallavolo: favorite convenienti", sport: "volley", calcolata: true, propria: true, righe: out,
    colonne: ["date", "league", "home", "away", "Scelta", "Prob %", "Quota", "Quota minima", "Bookmaker"] };
}

// Dai mesi dello storico, le favorite con la stessa regola dal giorno DAL: partite chiuse, prese e quanto ha reso un euro (null se nessuna).
export function contaFavorite(mesi) {
  let n = 0, prese = 0, reso = 0;
  for (const m of mesi) for (const [progetto, , sport, , giorno, , , scelte] of m?.righe || []) {
    if (progetto !== "mercati" || sport !== "Pallavolo" || giorno < DAL) continue;
    for (const [tipo, , , prob, quota, esito] of scelte || []) {
      if (tipo !== "vincente" || (esito !== 0 && esito !== 1) || !conviene(prob, quota)) continue;
      n++; prese += esito; reso += esito * quota;
    }
  }
  return { n, prese, resa: n ? reso / n : null };
}
