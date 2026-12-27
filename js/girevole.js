// Metodo girevole: piu' bollette sulle stesse partite, con i pronostici che girano da una all'altra (dal foglio Excel di Stefano).
// Funzioni pure, usate da js/ui/girevole.js. "Originale" e' il foglio: 12 bollette in tre gruppi da quattro, in ogni gruppo la prima e' tutta di
// favorite, le altre tre si scambiano gli altri pronostici. "Su misura" (codice "multigol") non usa la doppia chance e mescola in ogni bolletta segno,
// gol e multigol: 4, 7 o 10 bollette, la X solo in alcune. Non sono un sistema: si giocano come multiple separate.
// I codici dei pronostici sono quelli di js/sistema.js, piu' "P" = pari (somma dei gol pari).
import { vince as vinceSistema, nomeEsito } from "./sistema.js";
import { somma } from "./mercati.js";

export const VERSIONI = ["multigol", "originale"];
export const QUANTE = [6, 7, 8, 9];
export const SCHEDINE = [4, 7, 10];
export const MIN_BOLLETTA = 1; // euro, minimo di Sisal per una multipla (guida scommesse, dicembre 2026)
export const QUOTA_PARI = 1.85; // Bet365 non da' il pari/dispari alla VM: nel foglio di Stefano stava fra 1,83 e 1,87
const FAVORITA = [1.2, 1.65]; // quota della favorita; nel foglio di Stefano fra 1,23 e 1,56
const MULTIGOL = [1.35, 2.1];
const MULTI_ESITI = 3.5; // quota minima del gruppo: prende il posto della X
const CORNER = { p: 0.5, q: 1.4 };

// Le righe del foglio, una per partita: F = segno della favorita, D = doppia chance, O = Over 2.5, N = No Goal, P = pari, X = pareggio.
const FOGLIO = ["DONX FOPN FPON", "FNOP DXON FNPO", "DNXO FPNO FONP", "FOPN FPON DONX", "DXON FNPO FNOP", "FPNO FONP DNXO", "FPON DONX FOPN", "FNPO FNOP DXON", "FONP DNXO FPNO"].map((r) => [...r.replaceAll(" ", "")]);
// Con meno di nove partite le righe si prendono in quest'ordine: doppie chance e X restano divise fra i tre gruppi.
const SCHEMA = [0, 1, 3, 2, 6, 5, 4, 8, 7].map((k) => FOGLIO[k]);
// Su misura: segno (F), il piu' probabile fra Over 2.5 e No Goal (G), un multigol (U) e due scelte dell'utente. alta: "X" o "M" (multi esiti);
// gol: "T" (il multigol piu' probabile), "A" (l'altro fra No Goal e Over 2.5) o "C" (Over corner).
export const ALTE = ["X", "M"], GOL = ["T", "A", "C"];
export const ruoliDi = (o) => (o.versione === "originale" ? ["F", "D", "O", "N", "P", "X"] : ["F", "G", o.gol, "U", o.alta]);
// La bolletta mista: un segno, due pronostici sui gol e quattro fra multigol e la scelta dell'utente (S), che scorrono di una partita a ogni
// bolletta. Dopo sette bollette si ricomincerebbe uguale: le successive prendono la fila a passo doppio.
const FILA = [..."FGSUGSU"];
// In quante bollette entra la quota alta: un pronostico solo, su partite diverse. Su 112 favorite di dicembre 2026, con 7 partite e 7 bollette, ne
// vince almeno una il 24% delle volte senza X, il 20% con la X in 3 e l'11% con la X in tutte.
const CON_ALTA = { 4: 2, 7: 3, 10: 4 };
// I ruoli di ogni bolletta: [[ruolo di ogni partita], ...]
function ruoliBollette(o, n) {
  if (o.versione === "originale") return Array.from({ length: 12 }, (_, b) => SCHEMA.slice(0, n).map((r) => r[b]));
  const alte = CON_ALTA[o.schedine];
  return Array.from({ length: o.schedine }, (_, b) => {
    const alta = b % 2 === 0 && b / 2 < alte ? Math.floor(((b / 2) * n) / alte) : -1;
    return Array.from({ length: n }, (_, k) => { const r = FILA[(k * (b < FILA.length ? 1 : 2) + b) % FILA.length]; return k === alta ? o.alta : r === "S" ? o.gol : r; });
  });
}

export const vince = (id, i, j, c = null) => (id === "P" ? (i + j) % 2 === 0 : vinceSistema(id, i, j, c));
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

