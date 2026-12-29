// Costruttore di bollette: filtri sulle scelte del file delle 10:30 (sezione "scelte" del feed).
// Funzioni pure: la pagina in app.js le usa per elencare le scelte e aggiungerle alla multipla.

const num = (v) => {
  const s = String(v ?? "").trim().replace(",", ".");
  const n = Number(s);
  return s !== "" && Number.isFinite(n) ? n : null;
};

import { posizioniSquadre } from "./classifiche.js";
import { sameLeg, legFromRow } from "./slip.js";
import { dateColumn } from "./model.js";
import { FAVORITE } from "./favorite.js";
import { OVER_UNDER, MULTI, SQUADRA, COMBO, CARTELLINI, COLONNE_SQUADRA, COLONNE_COMBO, mercatoMulti } from "./mercati.js";
import { METRICHE, chiaveDati, quotaDati } from "./dati.js";

// Scelte come oggetti, dalle colonne della sezione (lette per nome).
export function poolFromSection(sec) {
  const c = (n) => sec.colonne.indexOf(n);
  const I = Object.fromEntries(["Sport", "Data", "Lega", "Partita", "Mercato", "Selezione", "Quota", "Prob %",
    "Quota equa", "Valore %", "Candidata", "Stato", "In bolletta", "Ref", "Pos. casa", "Pos. ospite"].map((n) => [n, c(n)]));
  if (I.Partita < 0) return [];
  const g = (r, n) => (I[n] >= 0 ? r[I[n]] ?? "" : "");
  return sec.righe.map((r) => {
    const quando = String(g(r, "Data")).replace("T", " ");
    return {
      sport: g(r, "Sport"), quando, giorno: quando.slice(0, 10), ora: quando.slice(11, 16), lega: g(r, "Lega"),
      partita: g(r, "Partita"), mercato: mercatoUnico(g(r, "Mercato")), selezione: g(r, "Selezione"), quota: num(g(r, "Quota")),
      prob: num(g(r, "Prob %")), equa: num(g(r, "Quota equa")), valore: num(g(r, "Valore %")),
      candidata: g(r, "Candidata") === "Sì", stato: g(r, "Stato"), inBolletta: g(r, "In bolletta"),
      ref: g(r, "Ref") || g(r, "Partita"), posC: num(g(r, "Pos. casa")), posO: num(g(r, "Pos. ospite")),
    };
  });
}

export const defaultFilters = () => ({
  sports: [], giorno: "", da: "", a: "", lega: "", mercati: [], selezioni: [], quotaMin: "", quotaMax: "",
  senzaQuota: false, probMin: "", probMax: "", valoreMin: "", soloCandidate: false, soloAmmesse: false, q: "",
  unaPerPartita: false, escludiInMultipla: true, fonti: [], casaMax: "", casaMin: "", ospMax: "", ospMin: "", gmMin: "", gmMax: "", gphMin: "", gpaMin: "", xghMin: "", xgaMin: "",
  consensoMin: "", soloPreferiti: false, senzaContrasti: false, sort: { col: "prob", dir: "desc" },
});

const cmp = (a, b, dir) => {
  if (a === null || a === undefined || a === "") return b === null || b === undefined || b === "" ? 0 : 1;
  if (b === null || b === undefined || b === "") return -1;
  const c = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "it", { sensitivity: "base" });
  return dir === "desc" ? -c : c;
};

