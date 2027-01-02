// Bolletta a sistema (doppie integrali): piu' pronostici per ogni partita, una colonna per ogni combinazione.
// Funzioni pure, usate da js/ui/sistema.js. Un pronostico e' un codice: "1", "X", "2", "1X", "X2", "12", "GG", "NG",
// "O2.5", "U1.5" oppure "M4|2-2 / 2-3 / 3-2 / 3-3" (gruppo del multi esiti 4).
// "T2-4" e' il multigol, "C+9.5" / "C-9.5" i corner sopra / sotto la linea.
// Le probabilita' vengono dalla griglia dei risultati (modelloCalcio), le quote sono Bet365 (sezione calcio_dati). La quota di un
// gruppo multi esiti e' stimata dalle quote dei suoi risultati esatti, 1 / somma(1 / quota), quella del multigol da Over/Under e risultati
// esatti: quelle di Sisal si scrivono a mano.
import { arrotondaQuota } from "./slip.js";
import { modelloCalcio, somma, gruppiMulti, risultatiEsatti, MULTI_ESITI, num, righe, chiave, indice1x2 } from "./mercati.js";

export const SEMPLICI = ["1", "X", "2", "1X", "X2", "12", "GG", "NG", "O1.5", "U1.5", "O2.5", "U2.5", "O3.5", "U3.5"];
const SEGNI = new Set(SEMPLICI.slice(0, 6));
export const MODI = ["insieme", "copertura", "alta", "zero"];
export const COPERTURE = ["Equilibrata", "Copre di più", "Quota più alta"];
const MULTIGOL = ["1-2", "1-3", "1-4", "1-5", "2-3", "2-4", "2-5", "3-4", "3-5", "3-6", "4-6"];
// Margine messo sulle quote stimate del multigol, che Bet365 non fornisce
const MARGINE_MULTIGOL = 1.08;
export const MIN_SISTEMA = 2; // euro, minimo di Sisal per un sistema (guida scommesse, dicembre 2026)
export const MAX_COLONNA = 10000; // euro, vincita massima di Sisal per ogni biglietto di un sistema
// Con copertura: il primo pronostico e' quello affidabile (probabilita' e quota minime), il secondo il multi esiti a quota alta
// L'Over 3.5 non fa da pronostico affidabile: su 36 partite di dicembre 2026 era dato al 58% ed e' uscito nel 44%
const AFFIDABILE = { p: 0.5, q: 1.5 }, ALTA = { q: 3.5, min: 2.5 };
const UNDER_15 = "M5|0-0 / 1-0 / 0-1"; // un Under 1.5 scritto come multi esiti
// Oltre questo valore (probabilita' x quota) la stima dell'app e' quasi sempre sbagliata, non la quota: su 407 partite di dicembre 2026
// i pronostici sopra 1,40 erano dati al 32% e sono usciti il 17% delle volte. Non si propongono; a mano si possono scegliere.
const VALORE_MAX = 1.25;
// Parte dei casi che deve restare scoperta in ogni proposta: giocare tutti i risultati (Goal e No Goal, Under 2.5 e Over 2.5) e' una perdita sicura.
const SCOPERTO_MIN = 0.1;
const credibile = (e) => e.p * e.q <= VALORE_MAX;
// Una fissa sbagliata fa perdere tutto il sistema: si propone solo da questa probabilita' in su
const FISSA = { p: 0.65, q: 1.25 };

const corner = (id) => id[0] === "C";
// Il pronostico id esce con il risultato i-j (e c corner)?
export function vince(id, i, j, c = null) {
  if (corner(id)) return c !== null && (id[1] === "+" ? c > Number(id.slice(2)) : c < Number(id.slice(2)));
  if (id[0] === "T") { const [a, z] = id.slice(1).split("-"); return i + j >= Number(a) && i + j <= Number(z); }
  if (id[0] === "M") {
    const g = id.slice(3).split(" / ");
    return g.includes(`${i}-${j}`) || (g.includes("Altro") && Math.max(i, j) >= 5);
  }
  if (id[0] === "O") return i + j > Number(id.slice(1));
  if (id[0] === "U") return i + j < Number(id.slice(1));
  return { 1: i > j, X: i === j, 2: i < j, "1X": i >= j, X2: i <= j, 12: i !== j, GG: i > 0 && j > 0, NG: !(i && j) }[id] ?? false;
}

