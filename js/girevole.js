// Metodo girevole: piu' bollette sulle stesse partite, con i pronostici che girano da una all'altra (dal foglio Excel di Stefano).
// Funzioni pure, usate da js/ui/girevole.js. "Originale" e' il foglio: 12 bollette in tre gruppi da quattro, in ogni gruppo la prima e' tutta di
// favorite, le altre tre si scambiano gli altri pronostici. "Su misura" (codice "multigol") non usa la doppia chance e mescola in ogni bolletta segno,
// gol, multigol e X: da 4 a 16 bollette, la X solo in alcune. "Da zero" (codice "zero") fa girare i 4, 5 o 6 tipi di pronostico scelti dall'utente. Non sono un sistema: si giocano come multiple separate.
// I codici dei pronostici sono quelli di js/sistema.js, piu' "P" = pari (somma dei gol pari).
import { vince as vinceSistema, nomeEsito, conEsatto } from "./sistema.js";
import { scriviQuota } from "./slip.js";
import { somma } from "./mercati.js";

export const VERSIONI = ["multigol", "zero", "originale"];
export const QUANTE = [6, 7, 8, 9], QUANTE_ZERO = [4, 5, 6, 7, 8, 9];
export const SCHEDINE = Array.from({ length: 13 }, (_, i) => i + 4);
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
// Da zero: i tipi che si possono mettere in una colonna. Quelli che dipendono dalla partita (favorita, multigol, multi esiti, corner) li calcola partiteGirevole().
export const TIPI = { F: "Favorita", S: "Sfavorita", X: "Pareggio", D: "Doppia chance", GG: "Goal", N: "No Goal", O1: "Over 1.5", O: "Over 2.5", O3: "Over 3.5", U2: "Under 2.5", U3: "Under 3.5", P: "Pari",
  T: "Multigol", U: "2° multigol", M: "Multi esiti", C: "Over corner" };
export const GIRI = [4, 5, 6]; // quanti pronostici girano
export const ESEMPIO = { 4: ["F", "O", "N", "T"], 5: ["F", "O", "N", "T", "X"], 6: ["F", "O", "N", "T", "GG", "X"] };
export const ruoliDi = (o) => (o.versione === "zero" ? o.tipi : o.versione === "originale" ? ["F", "D", "O", "N", "P", "X"] : ["F", "G", o.gol, "U", o.alta]);
// Le schedine possibili: da zero almeno una per ogni pronostico che gira, cosi' ogni partita li ha tutti.
export const schedineDi = (o) => (o.versione === "zero" ? SCHEDINE.filter((k) => k >= o.tipi.length) : SCHEDINE);
// Si parte dalla partita: prima la quota alta, una volta sola, poi gli altri quattro a turno nelle bollette che restano, sfasati da una partita
// all'altra. Da 5 bollette in su ogni partita ha cosi' tutti e cinque i pronostici.
const ALTRI = ["F", "G", "T", "U"];
// Le quote alte stanno insieme in tre bollette: su 100 gruppi di favorite di dicembre 2026, con 7 partite e 7 bollette, ne vince almeno una il 17%
// delle volte, contro l'11% con una X in ogni bolletta. Con 4 bollette cinque pronostici non ci stanno: la quota alta entra solo in due partite.
const CON_ALTA = [0, 2, 4];
const bollettaAlta = (k, n, tante) => (tante > ALTRI.length ? CON_ALTA[k % CON_ALTA.length] : k === 0 ? 0 : k === n >> 1 ? 2 : -1);
// Come si sfasa la partita k: ogni giro completo dei pronostici cambia passo, senno' le bollette si ripetono.
const passo = (k, giro) => [k, -k, k >> 1, k + (k >> 1)][giro];
function ruoliPartita(o, k, n) {
  const alta = bollettaAlta(k, n, o.schedine);
  let i = 0; // quanti degli altri sono gia' messi
  return Array.from({ length: o.schedine }, (_, b) => {
    if (b === alta) return o.alta;
    // con 4 bollette la quota alta prende il posto di uno dei quattro
    const j = o.schedine > ALTRI.length ? i++ : b;
    return ALTRI[(((j + passo(k, j >> 2)) % 4) + 4) % 4].replace("T", o.gol);
  });
}
// I ruoli di ogni bolletta: [[ruolo di ogni partita], ...]
function ruoliBollette(o, n) {
  if (o.versione === "originale") return Array.from({ length: 12 }, (_, b) => SCHEMA.slice(0, n).map((r) => r[b]));
  const t = o.tipi?.length, partite = Array.from({ length: n }, (_, k) => (o.versione === "zero"
    ? Array.from({ length: o.schedine }, (_, b) => o.tipi[(((b + passo(k, Math.floor(b / t))) % t) + t) % t]) : ruoliPartita(o, k, n)));
  return Array.from({ length: o.schedine }, (_, b) => partite.map((r) => r[b]));
}

// Le caselle cambiate a mano: {schedine (o "originale", o "zero5-10" = 5 pronostici e 10 schedine): {partita: {bolletta: codice}}}. Cambiando il numero di schedine le altre restano da parte.
const gruppo = (o) => (o.versione === "originale" ? "originale" : o.versione === "zero" ? `zero${o.tipi.length}-${o.schedine}` : String(o.schedine));
const aMano = (x, o, b) => { const id = o.mano?.[gruppo(o)]?.[x.m.ref]?.[b]; return id && x.es[id] ? id : null; };
// Un nuovo elenco con quella casella cambiata; id null = torna a quella calcolata.
export function cambiaCasella(mano, o, ref, b, id) {
  const g = gruppo(o), { [b]: _, ...resto } = mano[g]?.[ref] || {};
  return { ...mano, [g]: { ...mano[g], [ref]: id ? { ...resto, [b]: id } : resto } };
}
export const quanteAMano = (partite, o) => ruoliBollette(o, partite.length).reduce((t, _, b) => t + partite.filter((x) => aMano(x, o, b)).length, 0);