// Scelte che rispettano i filtri, ordinate. legs = multipla attuale (per escludere le partite gia' scelte).
export function applyFilters(pool, f, legs = []) {
  const qMin = num(f.quotaMin), qMax = num(f.quotaMax), pMin = num(f.probMin), pMax = num(f.probMax), vMin = num(f.valoreMin), cMin = num(f.consensoMin);
  const pos = [[num(f.casaMax), num(f.casaMin), "posC"], [num(f.ospMax), num(f.ospMin), "posO"]];
  const dati = [[num(f.gmMin), num(f.gmMax), "m_gm"], [num(f.gphMin), null, "m_gph"], [num(f.gpaMin), null, "m_gpa"],
    [num(f.xghMin), null, "m_xgh"], [num(f.xgaMin), null, "m_xga"]];
  const leghe = String(f.lega || "").split(/[,;]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  const needle = String(f.q || "").trim().toLowerCase();
  const inMultipla = new Set(legs.map((l) => l.e));
  let out = pool.filter((r) => {
    if (f.sports.length && !f.sports.includes(r.sport)) return false;
    if (f.giorno && r.giorno !== f.giorno) return false;
    if (f.da && r.ora < f.da) return false;
    if (f.a && r.ora > f.a) return false;
    if (leghe.length && !leghe.some((l) => r.lega.toLowerCase().includes(l))) return false;
    if (f.mercati.length && !f.mercati.includes(r.mercato)) return false;
    if (f.fonti?.length && !r.fonti?.some((x) => f.fonti.includes(x))) return false;
    if (f.selezioni.length && !f.selezioni.includes(r.selezione)) return false;
    if ((qMin !== null || qMax !== null) && !(r.quota === null ? f.senzaQuota : (qMin === null || r.quota >= qMin) && (qMax === null || r.quota <= qMax))) return false;
    if (pMin !== null && !(r.prob !== null && r.prob >= pMin)) return false;
    if (pMax !== null && !(r.prob !== null && r.prob <= pMax)) return false;
    if (vMin !== null && !(r.valore !== null && r.valore >= vMin)) return false;
    for (const [mx, mn, k] of pos) {
      if ((mx !== null || mn !== null) && r[k] === null) return false;
      if (mx !== null && r[k] > mx) return false;
      if (mn !== null && r[k] < mn) return false;
    }
    for (const [mn, mx, k] of dati) {
      if ((mn !== null || mx !== null) && (r[k] === null || r[k] === undefined)) return false;
      if (mn !== null && r[k] < mn) return false;
      if (mx !== null && r[k] > mx) return false;
    }
    if (f.soloCandidate && !r.candidata) return false;
    if (f.soloAmmesse && r.stato !== "Ammessa") return false;
    if (needle && !`${r.partita} ${r.lega} ${r.selezione} ${r.mercato}`.toLowerCase().includes(needle)) return false;
    if (f.soloPreferiti && !r.pref) return false;
    if (f.senzaContrasti && r.contrasti?.length) return false;
    if (cMin !== null && !((r.consenso ?? 0) >= cMin)) return false;
    // le altre scelte di una partita gia' in multipla si nascondono; quella scelta resta, per poterla togliere
    if (f.escludiInMultipla && inMultipla.has(r.partita) && !legs.some((l) => sameLeg(l, gambaDa(r)))) return false;
    return true;
  });
  if (f.unaPerPartita) {
    const best = new Map();
    for (const r of out) {
      const cur = best.get(r.ref);
      if (!cur || (r.prob ?? -1) > (cur.prob ?? -1)) best.set(r.ref, r);
    }
    out = out.filter((r) => best.get(r.ref) === r);
  }
  const { col, dir } = f.sort || { col: "prob", dir: "desc" };
  return out.map((r, i) => [r, i]).sort(([a, i], [b, j]) => cmp(a[col], b[col], dir) || i - j).map(([r]) => r);
}

// Valori disponibili per i filtri, con il numero di scelte: dal piu' frequente.
export function facets(pool) {
  const count = (key) => {
    const m = new Map();
    for (const r of pool) if (r[key]) m.set(r[key], (m.get(r[key]) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "it"));
  };
  const fonti = new Map();
  for (const r of pool) for (const x of r.fonti || []) fonti.set(x, (fonti.get(x) || 0) + 1);
  return { leghe: count("lega"), mercati: count("mercato"), selezioni: count("selezione"),
    fonti: [...fonti.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "it")) };
}

// Una scelta per partita: la migliore per probabilita' o per valore, qualunque sia l'ordine mostrato.
export function migliorePerPartita(rows, criterio = "prob") {
  const best = new Map();
  for (const r of rows) {
    const cur = best.get(r.ref);
    if (!cur || (r[criterio] ?? -Infinity) > (cur[criterio] ?? -Infinity)) best.set(r.ref, r);
  }
  return rows.filter((r) => best.get(r.ref) === r);
}