// Quote dei risultati esatti dalla cella Q.altre ("E1-0=7;T+0.5=1.33;..."): {"1-0": 7}.
export function quoteEsatti(cella) {
  const m = {};
  for (const p of String(cella ?? "").split(";")) { const x = /^E(\d+-\d+)=([\d.]+)$/.exec(p.trim()); if (x && Number(x[2]) > 1) m[x[1]] = Number(x[2]); }
  return m;
}
// Quota stimata di un gruppo; null con "Altro" o se manca la quota di un risultato.
export function quotaGruppo(gruppo, esatti) {
  let t = 0;
  for (const s of gruppo.split(" / ")) { if (!(esatti[s] > 1)) return null; t += 1 / esatti[s]; }
  return arrotondaQuota(1 / t);
}

// Quante reti dice il bookmaker: {gol totali: probabilita'}. Fino a 3 gol dalle linee Over/Under, il resto diviso come i risultati esatti,
// che da soli darebbero troppi gol. null se manca una quota.
function retiBook(q, esatti) {
  const o = ["1.5", "2.5", "3.5"].map((l) => (q(`O${l}`) > 1 && q(`U${l}`) > 1 ? 1 / q(`O${l}`) / (1 / q(`O${l}`) + 1 / q(`U${l}`)) : null));
  const e = [];
  for (const [s, x] of Object.entries(esatti)) { const [a, b] = s.split("-").map(Number); e[a + b] = (e[a + b] || 0) + 1 / x; }
  const alti = e.reduce((a, x, k) => a + (k >= 4 ? x : 0), 0);
  if (o.includes(null) || !e[0] || !e[1] || !alti) return null;
  const d = e.map((x, k) => (k >= 4 ? (o[2] * x) / alti : 0));
  d[0] = ((1 - o[0]) * e[0]) / (e[0] + e[1]); d[1] = 1 - o[0] - d[0]; d[2] = o[0] - o[1]; d[3] = o[1] - o[2];
  return d;
}

// I corner dalle quote Bet365 tolto il margine: es = {"C+9.5": {p, q}, ...} e c = [[corner, probabilita'], ...], un valore per ogni tratto fra
// due linee. Su 272 partite di dicembre 2026 le probabilita' da 50% in su, date al 63-64%, sono uscite il 62-65% delle volte. I corner non
// dipendono dai gol (correlazione -0,03 su 318 partite), percio' si combinano come eventi indipendenti.
export function cornerPartita(cella) {
  const q = {};
  for (const x of String(cella ?? "").split(";")) { const m = /^(C[+-]\d+\.5)=([\d.]+)$/.exec(x.trim()); if (m && Number(m[2]) > 1) q[m[1]] = Number(m[2]); }
  const linee = Object.keys(q).filter((k) => k[1] === "+" && q[`C-${k.slice(2)}`]).map((k) => Number(k.slice(2))).sort((a, b) => a - b);
  const es = {}, c = [];
  let prima = 1;
  for (const l of linee) {
    const a = 1 / q[`C+${l}`], b = 1 / q[`C-${l}`], p = Math.min(prima, a / (a + b)); // una linea piu' alta non e' mai piu' probabile
    c.push([l - 0.5, prima - p]);
    prima = p;
    if (p >= 0.1 && p <= 0.9) { es[`C+${l}`] = { p, q: q[`C+${l}`] }; es[`C-${l}`] = { p: 1 - p, q: q[`C-${l}`] }; }
  }
  if (!linee.length) return { es, c: null };
  c.push([linee.at(-1) + 0.5, prima]);
  return { es, c };
}
// Tutto quello che puo' succedere in una partita: visita(i, j, probabilita', corner). I corner si contano solo se servono.
function ogniCaso(m, ids, visita) {
  const cc = m.c && ids.some(corner) ? m.c : [[null, 1]];
  m.g.forEach((r, i) => r.forEach((p, j) => { for (const [c, pc] of cc) visita(i, j, p * pc, c); }));
}

