// Classifiche dei campionati (sezione "classifiche" del feed) e posizioni da affiancare ai pronostici.

import { chiaveAlias, trovaAlias, norm as normA, pulisciLega, SPORT, competizione, traGironi } from "./alias.js";

const n = (v) => { const x = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(x) && String(v ?? "").trim() !== "" ? x : 0; };
const norm = normA;
const chiave = (lega, squadra) => `${norm(pulisciLega(lega))}|${norm(squadra)}`;

// {leghe: [{id, paese, lega, righe}], mappa: Map("lega|squadra" -> posizione)}
export function parseClassifiche(sec) {
  const col = sec?.colonne || [], idx = (c) => col.indexOf(c);
  const blocco = (r, p) => Object.fromEntries(["G", "V", "N", "P", "GF", "GS"].map((k) => [k.toLowerCase(), n(r[idx(`${p} ${k}`)])]));
  const leghe = [], per = new Map(), mappa = new Map();
  for (const r of sec?.righe || []) {
    const paese = r[idx("Paese")] || "", lega = r[idx("Lega")] || "", id = `${paese}|${lega}`;
    if (!per.has(id)) { const l = { id, paese, lega, aggiornata: r[idx("Aggiornata")] || "", righe: [] }; per.set(id, l); leghe.push(l); }
    const riga = { pos: n(r[idx("Pos")]), squadra: r[idx("Squadra")] || "", pt: n(r[idx("Pt")]), g: n(r[idx("G")]), v: n(r[idx("V")]),
      n: n(r[idx("N")]), p: n(r[idx("P")]), gf: n(r[idx("GF")]), gs: n(r[idx("GS")]), dr: n(r[idx("DR")]),
      casa: blocco(r, "Casa"), fuori: blocco(r, "Fuori"), forma: r[idx("Forma")] || "" };
    per.get(id).righe.push(riga);
    const k = chiave(lega, riga.squadra);
    if (!mappa.has(k)) mappa.set(k, riga.pos);
  }
  return { leghe, mappa };
}

// Tabella totale, solo casa o solo fuori; casa e fuori sono ordinate per punti, differenza reti e gol fatti.
export function tabella(lega, vista = "totale") {
  if (vista === "totale") return lega.righe.map((r) => ({ ...r }));
  const righe = lega.righe.map((r) => {
    const b = r[vista];
    return { squadra: r.squadra, forma: r.forma, g: b.g, v: b.v, n: b.n, p: b.p, gf: b.gf, gs: b.gs, pt: 3 * b.v + b.n, dr: b.gf - b.gs };
  });
  righe.sort((a, b) => b.pt - a.pt || b.dr - a.dr || b.gf - a.gf);
  return righe.map((r, i) => ({ ...r, pos: i + 1 }));
}

// [posizione casa, posizione ospite]; null dove la squadra o la lega non sono in classifica.
export function posizioni(mappa, lega, casa, ospite) {
  const p = (s) => (mappa.get(chiave(lega, s)) ?? null);
  return [p(casa), p(ospite)];
}

const TROVA = { lega: ["League", "Lega", "league"], casa: ["Home", "Casa", "home_team", "home"], osp: ["Away", "Ospite", "away_team", "away"], partita: ["Partita", "game"] };
const first = (col, nomi) => nomi.map((x) => col.indexOf(x)).find((i) => i >= 0) ?? -1;

// Coppe (europee, mondiali o nazionali): la posizione e' quella della coppa, mai quella del campionato della squadra,
// anche quando la classifica della coppa non c'e' o non contiene la squadra.
const COPPA = /\b(cev|champions league|challenge cup|european league|club world|world championship|cup|coppa|copa|ta[cç]a|pokal|coupe|kupa|puchar|supercup|supercoppa)\b/i;
export const coppa = (lega) => { const l = pulisciLega(lega); return COPPA.test(l) || /^(europe|world|international)\s*:/i.test(l); };
// Nome del campionato per i confronti: senza paese davanti ("Europe: ") ne' "CEV" ("CEV Champions League" = "Champions League").
const base = (lega) => norm(pulisciLega(lega)).replace(/^[^:]+:\s*/, "").replace(/^cev\s+/, "");
// Nomi con cui il campionato puo' comparire tra le classifiche (anche la versione femminile, che ha "Women" in fondo).
const varianti = (lega) => { const b = base(lega); return [b, `cev ${b}`, `${b} women`, `cev ${b} women`]; };

