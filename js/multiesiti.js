// Bolletta di soli multi esiti: per ogni partita uno o due gruppi di punteggi, scelti nella direzione dei pronostici dell'app.
// Funzioni pure, usate da js/ui/multiesiti.js. Codici, probabilita' e quote stimate dei gruppi sono quelli di js/sistema.js ("M4|2-0 / 2-1 / 3-0 / 3-1").
//   Prima scelta: fra i gruppi con il risultato esatto previsto, quello con piu' punteggi d'accordo con il segno e con Over / Under 2.5.
//   Seconda scelta: serve a coprire altri risultati (Stefano, 29/12/2026). Fra i gruppi di almeno 3 punteggi che contengono il risultato piu' probabile,
//   quello che ne aggiunge di piu' alla prima; se non ce ne sono, fra tutti quelli con un punteggio in comune. Il punteggio in comune fa vincere tutte e due.
//   Con il pareggio probabile (X da 30% in su) la prima e' sempre il gruppo con 0-0 e 1-1 del multi esiti 4: seguendo la leggera favorita la scelta
//   usciva 4 volte su 24 contro 12.
// Su 483 partite chiuse dal 12 al 28 dicembre 2026: almeno una esce il 52% delle volte, come previsto (39% con la seconda che seguiva la stessa
// direzione), tutte e due il 12% (17%). Quanto torna per euro non cambia (0,83).
import { conEsatto, conti, vince } from "./sistema.js";
import { somma } from "./mercati.js";
import { pareggioProbabile } from "./pareggi.js";

export const QUANTE = [3, 4, 5, 6, 7, 8];
export const punteggi = (id) => id.slice(3).split(" / ");
const gol = (s) => s.split("-").map(Number), segno = (s) => { const [a, b] = gol(s); return Math.sign(a - b); };

// La direzione della partita: risultato esatto previsto, il suo segno (1, 0 = pareggio, -1) e Over o Under 2.5.
export const direzione = (m) => ({ esatto: m.esatto[0], segno: segno(m.esatto[0]), over: m.es["O2.5"].p >= 0.5 });
// I gruppi giocabili: quelli con la quota (con "Altro" non si puo' stimare).
export const gruppi = (m) => Object.keys(m.es).filter((id) => id[0] === "M" && m.es[id].q > 1);

const migliore = (l, ...voti) => [...l].sort((a, b) => { for (const v of voti) { const d = v(b) - v(a); if (Math.abs(d) > 1e-9) return d; } return 0; })[0] ?? null;
export const PAREGGIO = "M4|0-0 / 1-1 / 0-1 / 1-0";
export function prima(m) {
  if (pareggioProbabile(m) && m.es[PAREGGIO].q > 1) return PAREGGIO;
  const d = direzione(m), stessi = (id) => punteggi(id).filter((s) => segno(s) === d.segno);
  return migliore(gruppi(m).filter((id) => conEsatto(m, id)), (id) => stessi(id).filter((s) => gol(s)[0] + gol(s)[1] > 2.5 === d.over).length, (id) => stessi(id).length, (id) => m.es[id].p);
}
export const inComune = (a, b) => (a && b ? punteggi(a).filter((s) => punteggi(b).includes(s)) : []);
// Il risultato da tenere in tutte e due le scelte: quello previsto o, con il pareggio probabile, il piu' probabile in assoluto.
export function centro(m) {
  if (!pareggioProbabile(m)) return m.esatto[0];
  let best = [0, 0];
  m.g.forEach((r, i) => r.forEach((p, j) => { if (p > m.g[best[0]][best[1]]) best = [i, j]; }));
  return best.join("-");
}
export function seconda(m, a) {
  if (!a) return null;
  const c = centro(m), nuovi = (id) => somma(m.g, (i, j) => vince(id, i, j) && !vince(a, i, j));
  const l = gruppi(m).filter((id) => id !== a && nuovi(id) > 0);
  return migliore(l.filter((id) => punteggi(id).length >= 3 && punteggi(id).includes(c)), nuovi) ?? migliore(l.filter((id) => inComune(a, id).length), nuovi);
}

// Le partite che hanno tutte e due le scelte, da quella in cui esce piu' spesso almeno una scelta: [{m, ids: [prima, seconda], voto}].
export const adatteMulti = (partite) => partite.filter((m) => m.unica).map((m) => { const a = prima(m), b = seconda(m, a); return { m, ids: [a, b], voto: a && b ? somma(m.g, (i, j) => vince(a, i, j) || vince(b, i, j)) : 0 }; })
  .filter((x) => x.voto).sort((x, y) => y.voto - x.voto);

// I conti del sistema (js/sistema.js) piu' torna = quanto rientra in media per ogni euro giocato: le partite sono indipendenti, quindi e' un prodotto.
export function contiMulti(gambe, cent) {
  const c = conti(gambe, cent);
  return { ...c, torna: c.colonne && !c.mancano ? gambe.reduce((a, { m, ids, quote }) => a * ids.reduce((s, id, k) => s + m.es[id].p * quote[k], 0) / ids.length, 1) : null };
}