// Le partite del calcio con griglia, probabilita' e quote di ogni pronostico: es = {codice: {p, q}} (q null se manca).
export function partiteSistema(sections) {
  const m1x2 = indice1x2(sections), out = [];
  for (const d of righe(sections.find((s) => s.id === "calcio_dati"))) {
    const mod = modelloCalcio(d, m1x2.get(chiave(d.Date, d.Home, d.Away))), { g } = mod;
    if (!g) continue;
    const quando = String(d.Date ?? "").replace("T", " "), partita = `${d.Home} - ${d.Away}`, es = {};
    const [p1, px, p2] = mod.p;
    const p = { 1: p1, X: px, 2: p2, "1X": p1 + px, X2: px + p2, 12: p1 + p2 };
    for (const [sel, v] of [["GG", mod.gg], ...Object.entries(mod.o).map(([l, x]) => [`O${l}`, x])]) {
      p[sel] = v ?? somma(g, (i, j) => vince(sel, i, j));
      p[sel === "GG" ? "NG" : sel.replace("O", "U")] = 1 - p[sel];
    }
    for (const id of SEMPLICI) { const q = num(d[`Q.${id}`]); es[id] = { p: p[id], q: q > 1 ? q : null }; }
    const esatti = quoteEsatti(d["Q.altre"]);
    MULTI_ESITI.forEach((_, k) => { for (const [s, x] of gruppiMulti(g, k + 1)) es[`M${k + 1}|${s}`] = { p: x, q: quotaGruppo(s, esatti) }; });
    const reti = retiBook((x) => num(d[`Q.${x}`]), esatti);
    for (const f of MULTIGOL) {
      const id = `T${f}`, b = reti && reti.reduce((a, x, k) => a + (vince(id, k, 0) ? x : 0), 0);
      es[id] = { p: somma(g, (i, j) => vince(id, i, j)), q: b ? Math.max(1.01, arrotondaQuota(1 / (b * MARGINE_MULTIGOL))) : null };
    }
    const ang = cornerPartita(d["Q.altre"]);
    Object.assign(es, ang.es);
    out.push({ ref: `calcio|${quando.slice(0, 10)}|${partita}`.toLowerCase(), partita, casa: d.Home, osp: d.Away, quando, giorno: quando.slice(0, 10), lega: d.League || "", g, unica: mod.unica, c: ang.c, es, esatto: risultatiEsatti(g, [p1, px, p2], 1)[0] });
  }
  return out;
}

export const nomeEsito = (m, id) => (corner(id) ? `${id[1] === "+" ? "Over" : "Under"} ${id.slice(2)} corner` : id[0] === "T" ? `Multigol ${id.slice(1)}` : id[0] === "M" ? id.slice(3) : { 1: m.casa, 2: m.osp, GG: "Goal", NG: "No Goal" }[id] ?? id.replace(/^O/, "Over ").replace(/^U/, "Under "));
export const mercatoEsito = (id) => (id[0] === "M" ? `Multi esiti ${id[1]}` : corner(id) ? "Corner" : id[0] === "T" ? "Multigol" : /^(GG|NG|O|U)/.test(id) ? "Gol" : "Esito");