// Gamba completa, con probabilita', orario, sport, lega e origini quando si conoscono.
export function gambaDa(r) {
  const g = legOf(r);
  for (const [k, v] of [["p", r.prob], ["q", r.quando], ["sp", r.sport], ["l", r.lega], ["f", r.fonti]]) if (v !== null && v !== undefined && v !== "") g[k] = v;
  return g;
}

// Gamba della multipla (stesso formato di slip.js): quota 0 = da inserire in BankBet.
export const legOf = (r) => ({ e: r.partita, m: r.mercato, s: r.selezione, o: r.quota && r.quota > 1 ? r.quota : 0 });

// Partite con piu' di una selezione nella multipla (stessa partita: scelte correlate).
export function stessaPartita(legs) {
  const n = new Map();
  for (const l of legs) n.set(l.e, (n.get(l.e) || 0) + 1);
  return [...n.entries()].filter(([, k]) => k > 1).map(([e]) => e);
}


// --- Tutte le scelte dell'app: ogni sezione dei pronostici diventa una lista di scelte uniformi ----------------
const pct = (v) => { const n = num(v); return n === null ? null : n <= 1 ? Math.round(n * 10000) / 100 : n; };
const due = (v) => { const n = num(v); return n === null ? null : Math.round(n * 100) / 100; };
const coppia = (a, b) => `${a} - ${b}`;

// Data, campionato e squadre di una riga, con i nomi di colonna della VM o di mercati.js.
const luogo = (g, r) => ({ data: g(r, "Date") || g(r, "date"), lega: g(r, "League") || g(r, "league"), casa: g(r, "Home") || g(r, "home") || g(r, "home_team"),
  osp: g(r, "Away") || g(r, "away") || g(r, "away_team") });
const equaDi = (p) => { const n = num(p); return n > 0 ? Math.round(10000 / n) / 100 : null; };
const calcolata = (g, r, mercato) => {
  const prob = num(g(r, "Prob %")), quota = num(g(r, "Quota"));
  return { ...luogo(g, r), mercato, selezione: g(r, "Scelta"), prob, equa: num(g(r, "Quota equa")) ?? equaDi(g(r, "Prob %")),
    quota: quota > 1 ? quota : null, valore: quota > 1 && prob > 0 ? Math.round((prob * quota - 100) * 10) / 10 : null };
};

// Segno 1 e Segno 2 oltre la soglia: stesse colonne.
const segno = (g, r) => {
  const sg = g(r, "Segno"), casa = g(r, "Home"), osp = g(r, "Away");
  return [{ data: g(r, "Date"), lega: g(r, "League"), casa, osp, mercato: "1X2", selezione: sg === "1" ? casa : sg === "2" ? osp : sg,
    quota: num(g(r, "Q.Bet365")), prob: num(g(r, "Finale %")) ?? num(g(r, "Prob %")), valore: num(g(r, "Valore %")) }];
};

