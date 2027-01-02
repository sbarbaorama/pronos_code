// Masaniello con i pronostici dell'app: «Normale» (un obiettivo solo), «Con Salvagente» (un piano solo, con un secondo traguardo che riprende la cassa) e
// «A cassetti» (la cassa divisa in piani corti e separati); piu' i cicli progressivi (js/cicli.js). I piani stanno in masaniello.json nel repository dei dati, con
// una cassa loro; quelli con soldi veri sono anche in BankBet, che tiene la cassa e i risultati (js/registro.js).
import { iniziata } from "./model.js";
import { esitoGamba, esitoBolletta } from "./storico.js";
import { gambaDa } from "./builder.js";
import { gambaPulita, riepilogo, arrotondaQuota } from "./slip.js";
import { quoteCiclo, inizio, avanza, puntataCiclo, finaliCiclo, sePerdiSempre, controllaCiclo, infoCiclo, passiScalata } from "./cicli.js";

export const FILE_MASANIELLO = "masaniello.json";
export const MAX_PIANI = 6;
export const VALORE_MAX = 125; // probabilita' x quota: oltre, la stima e' quasi sempre troppo ottimista
const FUORI = ["primo tempo", "risultato esatto", "cartellini"]; // mercati che non si propongono
const cent = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

// Tipi di pronostico di un cassetto; il piano unico usa "libero".
export const TIPI = {
  ou: ["Over / Under", (r) => /^over\/under$/i.test(r.mercato)],
  gol: ["Goal / No Goal", (r) => /^goal\/no goal$/i.test(r.mercato)],
  segni: ["Segni e doppie", (r) => /^(1x2|doppia chance)$/i.test(r.mercato)],
  corner: ["Corner", (r) => /^corner$/i.test(r.mercato)],
  altri: ["Basket e pallavolo", (r) => /^(basket|pallavolo)$/i.test(r.sport)],
  // senza i corner: nelle giocate miste occuperebbero tutto, e 462 pronostici del 12-28/12/2026 hanno reso 0,945 per euro
  libero: ["Libero", (r) => !/^corner$/i.test(r.mercato)],
};
export const nomeTipo = (t) => (TIPI[t] || TIPI.libero)[0];

export const PARTITE = { 0: "1, 2 o 3 partite", 1: "Una partita", 2: "Due partite", 3: "Tre partite", 23: "2 o 3 partite" };
const NUMERI = { 0: [1, 2, 3], 1: [1], 2: [2], 3: [3], 23: [2, 3] };
export const BASE = { partite: 0, tipo: "salvagente", cassa: 100, qMin: 1.5, qMax: 1.9, quota: 1.6, prova: true, n: 12, k: 7, s: 6, prot: 100, cn: 5, ck: 3, tipi: ["ou", "gol", "segni", "libero"],
  avvisi: { perdita: 40, puntata: 35 } };

export const BASE_CICLO = { ...quoteCiclo("ladder"), partite: 23, ciclo: "ladder", base: 5, tetto: 40, target: 5, seq: "1-2-3", passi: 3, ritiro: 2, parte: 50, arrivo: 100 };
const CAMPO = { ritiro: "ritiro", obiettivo: "arrivo", parte: "parte" }; // il numero di ogni variante della Scalata
const NOMI = { classico: "Normale", salvagente: "Con Salvagente", cassetti: "A cassetti" };
export const nomeBase = (p) => (p.tipo === "ciclo" ? infoCiclo(p)[0] : NOMI[p.tipo]);

// --- il calcolo --------------------------------------------------------------------------------
// Puntate a passi di 5 centesimi (2,64 -> 2,65; 4,72 -> 4,70), mai piu' della cassa e mai zero.
export function cinque(v, cassa = Infinity) {
  const max = cassa === Infinity ? Infinity : Math.floor(cassa * 20 + 1e-6) / 20;
  return cent(Math.min(max, Math.max(0.05, Math.round(v * 20 + 1e-9) / 20)));
}

// Regole di un piano corto o lungo: n eventi, k prese per l'obiettivo, s prese per il Salvagente (s = k: non c'e'),
// salva = euro che il Salvagente ridà, q = quota media prevista.
export const regole = (p) => (p.tipo === "cassetti" ? { n: p.cn, k: p.ck, s: p.ck, salva: 0, q: p.quota }
  : p.tipo === "classico" ? { n: p.n, k: p.k, s: p.k, salva: 0, q: p.quota }
  : { n: p.n, k: p.k, s: p.prot > 0 ? p.s : p.k, salva: (p.cassa * p.prot) / 100, q: p.quota });