// Il risultato esatto previsto dall'app (lo stesso della sezione «Risultato esatto») e chi lo prende. Ogni proposta parte da li': il multi esiti e'
// il gruppo piu' probabile fra quelli che lo contengono, con la quota nei limiti dati (il successivo solo se il primo non si abbina a niente); anche gli altri pronostici, corner a parte, devono prenderlo.
export const conEsatto = (m, id) => corner(id) || vince(id, ...m.esatto[0].split("-").map(Number));
const gruppiPrevisti = (m, min, max = Infinity) => Object.keys(m.es).filter((id) => id[0] === "M" && conEsatto(m, id) && m.es[id].q >= min && m.es[id].q <= max && credibile(m.es[id]))
  .sort((a, b) => m.es[b].p - m.es[a].p);

// "Escono insieme": il segno o la doppia chance piu' probabile (almeno 60%, quota da 1,25), poi fra Goal, No Goal e Over 2.5 e i gruppi
// multi esiti la coppia che ha piu' probabilita' di uscire tutta insieme a lui. Tutti e tre prendono il risultato esatto previsto, e quello sui gol ha almeno il 50%:
// un No Goal al 33% usciva solo perche' stava bene con il gruppo. {ids, voto} o null.
export function proponiInsieme(m) {
  const base = ["1", "2", "1X", "X2"].filter((id) => m.es[id].q >= 1.25 && m.es[id].p >= 0.6 && conEsatto(m, id)).sort((a, b) => m.es[b].p - m.es[a].p)[0];
  if (!base) return null;
  let best = null;
  const gruppi = Object.keys(m.es).filter((id) => id[0] === "M" && conEsatto(m, id) && m.es[id].q >= 2.5 && m.es[id].p >= 0.15);
  for (const gol of ["GG", "NG", "O2.5"]) {
    if (!(m.es[gol].q >= 1.4 && m.es[gol].p >= AFFIDABILE.p && conEsatto(m, gol))) continue;
    for (const gr of gruppi) {
      if (somma(m.g, (i, j) => !vince(gr, i, j) && !vince(base, i, j) && !vince(gol, i, j)) < SCOPERTO_MIN) continue;
      const voto = somma(m.g, (i, j) => vince(gr, i, j) && vince(base, i, j) && vince(gol, i, j));
      if (voto > 0 && (!best || voto > best.voto)) best = { ids: [base, gol, gr], voto };
    }
  }
  return best;
}
// "Con copertura": un pronostico sui gol, multigol compresi (affidabile) e un gruppo multi esiti (quota alta), mai due linee della stessa scala come Over 2.5
// e Over 3.5, che sono la stessa scommessa fatta due volte. Il gruppo e' il primo di gruppiPrevisti() che si abbina; il pronostico sui gol e' il piu' probabile. Il voto, probabilita' che escano insieme x somma
// delle due quote, cioe' quanto rende in media il colpo doppio, mette in ordine le partite. Non si chiede che le quote battano quelle eque. La copertura la sceglie suggerisci().
// Se nessun gruppo con il risultato previsto arriva alla quota alta si scende un po', perche' "Da zero" abbia comunque una proposta.
export function proponiCoppia(m) {
  const affidabili = Object.keys(m.es).filter((id) => id[0] !== "M" && !corner(id) && !SEGNI.has(id) && id !== "O3.5" && m.es[id].p >= AFFIDABILE.p && m.es[id].q >= AFFIDABILE.q && credibile(m.es[id]) && conEsatto(m, id));
  for (const b of [...gruppiPrevisti(m, ALTA.q), ...gruppiPrevisti(m, ALTA.min, ALTA.q)]) {
    const [best] = affidabili.filter((a) => !(a[0] === "U" && b === UNDER_15))
      .map((a) => ({ ids: [a, b], voto: somma(m.g, (i, j) => vince(a, i, j) && vince(b, i, j)) * (m.es[a].q + m.es[b].q) })).sort((x, y) => m.es[y.ids[0]].p - m.es[x.ids[0]].p || y.voto - x.voto);
    if (best) return best;
  }
  return null;
}
// "Probabile + quota alta": un pronostico probabile come una fissa (gol, segno o over corner) e il multi esiti previsto a quota da 3,5 a 6,5, che possa uscire
// insieme a lui. Il piu' probabile senza corner e il piu' probabile fra i corner si confrontano su quanto spesso ne esce almeno uno, che e' cio' che tiene
// vivo il sistema. Il voto, probabilita' che ne esca almeno uno x le due quote x probabilita' della quota alta, mette in cima le partite che pagano di piu'. I corner non dipendono dai gol: se salta il punteggio, spesso il corner resta.
const COLPO = { q: 3.5, max: 6.5, insieme: 0.1 };
const probabiliDi = (m, conCorner) => Object.keys(m.es).filter((id) => id[0] !== "M" && !id.startsWith("C-") && corner(id) === conCorner && conEsatto(m, id) && m.es[id].p >= FISSA.p && m.es[id].q >= FISSA.q && credibile(m.es[id]));
// Le coppie ammesse fra i pronostici dati, da quella col probabile piu' probabile: uno = probabilita' che ne esca almeno uno.
function coppieAlte(m, probabili, alti) {
  return probabili.flatMap((a) => alti.map((b) => {
    const x = m.es[a], y = m.es[b], tutti = corner(a) ? x.p * y.p : somma(m.g, (i, j) => vince(a, i, j) && vince(b, i, j)), uno = x.p + y.p - tutti;
    return { ids: [a, b], tutti, uno, voto: uno * x.q * y.p * y.q };
  })).filter((c) => c.tutti >= COLPO.insieme && 1 - c.uno >= SCOPERTO_MIN).sort((x, y) => m.es[y.ids[0]].p - m.es[x.ids[0]].p || y.voto - x.voto);
}
export function proponiAlta(m) {
  for (const b of gruppiPrevisti(m, COLPO.q, COLPO.max)) {
    const [gol] = coppieAlte(m, probabiliDi(m, false), [b]), [angoli] = coppieAlte(m, probabiliDi(m, true), [b]);
    const x = !gol || angoli?.uno > gol.uno ? angoli : gol;
    if (x) return { ids: x.ids, voto: x.voto };
  }
  return null;
}
// Altri pronostici probabili da mettere accanto alla stessa quota alta: due fra gol e segni e un corner.
export function alternativeAlta(m, ids) {
  const alti = ids.filter((id) => id[0] === "M").slice(0, 1);
  return [[false, 2], [true, 1]].flatMap(([c, n]) => coppieAlte(m, probabiliDi(m, c).filter((id) => !ids.includes(id)), alti).slice(0, n).map((x) => x.ids[0]));
}
// "Da zero", su richiesta: n pronostici per una partita gia' scelta, null se non ce ne sono di adatti. Con la copertura n la comprende e gli altri
// sono quelli di proponiCoppia(); senza, il terzo e' un pronostico semplice che puo' uscire insieme alla coppia e non ripete la stessa scommessa.
// Se manca un terzo adatto o nessuna copertura conviene, i pronostici sono meno di n.
export function suggerisciPartita(m, n, cop) {
  const coppia = proponiCoppia(m)?.ids;
  if (!coppia) return null;
  if (cop) return { ids: coppia.slice(0, n - 1), cop };
  const terzo = n > 2 ? proponiTerzo(m, coppia) : null;
  return { ids: terzo ? [...coppia, terzo] : coppia, cop: null };
}
const suiGol = (id) => /^[OUT]/.test(id); // over, under e multigol: la stessa scala, il totale dei gol
function proponiTerzo(m, [a, b]) {
  let best = null;
  for (const id of SEMPLICI) {
    const e = m.es[id];
    if (id === a || !conEsatto(m, id) || !(e.p >= AFFIDABILE.p && e.q >= FISSA.q) || !credibile(e) || (suiGol(a) && suiGol(id))) continue;
    // uno compreso nell'altro (Goal e Over 1.5) e' la stessa scommessa fatta due volte
    if (!somma(m.g, (i, j) => vince(a, i, j) && !vince(id, i, j)) || !somma(m.g, (i, j) => vince(id, i, j) && !vince(a, i, j))) continue;
    if (somma(m.g, (i, j) => !vince(a, i, j) && !vince(b, i, j) && !vince(id, i, j)) < SCOPERTO_MIN) continue;
    const voto = somma(m.g, (i, j) => vince(a, i, j) && vince(b, i, j) && vince(id, i, j)) * (m.es[a].q + m.es[b].q + e.q);
    if (voto > 0 && (!best || voto > best.voto)) best = { id, voto };
  }
  return best?.id ?? null;
}
// La fissa di una partita: il pronostico piu' probabile fra segni, doppie chance, gol e corner, almeno al 65%, con quota da 1,25 e d'accordo con il risultato esatto previsto. null se non c'e'.
export const migliorFissa = (m) => Object.keys(m.es).filter((id) => id[0] !== "M" && m.es[id].p >= FISSA.p && m.es[id].q >= FISSA.q && credibile(m.es[id]) && conEsatto(m, id)).sort((a, b) => m.es[b].p - m.es[a].p || m.es[b].q - m.es[a].q)[0] ?? null;