// [pos. casa, pos. ospite] di una partita di qualunque sport: il calcio cerca per lega e squadra, NBA e pallavolo
// per nome di squadra (extra = {basket: Map, volley: Map}, da parseClassificheGen).
export function posizioniSquadre(sport, mappa, extra, lega, casa, ospite, alias = new Map()) {
  const s = SPORT[String(sport).toLowerCase()];
  const m = s === "calcio" ? mappa : extra?.[s];
  if (!m) return [null, null];
  const p = (t) => {
    const a = trovaAlias(alias, s, lega, t);
    if (a === null) return null;
    if (a) return (s === "calcio" ? m.get(chiave(a.lega, a.squadra))
      : m.get(`${norm(a.lega)}|${norm(a.squadra)}`) ?? m.get(`${norm(competizione(a.lega))}|${norm(a.squadra)}`)) ?? null;
    if (s === "calcio") return m.get(chiave(lega, t)) ?? null;
    for (const l of varianti(lega)) { const v = m.get(`${l}|${norm(t)}`); if (v !== undefined) return v; }
    return coppa(lega) ? null : (m.get(norm(t)) ?? null); // il solo nome della squadra porta al suo campionato
  };
  return [p(casa), p(ospite)];
}

// Partite di una sezione: {ins (dove vanno le colonne posizione), righe: [{sport, lega, casa, osp}]}; null se la sezione non ha
// squadre riconoscibili o non ha classifiche per il suo sport.
function estraiPartite(sec, mappa, extra) {
  const col = sec.colonne || [];
  const ok = sec.sport === "calcio" || sec.sport === "misto" || (sec.sport === "basket" && extra.basket) || (sec.sport === "volley" && extra.volley);
  if (!ok) return null;
  const l = first(col, TROVA.lega), h = first(col, TROVA.casa), a = first(col, TROVA.osp), p = first(col, TROVA.partita), si = col.indexOf("Sport");
  if (l < 0 || ((h < 0 || a < 0) && p < 0)) return null;
  const righe = sec.righe.map((r) => {
    let casa = h >= 0 ? r[h] : "", osp = a >= 0 ? r[a] : "";
    if (h < 0 || a < 0) [casa, osp] = String(r[p] ?? "").split(" - ").map((x) => x.trim());
    return { sport: sec.sport === "misto" ? r[si] : sec.sport, lega: r[l], casa, osp };
  });
  return { ins: Math.max(h, a, p) + 1, righe }; // subito dopo la colonna della partita
}

// Copia della sezione con le colonne "Pos. casa" e "Pos. ospite", subito dopo la partita. Invariata se non ha squadre
// riconoscibili o ha gia' le posizioni (H Rk, H_rk...), o se per quello sport non ci sono classifiche.
export function aggiungiPosizioni(sec, mappa, extra = {}, alias = new Map()) {
  const col = sec.colonne || [];
  if (col.includes("Pos. casa") || col.some((c) => /(^|[\s_])rk$/i.test(c))) return sec;
  const x = estraiPartite(sec, mappa, extra);
  if (!x) return sec;
  const righe = sec.righe.map((r, i) => {
    const m = x.righe[i];
    const [pc, po] = posizioniSquadre(m.sport, mappa, extra, m.lega, m.casa, m.osp, alias);
    r = [...r]; r.splice(x.ins, 0, pc === null ? "" : String(pc), po === null ? "" : String(po));
    return r;
  });
  const colonne = [...col]; colonne.splice(x.ins, 0, "Pos. casa", "Pos. ospite");
  return { ...sec, colonne, righe };
}

// Squadre dei pronostici (sezioni grezze) che non hanno posizione, una volta sola: [{sport, lega, squadra}].
export function squadreSenzaPosizione(sections, mappa, extra = {}, alias = new Map()) {
  const viste = new Map();
  for (const sec of sections) {
    if (String(sec.id).startsWith("classifiche")) continue;
    const x = estraiPartite(sec, mappa, extra);
    if (!x) continue;
    for (const m of x.righe) {
      const s = SPORT[String(m.sport).toLowerCase()];
      if (!s || (s === "calcio" ? !mappa.size : !extra[s]?.size)) continue;
      const pos = posizioniSquadre(s, mappa, extra, m.lega, m.casa, m.osp, alias);
      [m.casa, m.osp].forEach((t, i) => {
        if (!t || pos[i] !== null || (trovaAlias(alias, s, m.lega, t) === null)) return;
        viste.set(`${s}|${norm(m.lega)}|${norm(t)}`, { sport: s, lega: m.lega, squadra: t });
      });
    }
  }
  return [...viste.values()].sort((a, b) => a.sport.localeCompare(b.sport) || a.lega.localeCompare(b.lega) || a.squadra.localeCompare(b.squadra));
}