// Un adattatore per sezione: riceve un lettore di colonne g(riga, nome...) e restituisce le scelte della riga.
const ADATTATORI = {
  scelte: null, // gia' nel formato giusto: poolFromSection
  calcio_favorita: ["Favorita multi-modello", "Calcio", (g, r) => [{ data: g(r, "Date"), lega: g(r, "League"), casa: g(r, "Home"), osp: g(r, "Away"),
    mercato: "1X2", selezione: g(r, "Favorita"), quota: num(g(r, "Q.Bet365")), prob: num(g(r, "Finale %")) ?? num(g(r, "Prob %")), valore: num(g(r, "Valore %")) }]],
  calcio_segno1: ["Segno 1", "Calcio", segno],
  calcio_segno2: ["Segno 2", "Calcio", segno],
  calcio_over15: ["Over 1.5 / 2.5 / 3.5", "Calcio", (g, r) => [["O1.5", "Over 1.5"], ["O2.5", "Over 2.5"], ["O3.5", "Over 3.5"]]
    .filter(([c]) => num(g(r, c)) !== null)
    .map(([c, sel]) => ({ data: g(r, "Date"), lega: g(r, "League"), casa: g(r, "Home"), osp: g(r, "Away"), mercato: "Over/Under", selezione: sel, prob: num(g(r, c)), quota: c === "O1.5" ? num(g(r, "Q.O1.5")) : null }))],
  calcio_goal: ["Goal / No Goal", "Calcio", (g, r) => [{ data: g(r, "Date"), lega: g(r, "League"), casa: g(r, "Home"), osp: g(r, "Away"), mercato: "Goal/No Goal",
    selezione: g(r, "Pick"), prob: num(g(r, "Prob %")), equa: num(g(r, "Q.fair")), quota: num(g(r, "Q.Bet365")), valore: num(g(r, "Valore %")) }]],
  calcio_quote_basse: ["Quote basse", "Calcio", (g, r) => [{ data: g(r, "Data"), lega: g(r, "Lega"), casa: g(r, "Casa"), osp: g(r, "Ospite"), mercato: "1X2",
    selezione: g(r, "Squadra"), quota: num(g(r, "Quota")), prob: num(g(r, "Prob. modello %")) }]],
  calcio_prime_ultime: ["Prime contro ultime", "Calcio", (g, r) => {
    const hr = num(g(r, "H Rk")), ar = num(g(r, "A Rk")), casa = g(r, "Home"), osp = g(r, "Away");
    const base = { data: g(r, "Date"), lega: g(r, "League"), casa, osp, mercato: "1X2", posC: hr, posO: ar,
      quota: num(g(r, "Q.Bet365")), prob: num(g(r, "Finale %")), valore: num(g(r, "Valore %")) }; // vuoti con una VM non aggiornata: valgono quelli di Favorita
    if (hr !== null && ar !== null && hr <= 4 && ar > 10) return [{ ...base, selezione: casa }];
    if (hr !== null && ar !== null && ar <= 4 && hr > 10) return [{ ...base, selezione: osp }];
    return [];
  }],
  basket_favorite: ["Basket: favorite", "Basket", (g, r) => [{ data: g(r, "date"), lega: g(r, "league"), casa: g(r, "home_team"), osp: g(r, "away_team"), mercato: "Testa a testa",
    selezione: g(r, "favorite_team"), prob: pct(g(r, "favorite_prob")), equa: due(g(r, g(r, "favorite") === "1" ? "fair_home" : "fair_away")),
    quota: num(g(r, g(r, "favorite") === "1" ? "mkt_ml_home" : "mkt_ml_away")) }]],
  basket_linee_alt: ["Basket: linee alternative", "Basket", (g, r) => [["over", "Over"], ["under", "Under"]]
    .filter(([k]) => num(g(r, `alt_${k}_line`)) !== null)
    .map(([k, t]) => ({ data: g(r, "date"), lega: g(r, "league"), casa: g(r, "home_team"), osp: g(r, "away_team"), mercato: "Totale punti",
      selezione: `${t} ${g(r, `alt_${k}_line`)}`, prob: pct(g(r, `alt_${k}_p`)) }))],
  // sezioni calcolate dall'app (mercati.js): una scelta per partita (due per set e basket), quota equa, nessuna quota del bookmaker
  calcio_doppia: ["Doppia chance", "Calcio", (g, r) => [calcolata(g, r, "Doppia chance")]],
  calcio_multigol: ["Multigol", "Calcio", (g, r) => [calcolata(g, r, "Multigol")]],
  calcio_under: ["Under", "Calcio", (g, r) => [calcolata(g, r, "Over/Under")]],
  calcio_over: ["Over 2.5 / 3.5", "Calcio", (g, r) => [calcolata(g, r, "Over/Under")]],
  // vista unica di over e under (mercati.js): le sue scelte arrivano nel pool dalle tre sezioni di origine
  [OVER_UNDER]: ["Over / Under", "Calcio", (g, r) => [calcolata(g, r, "Over/Under")]],
  calcio_primo_tempo: ["Primo tempo", "Calcio", (g, r) => [calcolata(g, r, "Primo tempo")]],
  calcio_esatto: ["Risultato esatto", "Calcio", (g, r) => [calcolata(g, r, "Risultato esatto")]],
  [MULTI]: ["Risultato esatto multi esiti", "Calcio", (g, r) => [calcolata(g, r, mercatoMulti(g(r, "Multi esiti")))]],
  // la prima e' la scelta mostrata nella riga, le altre servono in «Crea bolletta»
  [SQUADRA]: ["Squadra segna", "Calcio", (g, r) => {
    const l = ["Casa segna", "Ospite segna"].map((selezione, i) => { const prob = num(g(r, COLONNE_SQUADRA[i])); return { ...luogo(g, r), mercato: "Squadra segna", selezione, prob, equa: equaDi(prob) }; });
    return g(r, "Scelta") === "Ospite segna" ? l.reverse() : l;
  }],
  [COMBO]: ["Combo e handicap", "Calcio", (g, r) => [calcolata(g, r, "Combo"), ...[["Combo", "+ Over 1.5"], ["Handicap gol", "vince di 2+"], ["Rimborso se pari", "rimborso se pari"]].map(([mercato, x], i) => {
    const prob = num(g(r, COLONNE_COMBO[i + 1]));
    return { ...luogo(g, r), mercato, selezione: `${g(r, "Segno")} ${x}`, prob, equa: equaDi(prob) };
  })]],
  calcio_corner: ["Corner", "Calcio", (g, r) => ["Over", "Under"].filter((k) => g(r, k)).map((k) => ({ ...luogo(g, r), mercato: "Corner", selezione: g(r, k),
    prob: num(g(r, `Prob. ${k.toLowerCase()} %`)), equa: equaDi(g(r, `Prob. ${k.toLowerCase()} %`)) }))],
  [CARTELLINI]: ["Cartellini", "Calcio", (g, r) => ["Over", "Under"].filter((k) => g(r, k)).map((k) => {
    const prob = num(g(r, `Prob. ${k.toLowerCase()} %`)), quota = num(g(r, `Quota ${k[0]}${g(r, k).split(" ")[1]}`));
    return { ...luogo(g, r), mercato: "Cartellini", selezione: g(r, k), prob, equa: equaDi(prob), quota: quota > 1 ? quota : null, valore: quota > 1 && prob > 0 ? Math.round((prob * quota - 100) * 10) / 10 : null };
  })],
  volley_set: ["Pallavolo: set", "Pallavolo", (g, r) => [
    { ...luogo(g, r), mercato: "Handicap set", selezione: g(r, "Handicap"), prob: num(g(r, "Prob. handicap %")), equa: equaDi(g(r, "Prob. handicap %")) },
    { ...luogo(g, r), mercato: "Totale set", selezione: g(r, "Totale set"), prob: num(g(r, "Prob. totale %")), equa: equaDi(g(r, "Prob. totale %")) }]],
  basket_handicap: ["Basket: handicap e punti", "Basket", (g, r) => [
    { ...luogo(g, r), mercato: "Handicap", selezione: g(r, "Handicap"), prob: num(g(r, "Prob. handicap %")), equa: equaDi(g(r, "Prob. handicap %")),
      quota: num(g(r, "Quota handicap")) },
    ...(g(r, "Punti squadra") ? [{ ...luogo(g, r), mercato: "Punti squadra", selezione: g(r, "Punti squadra"), prob: num(g(r, "Prob. punti %")), equa: equaDi(g(r, "Prob. punti %")) }] : [])]],
  volley_giocate: ["Pallavolo: giocate", "Pallavolo", (g, r) => [{ data: g(r, "date"), lega: g(r, "league"), partita: g(r, "game"), mercato: g(r, "market"),
    selezione: g(r, "pick"), prob: pct(g(r, "p")), equa: num(g(r, "fair_odds")), quota: num(g(r, "odds")) }]],
  // stessa fonte di «giocate»: sono lo stesso modello, l'accordo tra sezioni non deve contarlo due volte
  [FAVORITE]: ["Pallavolo: giocate", "Pallavolo", (g, r) => [calcolata(g, r, "Testa a testa")]],
  volley_quote_basse: ["Pallavolo: quote basse", "Pallavolo", (g, r) => [{ data: g(r, "date"), lega: g(r, "league"), casa: g(r, "home"), osp: g(r, "away"),
    mercato: "Testa a testa", selezione: g(r, "team"), quota: num(g(r, "odd")) }]],
};

