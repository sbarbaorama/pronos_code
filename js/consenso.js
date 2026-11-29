// Quante sezioni sono d'accordo su una scelta e quali scelte della stessa partita si contraddicono.

const segno = (s, r) => {
  const t = String(s).trim().toLowerCase(), [c, o] = String(r.partita).split(" - ").map((x) => x.trim().toLowerCase());
  if (t === "1" || t === c) return "1";
  if (t === "2" || t === o) return "2";
  return t === "x" || t === "pareggio" ? "x" : null;
};
const mercato = (r) => String(r.mercato).toLowerCase();

// Esiti finali che rendono vincente la scelta, come elenco di 1, x, 2; null se il mercato e' un altro.
function esiti(r) {
  const m = mercato(r), s = String(r.selezione).trim().toLowerCase();
  if (m === "1x2" || m === "testa a testa") { const g = segno(s, r); return g ? [g] : null; }
  if (m === "doppia chance" && /^(1x|x1|x2|2x|12|21)$/.test(s)) return [...s];
  return null;
}
const linea = (r) => {
  const x = /^(over|under)\s+(\d+(?:[.,]\d+)?)$/i.exec(String(r.selezione).trim());
  return x ? { over: x[1].toLowerCase() === "over", v: Number(x[2].replace(",", ".")) } : null;
};

// Le due scelte non possono essere entrambe vincenti?
export function contrasta(a, b) {
  if (a.ref !== b.ref) return false;
  const ea = esiti(a), eb = esiti(b);
  if (ea && eb) return !ea.some((x) => eb.includes(x));
  if (mercato(a) !== mercato(b)) return false;
  const la = linea(a), lb = linea(b);
  if (la && lb) return la.over !== lb.over && (la.over ? la.v >= lb.v : lb.v >= la.v);
  if (/^goal/.test(mercato(a))) return String(a.selezione).toLowerCase() !== String(b.selezione).toLowerCase();
  return false;
}

const gruppi = (pool) => {
  const g = new Map();
  for (const r of pool) {
    if (!g.has(r.ref)) g.set(r.ref, []);
    g.get(r.ref).push(r);
  }
  return g;
};

// Una scelta che il modello ritiene improbabile non contraddice le altre (un Over 3.5 al 29% va d'accordo con un Under 2.5).
// Senza probabilita' conta: la sezione la propone comunque come preferita.
export const PROB_CONTRASTO = 50;
const conta = (r) => r.prob === null || r.prob === undefined || r.prob >= PROB_CONTRASTO;

// Aggiunge a ogni scelta consenso (numero di sezioni che la contengono) e contrasti (testi delle scelte incompatibili).
export function annota(pool) {
  for (const rows of gruppi(pool).values()) {
    for (const r of rows) {
      r.consenso = new Set(r.fonti || []).size;
      r.contrasti = rows.filter((x) => x !== r && conta(r) && conta(x) && contrasta(r, x)).map((x) => `${x.mercato}: ${x.selezione}`);
    }
  }
  return pool;
}

// Partite del pool in ordine di orario, ognuna con le scelte dalla piu' probabile.
export function partite(pool) {
  return [...gruppi(pool).entries()].map(([ref, rows]) => ({ ref, partita: rows[0].partita, lega: rows[0].lega, sport: rows[0].sport,
    quando: rows[0].quando, giorno: rows[0].giorno, scelte: [...rows].sort((a, b) => (b.prob ?? -1) - (a.prob ?? -1)) }))
    .sort((a, b) => String(a.quando).localeCompare(String(b.quando)) || a.partita.localeCompare(b.partita));
}