// Quanto vale ogni punto del piano (i eventi giocati, w prese), a quota equa: [a, b] con valore = a x obiettivo + b x salvagente.
const tabelle = new Map();
function tabella({ n, k, s, q }) {
  const c = `${n}|${k}|${s}|${q}`;
  if (tabelle.has(c)) return tabelle.get(c);
  const t = [];
  for (let i = n; i >= 0; i--) {
    t[i] = [];
    for (let w = i; w >= 0; w--) {
      if (w >= k) t[i][w] = [1, 0];
      else if (i === n) t[i][w] = [0, w >= s ? 1 : 0];
      else t[i][w] = [0, 1].map((x) => (t[i + 1][w + 1][x] + (q - 1) * t[i + 1][w][x]) / q);
    }
  }
  if (tabelle.size > 200) tabelle.clear();
  tabelle.set(c, t);
  return t;
}

// "" = si gioca ancora, "preso" = obiettivo, "salvo" = Salvagente, "perso".
export function fine({ n, k, s }, i, w) {
  if (w >= k) return "preso";
  if (w >= s && k - w > n - i) return "salvo";
  return s - w > n - i ? "perso" : "";
}

// Obiettivo e Salvagente raggiungibili adesso con la cassa che c'e'. Se la cassa non basta piu' per un obiettivo sopra il
// Salvagente i due coincidono; perso l'obiettivo (null) resta solo il Salvagente.
function traguardi(a, b, cassa, salva) {
  if (a < 1e-12) return { obiettivo: null, salva: b > 1e-12 ? cassa / b : 0 };
  const o = (cassa - b * salva) / a;
  if (o >= salva) return { obiettivo: o, salva };
  return { obiettivo: cassa / (a + b), salva: cassa / (a + b) };
}
export function valuta(r, cassa, i, w) {
  const f = fine(r, i, w);
  if (f) return { obiettivo: f === "preso" ? cassa : null, salva: f === "salvo" ? cassa : 0 };
  return traguardi(...tabella(r)[i][w], cassa, r.salva);
}

// Puntata con la quota vera. Obiettivo e puntata si ricavano insieme, cosi' il Salvagente resta quello scelto e si muove solo
// l'obiettivo. tutto = si punta l'intera cassa.
export function puntata(r, cassa, i, w, quota) {
  if (fine(r, i, w) || !(quota > 1) || !(cassa >= 0.05)) return null;
  const t = tabella(r), [aw, bw] = t[i + 1][w + 1], [al, bl] = t[i + 1][w];
  const { obiettivo, salva } = traguardi((quota - 1) * al + aw, (quota - 1) * bl + bw, quota * cassa, r.salva);
  const euro = cinque(cassa - ((obiettivo ?? 0) * al + salva * bl), cassa);
  return { euro, obiettivo, salva, senzaObiettivo: obiettivo === null, tutto: euro > cassa - 0.05 - 1e-9 };
}

const binomiale = (n, p) => { let d = [1]; for (let i = 0; i < n; i++) d = Array.from({ length: i + 2 }, (_, j) => (d[j] || 0) * (1 - p) + (d[j - 1] || 0) * p); return d; };
// Come puo' finire da qui, con probabilita' p a evento. Di partenza p = 1 / quota: prudente, le percentuali dei pronostici
// piu' probabili sono state piu' ottimiste del reale (71% previsto, 64% preso; 58 pronostici del 12-28/12/2026).
export function finali(r, i = 0, w = 0, p = 1 / r.q) {
  const f = fine(r, i, w), o = { preso: 0, salvo: 0, perso: 0 };
  if (f) o[f] = 1;
  else binomiale(r.n - i, p).forEach((x, j) => { o[w + j >= r.k ? "preso" : w + j >= r.s ? "salvo" : "perso"] += x; });
  return o;
}