// Fonti dei mercati calcolati dall'app (e dei corner): lo storico degli esiti della VM non li copre.
export const FONTI_SENZA_STORICO = new Set(["calcio_doppia", "calcio_multigol", "calcio_under", "calcio_over", "calcio_primo_tempo", "calcio_esatto", MULTI, SQUADRA, COMBO, "calcio_corner", CARTELLINI, "volley_set", "basket_handicap"]
  .map((id) => ADATTATORI[id][0]));

const chiavePartita = (r) => `${r.sport}|${r.giorno}|${r.partita}`.toLowerCase();
export const chiaveScelta = (r) => `${chiavePartita(r)}|${r.mercato}|${r.selezione}`.toLowerCase();
const VUOTO = (v) => v === null || v === undefined || v === "";

// Stesso mercato con nomi diversi: si usa quello degli esiti e di BankBet (volleybet/bankbet.py fa lo stesso).
const STESSO_MERCATO = { vincente: "Testa a testa" };
export const mercatoUnico = (m) => STESSO_MERCATO[String(m ?? "").trim().toLowerCase()] ?? m;

const NOME_SPORT = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo" };

// Scelte di una riga con un adattatore noto, nel formato del pool; null se la sezione non ne ha uno.
function scelteDaAdattatore(sec, riga) {
  const ad = ADATTATORI[sec.id];
  if (!ad) return null;
  // sec.linea: la sezione con una voce sola (linee.js), una scelta per riga con le colonne delle sezioni calcolate
  const [fonte, sport, estrai] = sec.linea ? [ad[0], ad[1], (g, r) => [calcolata(g, r, sec.mercato)]] : ad;
  const g = (r, n) => { const i = sec.colonne.indexOf(n); return i >= 0 ? r[i] ?? "" : ""; };
  return estrai(g, riga).map((x) => {
    const quando = String(x.data || "").replace("T", " ");
    return { sport, quando, giorno: quando.slice(0, 10), ora: quando.slice(11, 16), lega: x.lega || "", partita: x.partita || coppia(x.casa, x.osp),
      mercato: mercatoUnico(x.mercato), selezione: x.selezione, quota: x.quota ?? null, prob: x.prob ?? null, equa: x.equa ?? null, valore: x.valore ?? null,
      candidata: false, stato: "", inBolletta: "", posC: x.posC ?? null, posO: x.posO ?? null, fonti: [fonte] };
  });
}