const PROPONI = { insieme: proponiInsieme, copertura: proponiCoppia, alta: proponiAlta };
// Le partite adatte a un modo, dalla migliore: [{m, ids, voto}].
export const adatte = (partite, modo) => partite.map((m) => ({ m, ...PROPONI[modo]?.(m) }))
  .filter((x) => x.ids).sort((a, b) => b.voto - a.voto);

// I pronostici di partenza: n partite; forma "2" = due esiti, "3" = tre, "misto" = tre sulle prime tre partite.
// Con la copertura uno degli esiti e' lei: {ref: {ids, cop}}, cop = tipo di copertura o null.
export function iniziali(lista, modo, n, forma, tipo) {
  return Object.fromEntries(lista.slice(0, n).map(({ m, ids }, k) => {
    const tre = forma === "3" || (forma === "misto" && k < 3), cop = modo === "copertura" ? tipo : null;
    return [m.ref, { ids: ids.slice(0, (tre ? 3 : 2) - (cop ? 1 : 0)), cop }];
  }));
}

// La proposta completa: n partite, di cui f fisse. Le partite con piu' esiti sono le prime della lista, le fisse le piu' sicure fra le altre.
export function proposta(lista, partite, modo, n, f, forma, tipo) {
  const s = iniziali(lista, modo, n - f, forma, tipo);
  const fisse = partite.filter((m) => !s[m.ref]).map((m) => ({ m, id: migliorFissa(m) })).filter((x) => x.id)
    .sort((a, b) => b.m.es[b.id].p - a.m.es[a.id].p).slice(0, f);
  return { ...s, ...Object.fromEntries(fisse.map(({ m, id }) => [m.ref, { ids: [id], cop: null, fissa: true }])) };
}