// Le partite che hanno tutti i pronostici che servono: [{m, g, consigliata, ruoli: {F, D, ...}, es: {codice: {p, q}}}], dalla favorita piu' probabile.
// Si consigliano quelle con la favorita a quota da 1,20 a 1,65; le altre si possono scegliere a mano. Le probabilita' vengono dalle quote, non dalla VM.
export function partiteGirevole(partite) {
  const out = [];
  for (const m of partite) {
    const casa = m.es["1"].q <= m.es["2"].q, F = casa ? "1" : "2", D = casa ? "1X" : "X2", qf = m.es[F].q;
    if (!(qf > 1) || !(m.es[D].q > 1)) continue;
    const g = grigliaQuote(m);
    if (!g) continue;
    const p = (id) => somma(g, (i, j) => vince(id, i, j));
    const [T, U] = Object.keys(m.es).filter((id) => id[0] === "T" && m.es[id].q >= MULTIGOL[0] && m.es[id].q <= MULTIGOL[1]).map((id) => [id, p(id)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!U) continue;
    const over = p("O2.5") >= p("NG");
    // senza multi esiti o corner adatti resta il pronostico che avrebbero sostituito
    const M = Object.keys(m.es).filter((id) => id[0] === "M" && m.es[id].q >= MULTI_ESITI).map((id) => [id, p(id)]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "X";
    const C = Object.keys(m.es).filter((id) => id.startsWith("C+") && m.es[id].p >= CORNER.p && m.es[id].q >= CORNER.q).sort((a, b) => m.es[b].p - m.es[a].p)[0] ?? T;
    const ruoli = { F, D, X: "X", O: "O2.5", N: "NG", P: "P", G: over ? "O2.5" : "NG", A: over ? "NG" : "O2.5", T, U, M, C };
    out.push({ m, g, consigliata: qf >= FAVORITA[0] && qf <= FAVORITA[1], ruoli, es: Object.fromEntries([...new Set(Object.values(ruoli))].map((id) => [id, { p: id[0] === "C" ? m.es[id].p : p(id), q: id === "P" ? QUOTA_PARI : m.es[id].q }])) });
  }
  return out.sort((a, b) => b.es[b.ruoli.F].p - a.es[a.ruoli.F].p);
}

// Le bollette, ognuna con un pronostico per partita: [[codice, ...], ...]. Le partite sono al massimo nove. o = {versione, schedine, alta, gol}.
export const bollette = (partite, o) => ruoliBollette(o, partite.length).map((l) => l.map((r, k) => partite[k].ruoli[r]));

// I conti, esatti: per ogni risultato di ogni partita si guarda quali bollette restano vive. quota(x, codice), euro = puntata di ogni bolletta.
// I corner non dipendono dai gol. {spesa, lista: [{ids, quota, vincita, p, tipo}], almenoUna, riprende, cinque, torna}: torna = quanto rientra in media per ogni euro giocato.
export function contiGirevole(partite, o, quota, euro) {
  const col = bollette(partite, o), alta = ruoliBollette(o, partite.length).map((l) => l.includes(o.alta));
  let vive = new Map([[2 ** col.length - 1, 1]]);
  partite.forEach((x, k) => {
    const esiti = new Map(), dopo = new Map(), angoli = col.some((ids) => ids[k][0] === "C") ? x.m.c : [[null, 1]];
    x.g.forEach((r, i) => r.forEach((p, j) => { for (const [c, pc] of angoli) {
      let b = 0;
      col.forEach((ids, n) => { if (vince(ids[k], i, j, c)) b |= 1 << n; });
      esiti.set(b, (esiti.get(b) || 0) + p * pc);
    } }));
    for (const [a, pa] of vive) for (const [b, pb] of esiti) dopo.set(a & b, (dopo.get(a & b) || 0) + pa * pb);
    vive = dopo;
  });
  const lista = col.map((ids, n) => { const q = ids.reduce((a, id, k) => a * quota(partite[k], id), 1); return { ids, quota: q, vincita: q * euro, p: 0, tipo: o.versione !== "originale" ? (alta[n] ? "alta" : "mista") : n % 4 ? "girevole" : "favorite" }; });
  const spesa = col.length * euro, c = { spesa, lista, almenoUna: 0, riprende: 0, cinque: 0, torna: 0 };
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

// Testo da copiare di una bolletta.
const it = (x) => x.toFixed(2).replace(".", ",");
export const testoBolletta = (partite, x, n) => `Bolletta ${n + 1} (quota ${it(x.quota)})\n${partite.map(({ m }, k) => `${m.partita}: ${x.ids[k][0] === "M" ? `Multi esiti ${x.ids[k][1]} ` : ""}${nome(m, x.ids[k]).replaceAll(" / ", "/")}`).join("\n")}`;
