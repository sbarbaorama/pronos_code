// Metodo girevole: 12 bollette sulle stesse partite, con i pronostici che girano da una bolletta all'altra (dal foglio Excel di Stefano).
// Funzioni pure, usate da js/ui/girevole.js. Le 12 bollette sono tre gruppi da quattro: in ogni gruppo la prima e' tutta di favorite, le altre
// tre si scambiano gli altri pronostici. Non sono un sistema: si giocano come 12 multiple separate.
// I codici dei pronostici sono quelli di js/sistema.js, piu' "P" = pari (somma dei gol pari).
import { vince as vinceSistema, nomeEsito } from "./sistema.js";
import { somma } from "./mercati.js";

export const VERSIONI = ["multigol", "originale"];
export const QUANTE = [6, 7, 8, 9];
export const BOLLETTE = 12;
export const MIN_BOLLETTA = 1; // euro, minimo di Sisal per una multipla (guida scommesse, dicembre 2026)
export const QUOTA_PARI = 1.85; // Bet365 non da' il pari/dispari alla VM: nel foglio di Stefano stava fra 1,83 e 1,87
const FAVORITA = [1.2, 1.65]; // quota della favorita; nel foglio di Stefano fra 1,23 e 1,56
const MULTIGOL = [1.35, 2.1];

// Le righe del foglio, una per partita: F = segno della favorita, D = doppia chance, O = Over 2.5, N = No Goal, P = pari, X = pareggio.
const FOGLIO = ["DONX FOPN FPON", "FNOP DXON FNPO", "DNXO FPNO FONP", "FOPN FPON DONX", "DXON FNPO FNOP", "FPNO FONP DNXO", "FPON DONX FOPN", "FNPO FNOP DXON", "FONP DNXO FPNO"].map((r) => [...r.replaceAll(" ", "")]);
// Con meno di nove partite le righe si prendono in quest'ordine: doppie chance e X restano divise fra i tre gruppi.
const SCHEMA = [0, 1, 3, 2, 6, 5, 4, 8, 7].map((k) => FOGLIO[k]);
// Con multigol: il piu' probabile fra Over 2.5 e No Goal (G) e due multigol (T, U) al posto dell'altro e del pari.
const CAMBI = { originale: {}, multigol: { O: "G", N: "T", P: "U" } };
export const ruoliDi = (versione) => (versione === "multigol" ? ["F", "D", "G", "T", "U", "X"] : ["F", "D", "O", "N", "P", "X"]);

export const vince = (id, i, j) => (id === "P" ? (i + j) % 2 === 0 : vinceSistema(id, i, j));
export const nome = (m, id) => (id === "P" ? "Pari" : nomeEsito(m, id));

// La griglia dei risultati della VM riportata a quello che dicono le quote Bet365 tolto il margine: segno, numero di gol e Goal / No Goal si
// aggiustano a turno finche' tornano tutti. Su 498 partite di dicembre 2026 l'errore e' piu' basso della griglia di partenza su segno, Over 2.5,
// No Goal e multigol. null se manca una quota.
export function grigliaQuote(m) {
  const q = (id) => m.es[id]?.q;
  if (["1", "X", "2", "GG", "NG", "O1.5", "U1.5", "O2.5", "U2.5", "O3.5", "U3.5"].some((id) => !(q(id) > 1))) return null;
  const quote = (...ids) => { const t = ids.reduce((a, id) => a + 1 / q(id), 0); return ids.map((id) => 1 / q(id) / t); };
  const o1 = quote("O1.5", "U1.5")[0], o2 = Math.min(o1, quote("O2.5", "U2.5")[0]), o3 = Math.min(o2, quote("O3.5", "U3.5")[0]);
  const vincoli = [[(i, j) => (i > j ? 0 : i === j ? 1 : 2), quote("1", "X", "2")], [(i, j) => Math.max(0, Math.min(3, i + j - 1)), [1 - o1, o1 - o2, o2 - o3, o3]], [(i, j) => (i && j ? 0 : 1), quote("GG", "NG")]];
  let g = m.g;
  for (let giro = 0; giro < 30; giro++) for (const [classe, voluta] of vincoli) {
    const ora = voluta.map(() => 0);
    g.forEach((r, i) => r.forEach((p, j) => { ora[classe(i, j)] += p; }));
    g = g.map((r, i) => r.map((p, j) => { const k = classe(i, j); return ora[k] ? (p * voluta[k]) / ora[k] : 0; }));
  }
  const t = somma(g, () => true);
  return g.map((r) => r.map((p) => p / t));
}

