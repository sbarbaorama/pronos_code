// Bolletta automatica: cerca le combinazioni piu' probabili vicine alla quota obiettivo, una scelta per partita.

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

// {obiettivo, gambe (0 = da 2 a 8), probMin, valoreMin, quotaMin, evitaContrasti} -> al massimo 3 proposte
// {scelte, quota, prob, valore, vicina}. Ricerca "a fascio": si tengono solo le strade piu' promettenti.
export function proponi(pool, { obiettivo, gambe = 0, quante = 3, ...criteri } = {}) {
  const T = Math.log(obiettivo);
  if (!(T > 0)) return [];
  const gruppi = candidate(pool, criteri).slice(0, 40).map((l) => l.slice(0, 3)); // poche alternative per partita
  const possibili = (gambe > 0 ? [gambe] : [2, 3, 4, 5, 6, 7, 8]).filter((n) => n <= gruppi.length);
  const finali = [];
  for (const n of possibili) {
    let stati = [{ i: -1, q: 0, p: 0, scelte: [] }];
    for (let k = 0; k < n; k++) {
      const next = [], atteso = (T * (k + 1)) / n;
      for (const s of stati) {
        for (let i = s.i + 1; i <= gruppi.length - (n - k); i++) {
          for (const x of gruppi[i]) {
            const q = s.q + x.q, p = s.p + x.p;
            next.push({ i, q, p, v: p - 1.5 * Math.abs(q - atteso), prec: s, x });
          }
        }
      }
      next.sort((a, b) => b.v - a.v);
      stati = next.slice(0, FASCIO).map((s) => ({ i: s.i, q: s.q, p: s.p, scelte: [...s.prec.scelte, s.x.r] }));
    }
    finali.push(...stati);
  }
  const tutte = finali.map(({ q, p, scelte }) => {
    const quota = Math.exp(q), prob = Math.exp(p);
    return { scelte, quota: Math.round(quota * 100) / 100, prob: Math.round(prob * 1000) / 10, valore: Math.round((quota * prob - 1) * 1000) / 10,
      vicina: quota >= obiettivo * TOLL[0] && quota <= obiettivo * TOLL[1], p, dist: Math.abs(q - T) };
  });
  const vicine = tutte.filter((b) => b.vicina).sort((a, b) => b.p - a.p);
  const ordinate = vicine.length ? vicine : tutte.sort((a, b) => a.dist - b.dist);
  // proposte diverse: prima quelle con al massimo meta' delle partite in comune, poi si completa con le altre
  const out = [], comuni = (a, b) => a.scelte.filter((r) => b.scelte.some((x) => x.ref === r.ref)).length;
  for (const soglia of [0.5, 0.75, 0.99]) {
    for (const b of ordinate) {
      if (out.length >= quante) break;
      if (!out.includes(b) && out.every((o) => comuni(b, o) <= soglia * Math.min(b.scelte.length, o.scelte.length))) out.push(b);
    }
  }
  return out.map(({ p, dist, ...b }) => b);
}
