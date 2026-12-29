// Set della pallavolo: il 3-0 (0-3 se gioca fuori) della favorita, giocato a gruppi come i pareggi. Funzioni pure, usate da js/ui/set.js; i conti sono
// quelli di js/pareggi.js.
// Novembre e dicembre 2026, favorita a quota da 1,10 a 1,30: 3-0 uscito nel 40% di 213 partite, nel 51% delle 75 in cui il modello lo dava almeno al 45%.
import { pSet, setDaP } from "./mercati.js";
import { num } from "./slip.js";

export const QUANTI = [3, 4, 5, 6];
export const PER_COLONNA = [2, 3, 4];
export const P_MIN = 0.45; // probabilita' del 3-0 da cui una partita e' adatta
export const FASCIA = [1.1, 1.3]; // quota della favorita su cui la regola e' stata misurata

// Le partite della sezione "volley_tutte": tre e uno = il 3-0 e il 3-1 della favorita, scritti casa-ospite, {id, p}.
export function partiteSet(sec) {
  if (!sec?.righe) return [];
  return sec.righe.flatMap((r) => {
    const o = Object.fromEntries(sec.colonne.map((k, i) => [k, r[i]])), n = num(o.p_home), p1 = n > 1 ? n / 100 : n;
    if (!o.home || !o.away || !o.date || !(p1 > 0 && p1 < 1)) return [];
    const casa = p1 >= 0.5, s = setDaP(pSet(p1)), es = (id) => ({ id, p: s[id] }), quando = String(o.date).replace("T", " "), partita = `${o.home} - ${o.away}`, q = num(casa ? o.q_home : o.q_away);
    return [{ ref: `volley|${quando.slice(0, 10)}|${partita}`.toLowerCase(), partita, quando, giorno: quando.slice(0, 10), lega: o.league || "", fav: casa ? o.home : o.away, q: q > 1 ? q : null,
      tre: es(casa ? "3-0" : "0-3"), uno: es(casa ? "3-1" : "1-3") }];
  });
}
// 0 = favorita nella fascia misurata, 1 = quota piu' bassa (il 3-0 esce piu' spesso, ma puo' pagare poco), 2 = quota piu' alta o che manca: solo a mano.
const gruppo = (m) => (!m.q || m.q > FASCIA[1] ? 2 : m.q < FASCIA[0] ? 1 : 0);
export const adattaSet = (m) => m.tre.p >= P_MIN && gruppo(m) < 2;
// Prima le adatte nella fascia, dal 3-0 piu' probabile; poi quelle a quota piu' bassa, dalla quota piu' alta; poi le altre.
export const perSet = (partite) => [...partite].sort((a, b) => adattaSet(b) - adattaSet(a) || (adattaSet(a) && (gruppo(a) - gruppo(b) || (gruppo(a) === 1 && b.q - a.q))) || b.tre.p - a.tre.p);
// La quota da cui una giocata va almeno in pari.
export const quotaMinima = (p) => Math.ceil(100 / p - 1e-9) / 100;

// La giocata di una partita: un risultato solo. Di base il 3-0; il 3-1 solo se la quota scritta conviene e rende piu' di quella del 3-0.
// quote = {tre, uno} scritte a mano. Senza la quota del 3-0 vale la minima (stimata). conviene = false se quella scritta e' sotto la minima.
export function giocata(m, quote = {}) {
  const resa = (x, q) => (q ? x.p * q : null), t = resa(m.tre, quote.tre), u = resa(m.uno, quote.uno);
  const quale = u !== null && u >= 1 && u > (t ?? 1) ? "uno" : "tre", x = m[quale], q = quote[quale];
  return { m, quale, id: x.id, p: x.p, quota: q || quotaMinima(x.p), stimata: !q, conviene: !q || q >= quotaMinima(x.p) };
}
export const testoSet = (gambe, k = 2) => `Risultato in set, ${k >= gambe.length ? "tutti insieme" : k === 2 ? "tutte le coppie" : `tutti i gruppi di ${k}`}:\n${gambe.map((g) => `${g.m.partita}: ${g.id}${g.stimata ? ` (quota minima ${g.quota.toFixed(2).replace(".", ",")})` : ""}`).join("\n")}`;
