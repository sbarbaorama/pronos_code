// Pallavolo, scheda «Favorite»: le favorite convenienti (js/favorite.js) dello stesso giorno unite in bollette da 2 a 5 partite. Funzioni pure.
// Dal 1/11 al 29/12/2026, una bolletta al giorno con le prime per probabilita' x quota: 23 giorni, prese 22; sono pero' gli stessi dati con cui e'
// stata scelta la regola, e la probabilita' prevista era intorno all'80%: e' quella che si mostra.
import { scriviQuota } from "./slip.js";
import { conviene, REGOLA } from "./favorite.js";
import { rigaSquadraGen } from "./classifiche.js";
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
// I filtri pronti di «Favorite». Pallavolo dal 1/11 al 29/12/2026: partite che passano e quanto ha reso un euro (+-0,02). La regola stretta e' stata
// scelta su questi stessi dati; piu' si allarga, piu' il ritorno scende.
export const FILTRI = [
  { nome: "Stretto", ...REGOLA, prova: { n: 188, reso: 1.08 } },
  { nome: "Un po' più largo", prob: 75, quotaMax: 1.6, resa: 0.97, prova: { n: 273, reso: 1.06 } },
  { nome: "Largo", prob: 70, quotaMax: 1.8, resa: 0.95, prova: { n: 343, reso: 1.03 } },
];
// prime/ultime = quante squadre in cima e in fondo; divario = punti a partita in piu' della favorita.
export const FILTRO = { prob: 75, quotaMax: 1.6, resa: 0.97, primeUltime: true, prime: 4, ultime: 4, conDivario: true, divario: 0.8 };
export const filtroPronto = (f) => FILTRI.find((x) => ["prob", "quotaMax", "resa"].every((k) => x[k] === f[k]));

// La classifica delle due squadre, se stanno nella stessa: {fav: {pos, pt, g}, avv, squadre, divario, posti}; null se manca.
export function inClassifica(leghe, m, alias = new Map()) {
  const i = m.partita.indexOf(" - "), casa = m.partita.slice(0, i), osp = m.partita.slice(i + 3), x = [m.fav, m.fav === casa ? osp : casa].map((t) => rigaSquadraGen(leghe, "volley", m.lega, t, alias));
  if (!x[0] || !x[1] || x[0].lega !== x[1].lega) return null;
  const [fav, avv] = x.map(({ lega, riga }) => Object.fromEntries([["pos", "Pos"], ["pt", "Pt"], ["g", "G"]].map(([k, c]) => [k, num(riga[lega.colonne.indexOf(c)])])));
  if (![fav, avv].every((s) => s.pos > 0 && s.g > 0 && s.pt !== null)) return null;
  return { fav, avv, squadre: x[0].lega.righe.length, divario: fav.pt / fav.g - avv.pt / avv.g, posti: avv.pos - fav.pos };
}
const MIN_GARE = 5; // con meno partite giocate la classifica dice poco
// Perche' la classifica segnala la partita, sempre a favore della favorita del modello: "prime", "divario" o "".
// Prime e ultime: al massimo un terzo delle squadre, se no in un campionato da 8 la 4a contro la 5a sarebbe «prime contro ultime».
// Divario: anche almeno un quinto della classifica fra le due, cosi' conta il numero di squadre.
export function segnalata(c, f) {
  if (!c || c.fav.g < MIN_GARE || c.avv.g < MIN_GARE || c.posti <= 0) return "";
  const terzo = Math.floor(c.squadre / 3);
  if (f.primeUltime && c.fav.pos <= Math.min(f.prime, terzo) && c.avv.pos > c.squadre - Math.min(f.ultime, terzo)) return "prime";
  return f.conDivario && c.divario >= f.divario - 1e-9 && c.posti >= c.squadre / 5 ? "divario" : "";
}
// Con la quota scritta a mano al posto di quella della VM. Buone = quelle del filtro, prima chi rende di piu'.
export const conQuote = (l, quote = {}) => l.map((m) => (quote[m.ref] ? { ...m, q: quote[m.ref], mia: true } : m));
export const buone = (l, f = REGOLA) => l.filter((m) => m.q && conviene(m.p * 100, m.q, f)).sort((a, b) => b.p * b.q - a.p * a.q || b.p - a.p);

export function conti(gambe) {
  const quota = gambe.reduce((a, m) => a * m.q, 1), p = gambe.reduce((a, m) => a * m.p, 1);
  return { gambe, quota, p, resa: p * quota };
}
// Le bollette: quante = 1-3, n = partite in ognuna, 0 = automatico. Nessuna partita sta in due bollette; le bollette incomplete non si fanno
// (in automatico bastano 2 partite).
export function componi(l, n = 0, quante = 1, meta = QUOTA_AUTO, f = REGOLA) {
  const libere = buone(l, f), out = [];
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
export const testoCombinate = (l) => l.map((b, i) => `${l.length > 1 ? `Bolletta ${i + 1}, ` : ""}quota ${scriviQuota(b.quota)}\n${b.gambe.map((m) => `${m.partita}: vince ${m.fav} (${scriviQuota(m.q)})`).join("\n")}`).join("\n\n");