// La scelta giocabile di una riga, con i valori del pool se c'e' anche li': stessa gamba da dovunque la si prenda.
export function sceltaDaRiga(sec, riga, pool = []) {
  let scelte = scelteDaAdattatore(sec, riga);
  if (!scelte && sec.colonne.includes("Partita") && sec.colonne.includes("Selezione")) {
    scelte = poolFromSection({ colonne: sec.colonne, righe: [riga] }).map((r) => ({ ...r, sport: r.sport || NOME_SPORT[sec.sport] || "", fonti: [sec.titolo] }));
  }
  let r = ["calcio_over15", SQUADRA, COMBO].includes(sec.id) ? scelte?.[0] : scelte && [...scelte].sort((a, b) => (b.prob ?? -1) - (a.prob ?? -1))[0];
  if (!r) {
    const l = legFromRow(sec.titolo, sec.colonne, riga), di = dateColumn(sec.colonne);
    const quando = di >= 0 ? String(riga[di] ?? "").replace("T", " ") : "";
    r = { sport: NOME_SPORT[sec.sport] || "", quando, giorno: quando.slice(0, 10), ora: quando.slice(11, 16), lega: "", partita: l.e, mercato: l.m, selezione: l.s,
      quota: l.o > 1 ? l.o : null, prob: null, equa: null, valore: null, posC: null, posO: null, fonti: [sec.titolo] };
  }
  const k = chiaveScelta(r);
  const trovata = pool instanceof Map ? pool.get(k) : pool.find((x) => chiaveScelta(x) === k);
  return trovata || { ...r, ref: chiavePartita(r) };
}

