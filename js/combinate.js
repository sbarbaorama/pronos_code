// Pallavolo, scheda «Favorite»: le favorite convenienti (js/favorite.js) dello stesso giorno unite in bollette da 2 a 5 partite. Funzioni pure.
// Dal 1/11 al 29/12/2026, una bolletta al giorno con le prime per probabilita' x quota: 23 giorni, prese 22; sono pero' gli stessi dati con cui e'
// stata scelta la regola, e la probabilita' prevista era intorno all'80%: e' quella che si mostra.
import { conviene } from "./favorite.js";
import { righe, num } from "./mercati.js";

export const PARTITE = [2, 3, 4, 5];
export const BOLLETTE = [1, 2, 3];
export const QUOTA_AUTO = 1.4; // numero di partite consigliato: quante ne servono per arrivare a questa quota, se non ne sceglie un'altra

// Tutte le partite di "volley_tutte" con la favorita almeno al minimo della regola: {ref, partita, quando, giorno, lega, fav, p, q, book}; q = null senza quota.
export function favorite(sec) {
  return righe(sec).flatMap((r) => {
    const n = num(r.p_home), p1 = n > 1 ? n / 100 : n;
    if (!r.home || !r.away || !r.date || !(p1 > 0 && p1 < 1)) return [];
    const casa = p1 >= 0.5, quando = String(r.date).replace("T", " "), partita = `${r.home} - ${r.away}`, q = num(casa ? r.q_home : r.q_away);
    return [{ ref: `volley|${quando.slice(0, 10)}|${partita}`.toLowerCase(), partita, quando, giorno: quando.slice(0, 10), lega: r.league || "", fav: casa ? r.home : r.away,
      p: Math.round((casa ? p1 : 1 - p1) * 1000) / 1000, q: q > 1 ? q : null, book: (casa ? r.q_book_home : r.q_book_away) || "" }];
  });
}
// Con la quota scritta a mano al posto di quella della VM. Buone = quelle della regola, prima chi rende di piu'.
export const conQuote = (l, quote = {}) => l.map((m) => (quote[m.ref] ? { ...m, q: quote[m.ref], mia: true } : m));
export const buone = (l) => l.filter((m) => m.q && conviene(m.p * 100, m.q)).sort((a, b) => b.p * b.q - a.p * a.q || b.p - a.p);

export function conti(gambe) {
  const quota = gambe.reduce((a, m) => a * m.q, 1), p = gambe.reduce((a, m) => a * m.p, 1);
  return { gambe, quota, p, resa: p * quota };
}
// Le bollette: quante = 1-3, n = partite in ognuna, 0 = automatico. Nessuna partita sta in due bollette; le bollette incomplete non si fanno
// (in automatico bastano 2 partite).
export function componi(l, n = 0, quante = 1, meta = QUOTA_AUTO) {
  const libere = buone(l), out = [];
  while (out.length < quante) {
    let k = n;
    if (!n) { k = 2; while (k < Math.min(PARTITE.at(-1), libere.length) && conti(libere.slice(0, k)).quota < meta - 1e-9) k++; }
    if (libere.length < k) break;
    const scelte = libere.slice(0, k);
    // Quelle che non servono per arrivare alla quota si tolgono, dalla quota piu' bassa.
    if (!n) for (const m of [...scelte].sort((a, b) => a.q - b.q)) if (scelte.length > 2 && conti(scelte.filter((x) => x !== m)).quota >= meta - 1e-9) scelte.splice(scelte.indexOf(m), 1);
    for (const m of scelte) libere.splice(libere.indexOf(m), 1);
    out.push(conti(scelte.sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it"))));
  }
  return out;
}
// Le bollette scelte a mano: scelte = [[ref, ...], ...], una lista per bolletta. Le partite gia' iniziate non ci sono piu'; una bolletta puo' restare vuota.
export const aMano = (l, scelte) => scelte.map((refs) => conti(l.filter((m) => m.q && refs.includes(m.ref)).sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it"))));
// Sposta una partita nella bolletta n (0 = la prima), o la toglie con n = -1.
export const sposta = (scelte, ref, n) => scelte.map((refs, i) => [...refs.filter((r) => r !== ref), ...(i === n ? [ref] : [])]);
export const gambeDi = (b) => b.gambe.map((m) => ({ e: m.partita, m: "Testa a testa", s: m.fav, o: m.q, p: Math.round(m.p * 1000) / 10, q: m.quando, sp: "Pallavolo", l: m.lega }));
export const testoCombinate = (l) => l.map((b, i) => `${l.length > 1 ? `Bolletta ${i + 1}, ` : ""}quota ${b.quota.toFixed(2).replace(".", ",")}\n${b.gambe.map((m) => `${m.partita}: vince ${m.fav} (${m.q.toFixed(2).replace(".", ",")})`).join("\n")}`).join("\n\n");