// Le coperture per i pronostici scelti: fra i risultati in cui perdono tutti, s e' la parte in cui esce la copertura (almeno il 30%).
// Una copertura vale solo se, uscendo da sola, ridà almeno i soldi messi sulla partita: con k esiti la sua quota e' almeno k. Senza questo
// limite si finisce per giocare tutti i risultati in perdita. Se i pronostici sono sui gol, anche la copertura lo e'.
//   Equilibrata: parte salvata x quota piu' alta; Copre di piu': chi salva di piu'; Quota piu' alta: la quota piu' alta.
export function suggerisci(m, ids) {
  if (!ids.length) return [];
  const persi = [];
  let pp = 0;
  ogniCaso(m, ids, (i, j, p, c) => { if (!ids.some((id) => vince(id, i, j, c))) { persi.push([i, j, p, c]); pp += p; } });
  if (pp < SCOPERTO_MIN) return [];
  // il risultato scoperto piu' probabile (spesso l'1-1) ha la precedenza: si guarda prima chi lo copre
  const [ti, tj] = persi.reduce((a, b) => (b[2] > a[2] ? b : a));
  // i segni coprono solo se c'e' gia' un segno, i corner solo se si giocano soltanto corner
  const segni = ids.some((id) => SEGNI.has(id)), angoli = ids.every(corner);
  const tutte = Object.entries(m.es).filter(([id, e]) => e.q >= ids.length + 1 && credibile(e) && !ids.includes(id) && (segni || !SEGNI.has(id)) && (angoli || !corner(id)))
    .map(([id, e]) => ({ id, q: e.q, s: persi.reduce((a, [i, j, p, c]) => a + (vince(id, i, j, c) ? p : 0), 0) / pp })).filter((x) => x.s >= 0.3 && pp * (1 - x.s) >= SCOPERTO_MIN);
  const col = tutte.filter((x) => corner(x.id) || vince(x.id, ti, tj)), c = col.length ? col : tutte;
  const top = (f) => [...c].sort(f)[0], visti = new Set();
  // a parita' di casi salvati (al 2%) vale la quota
  return [top((a, b) => b.s * b.q - a.s * a.q), top((a, b) => Math.round(b.s * 50) - Math.round(a.s * 50) || b.q - a.q), top((a, b) => b.q - a.q || b.s - a.s)]
    .map((x, k) => x && { ...x, tipo: COPERTURE[k] }).filter((x) => x && !visti.has(x.id) && visti.add(x.id));
}
// La copertura attiva di una scelta {ids, cop}: quella del tipo chiesto o, se coincide con un'altra, la prima. null se non serve.
export function copertura(m, scelta) {
  if (!scelta?.cop) return null;
  const s = suggerisci(m, scelta.ids);
  return (s.find((x) => x.tipo === scelta.cop) || s[0])?.id ?? null;
}
export const tuttiGliIds = (m, scelta) => { const c = copertura(m, scelta); return c ? [...scelta.ids, c] : scelta.ids; };

