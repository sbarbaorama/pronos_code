// Bolletta di soli multi esiti: per ogni partita uno o due gruppi di punteggi, scelti nella direzione dei pronostici dell'app.
// Funzioni pure, usate da js/ui/multiesiti.js. Codici, probabilita' e quote stimate dei gruppi sono quelli di js/sistema.js ("M4|2-0 / 2-1 / 3-0 / 3-1").
//   Prima scelta: fra i gruppi con il risultato esatto previsto, quello con piu' punteggi d'accordo con il segno e con Over / Under 2.5.
//   Seconda scelta: di un altro multi esiti, mai con punteggi del segno opposto, con almeno un punteggio in comune con la prima (il previsto, se si
//   puo') e almeno uno nuovo dal segno giusto. Il punteggio in comune fa vincere tutte e due le scelte.
//   Con il pareggio probabile (X da 30% in su) la prima e' sempre il gruppo con 0-0 e 1-1 del multi esiti 4 e la seconda 0-0 / 1-1: seguendo la leggera
//   favorita restavano fuori i pareggi in 24 partite su 34, e la scelta usciva 4 volte su 24 contro 12 (previste 7 e 12, dicembre 2026).
// Su 502 partite chiuse dal 12 al 28 dicembre 2026: la prima e' uscita il 30% delle volte (prevista al 29%), almeno una il 38%, tutte e due il 16%.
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
export const PAREGGIO = ["M4|0-0 / 1-1 / 0-1 / 1-0", "M1|0-0 / 1-1"];
const sulPareggio = (m) => pareggioProbabile(m) && PAREGGIO.every((id) => m.es[id].q > 1);
export function prima(m) {
  if (sulPareggio(m)) return PAREGGIO[0];
  const d = direzione(m), stessi = (id) => punteggi(id).filter((s) => segno(s) === d.segno);
  return migliore(gruppi(m).filter((id) => conEsatto(m, id)), (id) => stessi(id).filter((s) => gol(s)[0] + gol(s)[1] > 2.5 === d.over).length, (id) => stessi(id).length, (id) => m.es[id].p);
}
export const inComune = (a, b) => (a && b ? punteggi(a).filter((s) => punteggi(b).includes(s)) : []);
export function seconda(m, a) {
  if (!a) return null;
  if (a === PAREGGIO[0] && sulPareggio(m)) return PAREGGIO[1];
  const d = direzione(m);
  // quanto aggiunge: la probabilita' dei punteggi nuovi nella direzione giusta (con un pareggio previsto vanno bene tutti)
  const nuovi = (id) => somma(m.g, (i, j) => vince(id, i, j) && !vince(a, i, j) && (!d.segno || Math.sign(i - j) === d.segno));
  const l = gruppi(m).filter((id) => id !== a && !(d.segno && punteggi(id).some((s) => segno(s) === -d.segno)) && inComune(a, id).length && nuovi(id) > 0);
  return migliore(l.filter((id) => conEsatto(m, id) && conEsatto(m, a)), nuovi) ?? migliore(l, nuovi);
}

// Le partite che hanno tutte e due le scelte, da quella che in media ne centra di piu': [{m, ids: [prima, seconda], voto}].
export const adatteMulti = (partite) => partite.filter((m) => m.unica).map((m) => { const a = prima(m), b = seconda(m, a); return { m, ids: [a, b], voto: a && b ? m.es[a].p + m.es[b].p : 0 }; })
  .filter((x) => x.voto).sort((x, y) => y.voto - x.voto);

// I conti del sistema (js/sistema.js) piu' torna = quanto rientra in media per ogni euro giocato: le partite sono indipendenti, quindi e' un prodotto.
export function contiMulti(gambe, cent) {
  const c = conti(gambe, cent);
  return { ...c, torna: c.colonne && !c.mancano ? gambe.reduce((a, { m, ids, quote }) => a * ids.reduce((s, id, k) => s + m.es[id].p * quote[k], 0) / ids.length, 1) : null };
}