// Tutte le scelte di tutte le sezioni, senza doppioni: la stessa scelta (partita, mercato, selezione) trovata in piu'
// sezioni e' una riga sola con tutte le origini; i valori sono quelli della prima sezione che li ha (prima le candidate).
// mappa = posizioni in classifica (classifiche.js).
export function buildPool(sections, mappa = new Map(), extra = {}, alias = new Map(), dati = new Map()) {
  const ordine = [...sections].sort((a, b) => (b.id === "scelte") - (a.id === "scelte"));
  const uniche = new Map();
  const aggiungi = (r) => {
    const k = chiaveScelta(r);
    const cur = uniche.get(k);
    if (!cur) { uniche.set(k, r); return; }
    for (const [campo, v] of Object.entries(r)) {
      if (campo === "fonti") cur.fonti.push(...v.filter((x) => !cur.fonti.includes(x)));
      else if (VUOTO(cur[campo]) && !VUOTO(v)) cur[campo] = v;
    }
  };
  for (const sec of ordine) {
    if (sec.id === "scelte") {
      for (const r of poolFromSection(sec)) aggiungi({ ...r, fonti: [r.candidata ? "Candidate 10:30" : "Altre scelte 10:30"] });
      continue;
    }
    if (!ADATTATORI[sec.id] || sec.id === OVER_UNDER) continue;
    for (const riga of sec.righe) for (const r of scelteDaAdattatore(sec, riga)) aggiungi(r);
  }
  const out = [...uniche.values()];
  for (const r of out) {
    r.ref = chiavePartita(r);
    r.fonte = r.fonti[0] || "";
    const d = dati.get(chiaveDati(r.giorno, r.partita));
    // senza quota propria: quella Bet365 della stessa partita e selezione, se Betwin l'ha scaricata
    if (!(r.quota > 1) && d) {
      const [c, o] = String(r.partita).split(" - ").map((t) => t.trim());
      const q = quotaDati(d, r.mercato, r.selezione, c, o);
      if (q) { r.quota = q; r.valore = null; }
    }
    if (r.valore === null && r.quota > 1 && r.prob > 0) r.valore = Math.round((r.prob * r.quota - 100) * 10) / 10;
    for (const x of METRICHE) r[`m_${x.k}`] = d?.[x.k] ?? null;
    if (r.posC === null || r.posO === null) {
      const [c, o] = String(r.partita).split(" - ").map((t) => t.trim());
      const [pc, po] = posizioniSquadre(r.sport, mappa, extra, r.lega, c, o, alias);
      if (r.posC === null) r.posC = pc;
      if (r.posO === null) r.posO = po;
    }
  }
  return out;
}