// Le partite adatte: una favorita con quota da 1,20 a 1,65 e tutti i pronostici che servono. [{m, g, ruoli: {F, D, ...}, es: {codice: {p, q}}}],
// dalla favorita piu' probabile. Le probabilita' vengono dalle quote, non dalla VM.
export function adatteGirevole(partite) {
  const out = [];
  for (const m of partite) {
    const casa = m.es["1"].q <= m.es["2"].q, F = casa ? "1" : "2", D = casa ? "1X" : "X2", qf = m.es[F].q;
    if (!(qf >= FAVORITA[0] && qf <= FAVORITA[1]) || !(m.es[D].q > 1)) continue;
    const g = grigliaQuote(m);
    if (!g) continue;
    const p = (id) => somma(g, (i, j) => vince(id, i, j));
    const [T, U] = Object.keys(m.es).filter((id) => id[0] === "T" && m.es[id].q >= MULTIGOL[0] && m.es[id].q <= MULTIGOL[1]).map((id) => [id, p(id)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!U) continue;
    const ruoli = { F, D, X: "X", O: "O2.5", N: "NG", P: "P", G: p("O2.5") >= p("NG") ? "O2.5" : "NG", T, U };
    out.push({ m, g, ruoli, es: Object.fromEntries([...new Set(Object.values(ruoli))].map((id) => [id, { p: p(id), q: id === "P" ? QUOTA_PARI : m.es[id].q }])) });
  }
  return out.sort((a, b) => b.es[b.ruoli.F].p - a.es[a.ruoli.F].p);
}

// Le 12 bollette, ognuna con un pronostico per partita: [[codice, ...], ...]. Le partite sono al massimo nove.
export const bollette = (partite, versione) => Array.from({ length: BOLLETTE }, (_, b) => partite.map((x, k) => { const r = SCHEMA[k][b]; return x.ruoli[CAMBI[versione][r] ?? r]; }));

// I conti, esatti: per ogni risultato di ogni partita si guarda quali bollette restano vive. quota(x, codice), euro = puntata di ogni bolletta.
// {spesa, lista: [{ids, quota, vincita, p}], almenoUna, riprende, cinque, torna}: torna = quanto rientra in media per ogni euro giocato.
export function contiGirevole(partite, versione, quota, euro) {
  const col = bollette(partite, versione);
  let vive = new Map([[2 ** BOLLETTE - 1, 1]]);
  partite.forEach((x, k) => {
    const esiti = new Map(), dopo = new Map();
    x.g.forEach((r, i) => r.forEach((p, j) => {
      let b = 0;
      col.forEach((ids, n) => { if (vince(ids[k], i, j)) b |= 1 << n; });
      esiti.set(b, (esiti.get(b) || 0) + p);
    }));
    for (const [a, pa] of vive) for (const [b, pb] of esiti) dopo.set(a & b, (dopo.get(a & b) || 0) + pa * pb);
    vive = dopo;
  });
  const lista = col.map((ids) => { const q = ids.reduce((a, id, k) => a * quota(partite[k], id), 1); return { ids, quota: q, vincita: q * euro, p: 0 }; });
  const spesa = BOLLETTE * euro, c = { spesa, lista, almenoUna: 0, riprende: 0, cinque: 0, torna: 0 };
  if (!partite.length) return c;
  for (const [b, p] of vive) {
    let v = 0;
    lista.forEach((x, n) => { if (b & (1 << n)) { v += x.vincita; x.p += p; } });
    if (v) c.almenoUna += p;
    if (v >= spesa * (1 - 1e-9)) c.riprende += p;
    if (v >= 5 * spesa) c.cinque += p;
    c.torna += (p * v) / spesa;
  }
  return c;
}

// Testo da copiare: le 12 bollette una sotto l'altra.
const it = (x) => x.toFixed(2).replace(".", ",");
export const testoBolletta = (partite, x, n) => `Bolletta ${n + 1} (quota ${it(x.quota)})\n${partite.map(({ m }, k) => `${m.partita}: ${nome(m, x.ids[k])}`).join("\n")}`;