// Distribuzione della cassa finale di piu' cassetti indipendenti: ognuno e' una lista di [euro, probabilita'].
export function somme(cassetti) {
  let d = new Map([[0, 1]]);
  for (const l of cassetti) {
    const n = new Map();
    for (const [x, p] of d) for (const [y, q] of l) if (q > 0) { const k = cent(x + y); n.set(k, (n.get(k) || 0) + p * q); }
    d = n;
  }
  return [...d];
}
// In utile, sotto quanto versato, tutto (o quasi) perso.
export function riassunto(dist, versato) {
  const o = { utile: 0, sotto: 0, zero: 0, max: 0 };
  for (const [x, p] of dist) { o[x < versato * 0.02 ? "zero" : x >= versato ? "utile" : "sotto"] += p; o.max = Math.max(o.max, x); }
  return o;
}

export const quanti = (p) => (p.tipo === "cassetti" ? p.tipi.length : 1);
export const perCassetto = (p) => cent(p.cassa / quanti(p));

// Anteprima di un piano nuovo: obiettivo, probabilita', prima puntata e la piu' alta possibile alla quota prevista.
export function anteprima(p) {
  if (p.tipo === "ciclo") { const l = sePerdiSempre(p); return { ...finaliCiclo(p), prima: puntataCiclo(p, inizio(p)), perdite: l, rischio: cent(l.reduce((a, x) => a + x, 0)) }; }
  const r = regole(p), cassa = perCassetto(p), t = tabella(r), { obiettivo } = valuta(r, cassa, 0, 0);
  const v = (i, w) => t[i][w][0] * obiettivo + t[i][w][1] * r.salva;
  let massima = 0;
  for (let i = 0; i < r.n; i++) for (let w = 0; w <= i; w++) if (!fine(r, i, w)) massima = Math.max(massima, (v(i + 1, w + 1) - v(i + 1, w)) / r.q);
  const f = finali(r), base = { prima: puntata(r, cassa, 0, 0, r.q)?.euro ?? null, massima: cinque(massima, cassa), eventi: r.n * quanti(p) };
  if (p.tipo !== "cassetti") return { ...base, obiettivo, salva: r.salva, ...f };
  return { ...base, obiettivo: obiettivo * quanti(p), ...riassunto(somme(p.tipi.map(() => [[obiettivo, f.preso], [0, f.perso]])), cassa * quanti(p)) };
}

// Che cosa non va nelle impostazioni, in parole; "" = tutto a posto.
export function controlla(p) {
  const intero = (v, da, a) => Number.isInteger(v) && v >= da && v <= a;
  if (!(p.cassa >= 1 && p.cassa <= 100000)) return "Scrivi la cassa, da 1 euro in su.";
  if (!(p.qMin > 1) || !(p.qMax >= p.qMin)) return "Controlla le quote: la minima sopra 1 e la massima non più bassa.";
  if (!(p.quota >= 1.05 && p.quota <= 10)) return "La quota media prevista deve stare fra 1,05 e 10.";
  if (!PARTITE[p.partite]) return "Scegli di quante partite è fatta ogni giocata.";
  if (p.tipo === "ciclo") return controllaCiclo(p);
  if (p.tipo === "cassetti") {
    if (!intero(quanti(p), 2, 4)) return "I cassetti vanno da 2 a 4.";
    if (!intero(p.cn, 2, 10) || !intero(p.ck, 1, p.cn)) return "Ogni cassetto ha da 2 a 10 eventi, e le prese non possono essere di più.";
    return "";
  }
  if (!intero(p.n, 2, 30) || !intero(p.k, 1, p.n)) return "Gli eventi vanno da 2 a 30, e le prese non possono essere di più.";
  if (p.tipo === "classico") return "";
  if (!(p.prot >= 0 && p.prot <= 100)) return "La cassa protetta va da 0 a 100%.";
  if (p.prot > 0 && !intero(p.s, 1, p.k - 1)) return "Le prese del Salvagente devono essere meno di quelle dell'obiettivo.";
  return "";
}