// Elenco dei filtri attivi, in parole, con cosa azzerare per toglierne uno: serve a mostrarli sopra i risultati.
export function descrizioneFiltri(f) {
  const d = [], q = (n) => num(n), v2 = (n) => q(n).toFixed(2).replace(".", ",");
  const nz = (x) => x !== "" && x !== null && x !== undefined && q(x) !== null;
  const add = (testo, togli) => d.push({ testo, togli });
  if (f.sports?.length) add(`Sport: ${f.sports.join(", ")}`, { sports: [] });
  if (f.giorno) add(`Giorno: ${f.giorno.slice(8, 10)}/${f.giorno.slice(5, 7)}`, { giorno: "" });
  if (f.da || f.a) add(`Orario ${f.da ? `dalle ${f.da}` : ""}${f.da && f.a ? " " : ""}${f.a ? `alle ${f.a}` : ""}`, { da: "", a: "" });
  if (String(f.lega || "").trim()) add(`Campionato: ${String(f.lega).trim()}`, { lega: "" });
  if (f.mercati?.length) add(`Mercato: ${f.mercati.join(", ")}`, { mercati: [] });
  if (f.selezioni?.length) add(`Scelta: ${f.selezioni.join(", ")}`, { selezioni: [] });
  if (f.fonti?.length) add(`Origine: ${f.fonti.join(", ")}`, { fonti: [] });
  if (nz(f.quotaMin) || nz(f.quotaMax)) {
    const t = nz(f.quotaMin) && nz(f.quotaMax) ? `${v2(f.quotaMin)} – ${v2(f.quotaMax)}` : nz(f.quotaMin) ? `da ${v2(f.quotaMin)}` : `fino a ${v2(f.quotaMax)}`;
    add(`Quota ${t}${f.senzaQuota ? " (anche senza quota)" : ""}`, { quotaMin: "", quotaMax: "", senzaQuota: false });
  }
  if (nz(f.probMin) || nz(f.probMax)) {
    const t = nz(f.probMin) && nz(f.probMax) ? `${q(f.probMin)}% – ${q(f.probMax)}%` : nz(f.probMin) ? `da ${q(f.probMin)}%` : `fino a ${q(f.probMax)}%`;
    add(`Probabilità ${t}`, { probMin: "", probMax: "" });
  }
  if (nz(f.valoreMin)) add(`Valore da ${q(f.valoreMin)}%`, { valoreMin: "" });
  for (const [nome, mx, mn] of [["Casa", "casaMax", "casaMin"], ["Ospite", "ospMax", "ospMin"]]) {
    if (!nz(f[mx]) && !nz(f[mn])) continue;
    const t = nz(f[mn]) && nz(f[mx]) ? `dalla ${q(f[mn])}ª alla ${q(f[mx])}ª` : nz(f[mx]) ? `fino alla ${q(f[mx])}ª` : `dalla ${q(f[mn])}ª`;
    add(`${nome}: ${t}`, { [mx]: "", [mn]: "" });
  }
  if (nz(f.gmMin) || nz(f.gmMax)) {
    const t = nz(f.gmMin) && nz(f.gmMax) ? `${q(f.gmMin)} – ${q(f.gmMax)}` : nz(f.gmMin) ? `da ${q(f.gmMin)}` : `fino a ${q(f.gmMax)}`;
    add(`Gol medi campionato ${t}`.replace(/\./g, ","), { gmMin: "", gmMax: "" });
  }
  if (nz(f.gphMin)) add(`gph casa da ${q(f.gphMin)}`.replace(".", ","), { gphMin: "" });
  if (nz(f.gpaMin)) add(`gpa ospite da ${q(f.gpaMin)}`.replace(".", ","), { gpaMin: "" });
  if (nz(f.xghMin)) add(`xG casa da ${q(f.xghMin)}`.replace(".", ","), { xghMin: "" });
  if (nz(f.xgaMin)) add(`xG ospite da ${q(f.xgaMin)}`.replace(".", ","), { xgaMin: "" });
  if (nz(f.consensoMin)) add(`Almeno ${q(f.consensoMin)} sezioni d'accordo`, { consensoMin: "" });
  if (f.soloPreferiti) add("Solo preferiti", { soloPreferiti: false });
  if (f.senzaContrasti) add("Senza scelte in contrasto", { senzaContrasti: false });
  if (f.soloCandidate) add("Solo candidate delle 10:30", { soloCandidate: false });
  if (f.soloAmmesse) add("Solo ammesse dalla bolletta delle 10:30", { soloAmmesse: false });
  if (f.unaPerPartita) add("Una sola scelta per partita", { unaPerPartita: false });
  if (String(f.q || "").trim()) add(`Cerca: ${String(f.q).trim()}`, { q: "" });
  if (f.escludiInMultipla === false) add("Mostra tutte le scelte delle partite già in multipla", { escludiInMultipla: true });
  return d;
}

// Colonne e righe per l'esportazione: tutte le scelte date, con tutte le colonne (anche quelle non scelte nella tabella).
export function esportaScelte(rows) {
  const n = (v, dec = 2) => (v === null || v === undefined ? "" : String(Math.round(v * 10 ** dec) / 10 ** dec).replace(".", ","));
  const colonne = ["Data", "Sport", "Lega", "Partita", "Pos. casa", "Pos. ospite", "Scelta", "Mercato", "Quota", "Prob. %", "Valore %", "Origine", ...METRICHE.map((x) => x.etichetta)];
  const righe = rows.map((r) => [r.quando, r.sport, r.lega, r.partita, n(r.posC, 0), n(r.posO, 0), r.selezione, r.mercato, n(r.quota), n(r.prob, 1), n(r.valore, 1),
    (r.fonti || [r.fonte]).join(" + "), ...METRICHE.map((x) => n(r[`m_${x.k}`], x.dec))]);
  return { colonne, righe };
}

// CSV per Excel in italiano: separatore ";", BOM iniziale (accenti corretti), a capo Windows.
export function csvExcel(colonne, righe) {
  const cell = (v) => (/[";\r\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
  return "﻿" + [colonne, ...righe].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