// Cosa coprono i pronostici di una partita: probabilita' che ne esca almeno uno e che escano tutti, con i risultati piu' probabili
// scoperti e pieni (solo gol e punteggi: i corner non dipendono dal risultato), quante volte si incassa almeno quanto giocato sulla partita (ripaga, null se manca una quota) e quanti pronostici escono per ogni risultato da 0-0 a 4-4.
export function analisi(m, ids, quote = []) {
  let nessuno = 0, tutti = 0, ripaga = 0;
  const buchi = [], pieni = [];
  const sulRisultato = ids.filter((id) => !corner(id));
  ogniCaso(m, ids, (i, j, p, c) => {
    const h = ids.filter((id) => vince(id, i, j, c)).length;
    if (h && ids.reduce((a, id, k) => a + (vince(id, i, j, c) ? quote[k] : 0), 0) >= ids.length) ripaga += p;
    if (!h) nessuno += p;
    if (h && h === ids.length) tutti += p;
  });
  if (sulRisultato.length) m.g.forEach((r, i) => r.forEach((p, j) => {
    const h = sulRisultato.filter((id) => vince(id, i, j)).length;
    if (!h) buchi.push([p, `${i}-${j}`]);
    if (h === sulRisultato.length) pieni.push([p, `${i}-${j}`]);
  }));
  const primi = (l) => l.sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => x[1]);
  return { almenoUno: 1 - nessuno, tutti, ripaga: ids.length && ids.every((_, k) => quote[k] > 1) ? ripaga : null, buchi: primi(buchi), altriBuchi: buchi.length > 4, pieni: primi(pieni),
    presi: [0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3, 4].map((j) => sulRisultato.filter((id) => vince(id, i, j)).length)) };
}