// --- i piani -----------------------------------------------------------------------------------
const nuovoId = (ora) => `${ora.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function nuovoPiano(p, nome, ora = new Date(), id = nuovoId(ora)) {
  const comuni = { id, nome, tipo: p.tipo, creato: ora.toISOString(), cassa: cent(p.cassa), qMin: p.qMin, qMax: p.qMax, quota: p.quota, partite: p.partite, prova: !!p.prova, ...(!p.prova && p.conto ? { conto: p.conto } : {}), avvisi: { ...p.avvisi }, giocate: [], riaperti: [], chiuso: null };
  if (p.tipo === "classico") return { ...comuni, n: p.n, k: p.k };
  if (p.tipo === "ciclo") return { ...comuni, ciclo: p.ciclo, base: cent(p.base), tetto: p.tetto || 0, target: p.target, seq: p.seq, passi: p.ciclo === "ladder" ? passiScalata(p) : p.passi, ...(p.ciclo === "ladder" && p.variante ? { variante: p.variante, [CAMPO[p.variante]]: p[CAMPO[p.variante]] } : {}) };
  return p.tipo === "cassetti" ? { ...comuni, cn: p.cn, ck: p.ck, tipi: [...p.tipi] } : { ...comuni, n: p.n, k: p.k, s: p.s, prot: p.prot };
}
// Un nome scritto a mano: senza spazi di troppo, al massimo 40 caratteri; se un altro piano ce l'ha gia' prende un numero.
export const nomeScritto = (t, piani, tipo, base) => nomeLibero(tipo, piani, String(t ?? "").trim().replace(/\s+/g, " ").slice(0, 40) || base);
// Primo nome libero: "Con Salvagente", "Con Salvagente 2"...
export function nomeLibero(tipo, piani, base = NOMI[tipo]) {
  const usati = new Set(piani.map((p) => p.nome));
  for (let i = 1; ; i++) { const n = i === 1 ? base : `${base} ${i}`; if (!usati.has(n)) return n; }
}

// Esito di ogni partita della giocata: dai pronostici chiusi, altrimenti quello gia' annotato (a), che resta anche quando la
// VM non pubblica piu' quel giorno.
export const esitiGambe = (g, indice = new Map()) => g.gambe.map((x) => esitoGamba(x, indice) ?? x.a ?? null);
// Esito della giocata: segnato a mano (x), altrimenti quello delle sue partite: ne basta una persa.
export const esitoGiocata = (g, indice) => g.x || esitoBolletta(esitiGambe(g, indice));
// Una partita rimborsata dentro una giocata da 2 o 3 vale quota 1.
const quotaPagata = (g, esiti) => (g.x ? g.o : g.gambe.reduce((q, x, i) => (esiti[i] === "void" ? q / x.o : q), g.o));
const guadagno = (g) => g.u ?? (g.esito === "won" ? cent(g.euro * (g.pagata - 1)) : g.esito === "lost" ? -g.euro : 0);

// I conti di un piano dalle sue giocate. c = cassetto (0 nel piano unico), giro = quante volte e' stato riaperto.
// Una partita rimborsata non conta come evento.
export function conto(p, indice = new Map()) {
  const r = p.tipo === "ciclo" ? null : regole(p), quota = perCassetto(p), riaperti = p.riaperti || [];
  const giocate = (p.giocate || []).map((g) => { const esiti = esitiGambe(g, indice); return { ...g, esiti, esito: esitoGiocata(g, indice), pagata: quotaPagata(g, esiti) }; });
  const cassetti = Array.from({ length: quanti(p) }, (_, c) => {
    const giro = riaperti.filter((x) => x.c === c).length, mie = giocate.filter((g) => g.c === c && (g.giro || 0) === giro);
    let cassa = quota, i = 0, w = 0;
    const fatte = [];
    let ciclo = r ? null : inizio(p);
    for (const g of mie.filter((x) => x.esito)) {
      cassa = cent(cassa + guadagno(g));
      if (g.esito !== "void") { i++; if (g.esito === "won") w++; if (ciclo) ciclo = avanza(p, ciclo, g.euro, guadagno(g)); }
      fatte.push({ ...g, dopo: cassa });
    }
    const comuni = { c, giro, tipo: p.tipi?.[c] || "libero", cassa, i, w, errori: i - w, giocate: fatte, aperta: mie.find((g) => !g.esito) || null };
    if (ciclo) return { ...comuni, stato: ciclo.stato, ciclo };
    return { ...comuni, stato: fine(r, Math.min(i, r.n), w), ...valuta(r, cassa, Math.min(i, r.n), w) };
  });
  const versato = cent(quota * cassetti.length + riaperti.reduce((a, x) => a + (x.nuovi || 0), 0));
  const utile = cent(giocate.reduce((a, g) => a + guadagno(g), 0)), cassa = cent(versato + utile);
  // soldi fuori dai cassetti ancora in gioco: servono per riaprirne uno
  const libera = Math.max(0, cent(cassa - cassetti.filter((x) => !x.stato).reduce((a, x) => a + x.cassa, 0)));
  const finito = cassetti.every((x) => x.stato), giocato = cent(giocate.filter((g) => g.esito && g.esito !== "void").reduce((a, g) => a + g.euro, 0));
  return { r, quota, elenco: giocate, versato, cassa, utile, libera, giocato, finito, cassetti, aperte: cassetti.filter((x) => x.aperta), rischio: cent(cassetti.reduce((a, x) => a + (x.aperta?.euro || 0), 0)) };
}

// La puntata del cassetto x alla quota scritta. In un ciclo non dipende dalla quota, ma da com'e' andata finora.
export function prossima(p, k, x, quota) {
  if (!x.ciclo) return puntata(k.r, x.cassa, x.i, x.w, quota);
  const euro = puntataCiclo(p, x.ciclo);
  return euro > 0 && quota > 1 ? { euro, tutto: false } : null;
}

// Come puo' finire un piano a cassetti da qui; i soldi dei giri gia' chiusi restano.
export function finaliCassetti(k) {
  const fermi = cent(k.cassa - k.cassetti.reduce((a, x) => a + x.cassa, 0));
  return riassunto(somme([[[fermi, 1]], ...k.cassetti.map((x) => { const f = finali(k.r, x.i, x.w); return x.stato ? [[x.cassa, 1]] : [[x.obiettivo ?? 0, f.preso], [0, f.perso]]; })]), k.versato);
}

// Le cose da far notare: perdita oltre il limite scelto, puntata troppo alta rispetto alla cassa.
// Nella Scalata si rigioca sempre tutto l'incasso: l'avviso sulla puntata non serve.
export const avvisaPuntata = (p) => p.ciclo !== "ladder";
export function avvisi(p, k, euro = null) {
  const a = p.avvisi || {}, l = [], perc = (v) => `${String(v).replace(".", ",")}%`;
  if (a.perdita > 0 && k.utile <= -(k.versato * a.perdita) / 100) l.push(`Hai perso più del ${perc(a.perdita)} di quanto versato: valuta se fermarti.`);
  if (avvisaPuntata(p) && a.puntata > 0 && euro !== null && k.cassa > 0 && euro > (k.cassa * a.puntata) / 100 + 1e-9) l.push(`La puntata supera il ${perc(a.puntata)} della cassa.`);
  return l;
}

// --- i pronostici da giocare -------------------------------------------------------------------
// Una giocata proposta: {gambe: pronostici, quota, prob %, quando (la prima che inizia), chiave}. E' una partita sola, o 2-3 che
// insieme danno la quota cercata con le regole delle bollette del mattino (core/bolletta_mista.py): ogni quota fra 1,08 e
// 1,45 e la piu' alta non oltre 1,25 volte la piu' bassa.
const GAMBA = { min: 1.08, max: 1.45, rapporto: 1.25 };
const LIMITE = { 1: Infinity, 2: 60, 3: 40 }; // i piu' probabili da combinare
const chiaveEvento = (e, q) => `${String(q || "").slice(0, 10)}|${e}`;
const eventoDi = (r) => chiaveEvento(r.partita, r.quando);
const giornoDi = (r) => String(r.quando).slice(0, 10);
export const eventi = (x) => x.gambe.map(eventoDi);
// Le partite gia' usate nel piano: non si ripropongono.
export const usate = (p) => new Set((p.giocate || []).flatMap((g) => g.gambe.map((x) => chiaveEvento(x.e, x.q))));

function giocataDa(gambe) {
  const quota = arrotondaQuota(gambe.reduce((a, r) => a * r.quota, 1)), prob = Math.round(gambe.reduce((a, r) => (a * r.prob) / 100, 1) * 1000) / 10;
  return { gambe, quota, prob, quando: gambe.map((r) => String(r.quando)).sort()[0], chiave: gambe.map((r) => `${eventoDi(r)}|${r.mercato}|${r.selezione}`).sort().join(" + ") };
}
// Le combinazioni di n partite, dalla piu' probabile; ogni partita compare in una sola.
function combina(pool, n, p, quante) {
  const [min, max] = n === 1 ? [p.qMin, p.qMax] : [GAMBA.min, GAMBA.max], per = new Map();
  for (const r of pool) {
    if (!(r.quota >= min && r.quota <= max)) continue;
    const k = eventoDi(r), cur = per.get(k);
    if (!cur || r.prob > cur.prob) per.set(k, r);
  }
  const l = [...per.values()].sort((a, b) => b.prob - a.prob || String(a.quando).localeCompare(String(b.quando))).slice(0, LIMITE[n]), tutte = [];
  const cerca = (da, scelte, quota, basso, alto) => {
    if (scelte.length === n) { if (quota >= p.qMin - 0.0005 && quota <= p.qMax + 0.0005) tutte.push(giocataDa(scelte)); return; }
    for (let i = da; i < l.length; i++) {
      const q = l[i].quota, b = Math.min(basso, q), a = Math.max(alto, q);
      if (quota * q <= p.qMax + 0.0005 && a <= b * GAMBA.rapporto) cerca(i + 1, [...scelte, l[i]], quota * q, b, a);
    }
  };
  cerca(0, [], 1, Infinity, 0);
  const prese = new Set(), out = [];
  for (const x of tutte.sort((a, b) => b.prob - a.prob)) {
    if (out.length >= quante) break;
    if (eventi(x).some((k) => prese.has(k))) continue;
    eventi(x).forEach((k) => prese.add(k));
    out.push(x);
  }
  return out;
}
// Le giocate proposte per un piano, dalla piu' probabile, del primo giorno che ne ha. Fuori le partite iniziate, i pronostici
// in contrasto, quelli sotto il 50% o con probabilita' x quota sopra 1,25.
export function proponi(pool, p, tipo = "libero", escluse = usate(p), adesso = new Date(), quante = 12) {
  const vale = (TIPI[tipo] || TIPI.libero)[1];
  const buoni = pool.filter((r) => {
    const m = String(r.mercato || "").toLowerCase();
    return r.quando && r.prob >= 50 && r.quota > 1 && r.prob * r.quota <= VALORE_MAX && !FUORI.includes(m) && !m.startsWith("multi esiti") && !r.contrasti?.length
      && vale(r) && !escluse.has(eventoDi(r)) && !iniziata(r.quando, adesso);
  });
  for (const g of [...new Set(buoni.map(giornoDi))].sort()) {
    const oggi = buoni.filter((r) => giornoDi(r) === g), n = NUMERI[p.partite] || NUMERI[0];
    const l = n.flatMap((x) => combina(oggi, x, p, Math.ceil(quante / n.length))).sort((a, b) => b.prob - a.prob || a.gambe.length - b.gambe.length);
    if (l.length) return l;
  }
  return [];
}
// Le prime da mostrare: con giocate miste almeno una da 1, una da 2 e una da 3 partite, se ci sono.
export function inVista(l, quante = 3) {
  const prime = [1, 2, 3].map((n) => l.find((x) => x.gambe.length === n)).filter(Boolean);
  const scelte = new Set([...(prime.length > 1 ? prime : []), ...l].slice(0, Math.max(quante, prime.length)));
  return l.filter((x) => scelte.has(x));
}
// Partite diverse per ogni cassetto libero: prima scelgono quelli con un tipo, poi i liberi. Torna Map(cassetto -> elenco), la prima e' la scelta.
export function proposteCassetti(pool, p, k, scelte = {}, adesso = new Date()) {
  const prese = usate(p), out = new Map();
  const liberi = k.cassetti.filter((x) => !x.stato && !x.aperta).sort((a, b) => (a.tipo === "libero") - (b.tipo === "libero") || a.c - b.c);
  for (const x of liberi) {
    const l = proponi(pool, p, x.tipo, prese, adesso), mia = l.find((r) => r.chiave === scelte[x.c]) || l[0];
    if (mia) eventi(mia).forEach((e) => prese.add(e));
    out.set(x.c, mia ? [mia, ...l.filter((r) => r !== mia)] : []);
  }
  return out;
}

// x = una proposta, o le partite scelte a mano (daMultipla), che hanno gia' il formato della multipla.
export const nuovaGiocata = (x, { c = 0, giro = 0, euro, quota = x.quota }, ora = new Date(), id = nuovoId(ora)) =>
  ({ id, c, giro, o: arrotondaQuota(quota), euro: cent(euro), p: x.prob, creata: ora.toISOString(), gambe: (x.legs || x.gambe.map(gambaDa)).map((r) => { const { f, x: segnato, ...g } = gambaPulita(r); return g; }) });

// Le partite della multipla come una giocata sola: quota totale e probabilita' (null se non si conoscono).
export function daMultipla(legs) { const r = riepilogo(legs); return { legs, quota: r.quota, prob: r.prob }; }
// Perche' una giocata scelta a mano non puo' entrare nel cassetto x del piano; "" = puo'.
export function ostacolo(p, x, { legs, quota }) {
  if (x.stato) return p.tipo === "cassetti" ? "Cassetto finito: riaprilo dal piano." : "Finito: ricomincialo dal piano.";
  if (x.aperta) return "C'è già una giocata in corso.";
  if (quota === null) return "Manca la quota di una partita.";
  if (legs.some((l) => !l.s)) return "Una partita non ha una scelta precisa.";
  const gia = usate(p), doppia = legs.find((l) => gia.has(chiaveEvento(l.e, l.q)));
  return doppia ? `${doppia.e} è già in questo piano.` : "";
}
// Dove si puo' giocare adesso: ogni piano aperto, e ogni cassetto libero per i piani a cassetti (l'ultimo finito o in gioco se non ce n'e').
export const posti = (piani, indice) => piani.filter((p) => !p.chiuso).flatMap((p) => {
  const k = conto(p, indice), liberi = k.cassetti.filter((x) => !x.stato && !x.aperta);
  return (liberi.length ? liberi : k.cassetti.filter((x) => x.aperta).concat(k.cassetti).slice(0, 1)).map((x) => ({ p, k, x }));
});

// --- modifiche: ogni funzione torna un piano nuovo ------------------------------------------------
// Una giocata per volta in ogni cassetto; non si aggiunge se il piano e' cambiato intanto (altro dispositivo).
export function conGiocata(p, g, indice) {
  const x = conto(p, indice).cassetti[g.c];
  const gia = usate(p);
  if (p.chiuso || !x || x.aperta || x.stato || x.giro !== g.giro || g.gambe.some((y) => gia.has(chiaveEvento(y.e, y.q)))) return p;
  return { ...p, giocate: [...p.giocate, g] };
}
export const conEsito = (p, id, esito) => ({ ...p, giocate: p.giocate.map((g) => { if (g.id !== id) return g; const { x, ...resto } = g; return esito ? { ...resto, x: esito } : resto; }) });
export const senzaGiocata = (p, id) => ({ ...p, giocate: p.giocate.filter((g) => g.id !== id) });
// Riapre un cassetto finito con la stessa quota: con i soldi messi da parte, e solo quello che manca e' denaro nuovo.
export function riapri(p, c, indice) {
  const k = conto(p, indice);
  if (!k.cassetti[c]?.stato) return p;
  return { ...p, riaperti: [...(p.riaperti || []), { c, nuovi: cent(Math.max(0, k.quota - k.libera)) }] };
}
// Annota gli esiti automatici nel piano; torna lo stesso elenco se non c'e' niente di nuovo.
export function annotaEsiti(piani, indice) {
  let nuovo = false;
  const l = piani.map((p) => ({ ...p, giocate: p.giocate.map((g) => ({ ...g, gambe: g.gambe.map((x) => { const e = esitoGamba(x, indice); if (!e || e === x.a) return x; nuovo = true; return { ...x, a: e }; }) })) }));
  return nuovo ? l : piani;
}

// Le partite ancora senza esito, nel formato delle bollette: serveCompleto dice se leggere il file grande degli esiti.
export const inAttesa = (piani) => piani.flatMap((p) => p.giocate.filter((g) => !g.x)).map((g) => ({ gambe: g.gambe.filter((x) => !x.a) }));

// --- file --------------------------------------------------------------------------------------
const elenco = (d) => (Array.isArray(d?.piani) ? d.piani.filter((p) => p?.id && Array.isArray(p.giocate) && p.giocate.every((g) => g?.gambe?.length) && !controlla(p)) : []);
export const caricaPiani = async (repo) => elenco((await repo.getJson(FILE_MASANIELLO))?.data);
// Rilegge, applica fn all'elenco e riscrive: quello fatto intanto da un altro dispositivo resta.
export const modificaPiani = async (repo, fn, messaggio) => (await repo.modificaJson(FILE_MASANIELLO, (d) => ({ versione: 1, piani: fn(elenco(d)) }), messaggio)).piani;