// Riga di classifica di una squadra di NBA o pallavolo per una partita di quel campionato: {lega, riga} o null.
// Una competizione a gironi ("Champions League · Pool A") vale come la competizione: la squadra si trova nel suo girone,
// anche con un abbinamento salvato sul nome della competizione o sul girone di un'altra stagione.
// Prima l'abbinamento (a mano o automatico) per quel campionato, poi la classifica con lo stesso nome del campionato
// della partita, e solo se manca (campionato rinominato: "PlusLiga" e "TAURON Liga") la prima classifica di campionato che
// contiene la squadra, mai quella di una coppa in cui gioca anche.
// Per le partite di coppa niente ripiego: o la classifica della coppa, o nessuna.
export function rigaSquadraGen(leghe, sport, lega, squadra, alias = new Map()) {
  const trova = (l, nome) => { const i = l.colonne.indexOf("Squadra"), r = l.righe.find((x) => norm(x[i]) === norm(nome)); return r ? { lega: l, riga: r } : null; };
  const a = trovaAlias(alias, sport, lega, squadra);
  if (a === null) return null;
  const gironi = leghe.filter((l) => !traGironi(l.lega));
  if (a) {
    for (const l of gironi) if (norm(l.lega) === norm(a.lega)) { const x = trova(l, a.squadra); if (x) return x; }
    for (const l of gironi) if (norm(competizione(l.lega)) === norm(competizione(a.lega))) { const x = trova(l, a.squadra); if (x) return x; }
  }
  const nomi = varianti(lega);
  for (const l of gironi) if (nomi.includes(norm(competizione(l.lega)))) { const x = trova(l, squadra); if (x) return x; }
  if (coppa(lega)) return null;
  for (const l of leghe) if (!coppa(l.lega)) { const x = trova(l, squadra); if (x) return x; }
  return null;
}

// Classifiche generiche (NBA, pallavolo): colonne e righe cosi' come le pubblica il feed, una tabella per lega.
export function parseClassificheGen(sec) {
  const col = sec?.colonne || [], fuori = new Set(["Paese", "Lega", "Aggiornata"]);
  const tieni = col.map((c, i) => i).filter((i) => !fuori.has(col[i]));
  const idx = (c) => col.indexOf(c), per = new Map(), leghe = [];
  for (const r of sec?.righe || []) {
    const paese = r[idx("Paese")] || "", lega = r[idx("Lega")] || "", id = `${paese}|${lega}`;
    if (!per.has(id)) { const l = { id, paese, lega, aggiornata: r[idx("Aggiornata")] || "", colonne: tieni.map((i) => col[i]), righe: [] }; per.set(id, l); leghe.push(l); }
    per.get(id).righe.push(tieni.map((i) => r[i] ?? ""));
  }
  // squadra -> posizione in campionato (le coppe non contano), tolte le squadre con lo stesso nome in piu' campionati
  const mappa = new Map(), dubbie = new Set();
  const pi = col.indexOf("Pos"), qi = col.indexOf("Squadra");
  for (const l of leghe) for (const r of l.righe) {
    const k = norm(r[l.colonne.indexOf("Squadra")]);
    if (!k) continue;
    const pos = n(r[l.colonne.indexOf("Pos")]);
    if (traGironi(l.lega)) continue;          // "Migliori terze": la posizione e' quella nel girone
    mappa.set(`${norm(l.lega)}|${k}`, pos);
    const comp = `${norm(competizione(l.lega))}|${k}`;  // girone: vale anche col solo nome della competizione
    if (!mappa.has(comp)) mappa.set(comp, pos);
    if (coppa(l.lega)) continue;              // il solo nome della squadra porta al campionato, non alla coppa
    if (mappa.has(k)) dubbie.add(k); else mappa.set(k, pos);
  }
  for (const k of dubbie) mappa.delete(k);
  return { leghe, mappa };
}

// Nomi cambiati dalla fonte a campionato in corso ("A1" -> "Volley League", "Foinikas Syroy" -> "Foinikas Syros"): la VM
// riconosce le squadre dall'id e pubblica le coppie nome nuovo -> nome in classifica. Map(chiave alias -> {lega, squadra}).
export function nomiCambiati(sec) {
  return new Map((sec?.nomi || []).map(([lega, squadra, l, s]) => [chiaveAlias(sec.sport, lega, squadra), { lega: l, squadra: s }]));
}

// Campionati in ordine alfabetico di nazione (senza nazione in fondo), poi di nome; l'array originale non cambia.
export function ordinaLeghe(leghe) {
  const k = (x) => [x.paese ? 0 : 1, String(x.paese || "").toLowerCase(), String(x.lega || "").toLowerCase()];
  return [...leghe].sort((a, b) => { const x = k(a), y = k(b); return x[0] - y[0] || x[1].localeCompare(y[1], "it") || x[2].localeCompare(y[2], "it"); });
}
