// Bolletta automatica: cerca le combinazioni piu' probabili vicine alla quota obiettivo, una scelta per partita.
import { arrotondaQuota } from "./slip.js";

const TOLL = [0.9, 1.15]; // quota accettata: da -10% a +15% dell'obiettivo
const FASCIO = 200;

// "Resa": probabilita' rispetto alla quota (logaritmo di probabilita' x quota; 0 = quota giusta).
const resa = (x) => x.p + x.q;

// Scelte adatte, raggruppate per partita: in ogni gruppo dalla resa migliore, e i gruppi dal migliore.
function candidate(pool, { probMin = 60, valoreMin = null, quotaMin = 1.05, evitaContrasti = true } = {}) {
  const per = new Map();
  for (const r of pool) {
    if (!(r.quota >= quotaMin && r.quota > 1) || !(r.prob >= probMin) || !(r.prob > 0)) continue;
    if (valoreMin !== null && !(r.valore !== null && r.valore >= valoreMin)) continue;
    if (evitaContrasti && r.contrasti?.length) continue;
    if (!per.has(r.ref)) per.set(r.ref, []);
    per.get(r.ref).push({ r, q: Math.log(r.quota), p: Math.log(Math.min(r.prob, 99.5) / 100) });
  }
  return [...per.values()].map((l) => l.sort((a, b) => resa(b) - resa(a))).sort((a, b) => resa(b[0]) - resa(a[0]));
}

// Scommesse singole consigliate: stessi criteri delle bollette, la scelta migliore di ogni partita, dalla resa piu' alta.
// Se non si chiede un valore minimo si scartano quelle con valore negativo.
export const consigliate = (pool, opzioni = {}, quante = 6) =>
  candidate(pool, { ...opzioni, valoreMin: opzioni.valoreMin ?? 0 }).slice(0, quante).map((g) => g[0].r);

// I migliori `n` per punteggio v (a parita', il primo generato): un mucchio dal peggiore, senza ordinare tutto.
// Stesso risultato di ordinare tutti i candidati e tenerne i primi n, ma senza creare un oggetto per ogni scartato.
const peggiore = (a, b) => a.v < b.v || (a.v === b.v && a.o > b.o);
function inMucchio(h, x) {
  let i = h.push(x) - 1;
  while (i > 0) { const p = (i - 1) >> 1; if (!peggiore(h[i], h[p])) break; [h[i], h[p]] = [h[p], h[i]]; i = p; }
}
function sostituisciMinimo(h, x) {
  h[0] = x;
  for (let i = 0; ;) {
    const l = 2 * i + 1, r = l + 1; let m = i;
    if (l < h.length && peggiore(h[l], h[m])) m = l;
    if (r < h.length && peggiore(h[r], h[m])) m = r;
    if (m === i) return;
    [h[i], h[m]] = [h[m], h[i]]; i = m;
  }
}

const LIBERI = [2, 3, 4, 5, 6, 7, 8];

// La combinazione migliore tra i gruppi dati: la piu' probabile vicina alla quota obiettivo, altrimenti la piu' vicina.
// gambe: un numero (0 = da 2 a 8) o l'elenco dei numeri di eventi ammessi.
function migliore(gruppi, T, obiettivo, gambe) {
  const possibili = (Array.isArray(gambe) ? gambe : gambe > 0 ? [gambe] : LIBERI).filter((n) => n <= gruppi.length);
  let best = null;
  for (const n of possibili) {
    let stati = [{ i: -1, q: 0, p: 0, scelte: [] }];
    for (let k = 0; k < n; k++) {
      const next = [], atteso = (T * (k + 1)) / n;
      let o = 0;
      for (const s of stati) {
        for (let i = s.i + 1; i <= gruppi.length - (n - k); i++) {
          for (const x of gruppi[i]) {
            const q = s.q + x.q, p = s.p + x.p, v = p - 1.5 * Math.abs(q - atteso);
            o++;
            if (next.length < FASCIO) inMucchio(next, { i, q, p, v, o, prec: s, x });
            else if (v > next[0].v) sostituisciMinimo(next, { i, q, p, v, o, prec: s, x });
          }
        }
      }
      next.sort((a, b) => b.v - a.v || a.o - b.o);
      stati = next.map((s) => ({ i: s.i, q: s.q, p: s.p, scelte: [...s.prec.scelte, s.x.r] }));
    }
    for (const s of stati) {
      const quota = Math.exp(s.q), vicina = quota >= obiettivo * TOLL[0] && quota <= obiettivo * TOLL[1], dist = Math.abs(s.q - T);
      const meglio = !best || (vicina && !best.vicina) || (vicina === best.vicina && (vicina ? s.p > best.s.p : dist < best.dist));
      if (meglio) best = { s, vicina, dist };
    }
  }
  if (!best) return null;
  const { s, vicina } = best, quota = Math.exp(s.q), prob = Math.exp(s.p);
  return { scelte: s.scelte, quota: arrotondaQuota(quota), prob: Math.round(prob * 1000) / 10, valore: Math.round((quota * prob - 1) * 1000) / 10, vicina };
}

// {obiettivo, gambe (0 = da 2 a 8), probMin, valoreMin, quotaMin, evitaContrasti} -> al massimo `quante` proposte
// {scelte, quota, prob, valore, vicina}. Ogni pronostico compare in una sola proposta: dopo ogni proposta i suoi pronostici
// escono dalla ricerca (la stessa partita puo' tornare con un pronostico diverso). Ricerca "a fascio".
// Con gambe 0 (liberi) ogni proposta prova un numero di eventi non ancora proposto: due eventi sono quasi sempre piu'
// probabili di tre, e senza questa regola le proposte sarebbero tutte da due anche quando una da tre e' vicina all'obiettivo.
export function proponi(pool, { obiettivo, gambe = 0, quante = 3, ...criteri } = {}) {
  const T = Math.log(obiettivo);
  if (!(T > 0)) return [];
  const tutti = candidate(pool, criteri), usati = new Set(), contati = new Set(), out = [];
  while (out.length < quante) {
    const gruppi = tutti.map((l) => l.filter((x) => !usati.has(x.r)).slice(0, 3)).filter((l) => l.length).slice(0, 40); // poche alternative per partita
    const altri = gambe > 0 ? [] : LIBERI.filter((n) => !contati.has(n)), nuova = altri.length ? migliore(gruppi, T, obiettivo, altri) : null;
    const b = nuova?.vicina ? nuova : migliore(gruppi, T, obiettivo, gambe);
    if (!b) break;
    contati.add(b.scelte.length);
    b.scelte.forEach((r) => usati.add(r));
    out.push(b);
  }
  return out;
}