// I conti del sistema. gambe = [{m, ids, quote: [..]}] (quota null = manca), cent = euro a colonna. Se manca una quota gli incassi e le
// probabilita' che ne dipendono sono null. Partite indipendenti tra loro; dentro una partita conta il risultato.
// una = [min, max], la vincita quando esce una colonna sola: in ogni partita contano solo i pronostici che possono uscire senza gli altri (un gruppo
// tutto dentro "1" non esce mai da solo). null se una partita non ne ha.
const MAX_VALORI = 3000;
export function conti(gambe, cent) {
  const colonne = gambe.length ? gambe.reduce((a, x) => a * x.ids.length, 1) : 0, spesa = colonne * cent;
  const mancano = gambe.reduce((a, x) => a + x.quote.filter((q) => !(q > 1)).length, 0);
  let vincere = colonne ? 1 : 0, max = 1, pMax = 1, colonnaMax = 1, una = [1, 1], dist = new Map([[1, 1]]);
  for (const { m, ids, quote } of gambe) {
    vincere *= analisi(m, ids).almenoUno;
    if (mancano) continue;
    const d = new Map(), sole = new Set();
    ogniCaso(m, ids, (i, j, p, c) => {
      const presi = quote.filter((_, k) => vince(ids[k], i, j, c)), v = presi.reduce((a, q) => a + q, 0);
      if (presi.length === 1 && p > 0) sole.add(presi[0]);
      d.set(v, (d.get(v) || 0) + p);
    });
    una = una && sole.size ? [una[0] * Math.min(...sole), una[1] * Math.max(...sole)] : null;
    const alto = Math.max(...d.keys());
    max *= alto; pMax *= d.get(alto); colonnaMax *= Math.max(...quote);
    // con tante partite i valori possibili diventano milioni: oltre MAX_VALORI si arrotonda a tre cifre
    const cifre = dist.size * d.size > MAX_VALORI ? 3 : 9, nuova = new Map();
    for (const [a, pa] of dist) for (const [b, pb] of d) { const v = Number((a * b).toPrecision(cifre)); nuova.set(v, (nuova.get(v) || 0) + pa * pb); }
    dist = nuova;
  }
  const almeno = (x) => { let s = 0; for (const [v, p] of dist) if (v >= x * (1 - 1e-9)) s += p; return Math.min(1, s); };
  const noto = colonne > 0 && !mancano;
  return { partite: gambe.length, colonne, spesa, mancano, vincere, max: noto ? max * cent : null, pMax: noto ? pMax : null,
    riprendere: noto ? almeno(colonne) : null, dieci: noto ? almeno(10 * colonne) : null, colonnaMax: noto ? colonnaMax * cent : null, una: noto && una ? una.map((x) => x * cent) : null };
}

// Le giocate alternative a un pronostico: il multigol e il corner piu' probabili, almeno al 50% e con quota da 1,50; il multigol prende il risultato esatto previsto.
export function alternative(m, ids) {
  const primo = (t) => Object.keys(m.es).filter((id) => id[0] === t && !ids.includes(id) && m.es[id].p >= 0.5 && m.es[id].q >= AFFIDABILE.q && credibile(m.es[id]) && conEsatto(m, id))
    .sort((a, b) => m.es[b].p - m.es[a].p || m.es[b].q - m.es[a].q)[0];
  return [primo("T"), primo("C")].filter(Boolean);
}

// Testo da copiare per giocare il sistema: una riga per partita.
export const testoGiocata = (gambe) => gambe.map(({ m, ids }) => `${m.partita}: ${ids.map((id) => (id[0] === "M" ? `${mercatoEsito(id)} ${nomeEsito(m, id).replaceAll(" / ", "/")}` : nomeEsito(m, id))).join(" | ")}${ids.length === 1 ? " (fissa)" : ""}`).join("\n");