export const vince = (id, i, j, c = null) => (id === "P" ? (i + j) % 2 === 0 : vinceSistema(id, i, j, c));
export const nome = (m, id) => (id === "P" ? "Pari" : nomeEsito(m, id));

// Le partite che hanno tutti i pronostici che servono: [{m, g, consigliata, ruoli: {F, D, ...}, es: {codice: {p, q}}}], dalla favorita piu' probabile.
// Si consigliano quelle con la favorita a quota da 1,20 a 1,65; le altre si possono scegliere a mano. Le probabilita' sono quelle di tutta l'app
// (modelloCalcio); senza una delle quote Bet365 la partita non c'e'.
export function partiteGirevole(partite) {
  const out = [];
  for (const m of partite) {
    const casa = m.es["1"].q <= m.es["2"].q, F = casa ? "1" : "2", D = casa ? "1X" : "X2", qf = m.es[F].q;
    if (!(qf > 1) || !(m.es[D].q > 1)) continue;
    if (!m.unica) continue;
    const g = m.g;
    const p = (id) => somma(g, (i, j) => vince(id, i, j));
    const [T, U] = Object.keys(m.es).filter((id) => id[0] === "T" && m.es[id].q >= MULTIGOL[0] && m.es[id].q <= MULTIGOL[1]).map((id) => [id, p(id)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!U) continue;
    const over = p("O2.5") >= p("NG");
    // il multi esiti e' il gruppo piu' probabile fra quelli col risultato esatto previsto, come in Sistema; senza multi esiti o corner adatti resta il pronostico che avrebbero sostituito
    const M = Object.keys(m.es).filter((id) => id[0] === "M" && conEsatto(m, id) && m.es[id].q >= MULTI_ESITI).map((id) => [id, p(id)]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "X";
    const C = Object.keys(m.es).filter((id) => id.startsWith("C+") && m.es[id].p >= CORNER.p && m.es[id].q >= CORNER.q).sort((a, b) => m.es[b].p - m.es[a].p)[0] ?? T;
    const ruoli = { F, D, X: "X", O: "O2.5", N: "NG", P: "P", G: over ? "O2.5" : "NG", A: over ? "NG" : "O2.5", T, U, M, C, S: casa ? "2" : "1", GG: "GG", O1: "O1.5", O3: "O3.5", U2: "U2.5", U3: "U3.5" };
    out.push({ m, g, consigliata: qf >= FAVORITA[0] && qf <= FAVORITA[1], ruoli, es: Object.fromEntries([...new Set(Object.values(ruoli))].map((id) => [id, { p: id[0] === "C" ? m.es[id].p : p(id), q: id === "P" ? QUOTA_PARI : m.es[id].q }])) });
  }
  return out.sort((a, b) => b.es[b.ruoli.F].p - a.es[a.ruoli.F].p);
}

// Le bollette, ognuna con un pronostico per partita: [[codice, ...], ...]. Le partite sono al massimo nove. o = {versione, schedine, alta, gol, mano}.
// calcolate: come sono prima delle caselle cambiate a mano.
export const calcolate = (partite, o) => ruoliBollette(o, partite.length).map((l) => l.map((r, k) => partite[k].ruoli[r]));
export const bollette = (partite, o) => calcolate(partite, o).map((ids, b) => ids.map((id, k) => aMano(partite[k], o, b) ?? id));

// I conti, esatti: per ogni risultato di ogni partita si guarda quali bollette restano vive. quota(x, codice), euro = puntata di ogni bolletta.
// I corner non dipendono dai gol. {spesa, lista: [{ids, quota, vincita, p, tipo, mano}], almenoUna, riprende, cinque, torna}: torna = quanto rientra in media per ogni euro giocato, mano = partite cambiate a mano.
export function contiGirevole(partite, o, quota, euro) {
  const col = bollette(partite, o), alta = col.map((ids) => ids.some((id, k) => id === partite[k].ruoli[o.alta]));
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
  const lista = col.map((ids, n) => { const q = ids.reduce((a, id, k) => a * quota(partite[k], id), 1); return { ids, quota: q, vincita: q * euro, p: 0, tipo: o.versione === "zero" ? "zero" : o.versione !== "originale" ? (alta[n] ? "alta" : "mista") : n % 4 ? "girevole" : "favorite", mano: partite.flatMap((x, k) => (aMano(x, o, n) ? [k] : [])) }; });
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

// Quante schedine giocare: il minor numero entro un punto dalla probabilita' piu' alta di riprendere la spesa. Il ritorno per euro resta quasi uguale con
// tutte: su 105 gruppi di favorite di dicembre 2026 la probabilita' tocca il massimo con 9 schedine per 6 partite, 11 per 7, 16 per 8 e per 9.
export function schedineConsigliate(partite, o, quota) {
  const tutte = schedineDi(o);
  if (!partite.length) return tutte[0];
  const p = tutte.map((schedine) => contiGirevole(partite, { ...o, schedine, mano: null }, quota, 1).riprende), migliore = Math.max(...p);
  return tutte.find((_, i) => p[i] >= migliore - 0.01);
}

// Testo da copiare di una bolletta.
const it = scriviQuota;
export const testoBolletta = (partite, x, n) => `Bolletta ${n + 1} (quota ${it(x.quota)})\n${partite.map(({ m }, k) => `${m.partita}: ${x.ids[k][0] === "M" ? `Multi esiti ${x.ids[k][1]} ` : ""}${nome(m, x.ids[k]).replaceAll(" / ", "/")}`).join("\n")}`;
