// "Tutte le partite" di uno sport: una riga per partita con classifica, numeri del modello e pronostici per mercato.
// I valori della VM restano come sono; quelli che l'app calcola (1X2 dagli xG, quote eque) sono segnati come stime.
import { norm as normA, pulisciLega, trovaAlias } from "./alias.js";
import { rigaSquadraGen, coppa } from "./classifiche.js";
import { parole } from "./abbina.js";
import { FONTI_SENZA_STORICO } from "./builder.js";
import { modelloCalcio } from "./mercati.js";
import { leggiMeteo } from "./meteo.js";

// La scelta della VM piu' probabile: i mercati calcolati dall'app (doppia chance, corner...) non fanno da pronostico.
export const dellaVm = (scelte) => scelte.find((r) => !(r.fonti?.length && r.fonti.every((f) => FONTI_SENZA_STORICO.has(f)))) || null;

const num = (v) => { const s = String(v ?? "").trim().replace(",", "."); const n = Number(s); return s !== "" && Number.isFinite(n) ? n : null; };
const norm = (s) => String(s ?? "").trim().toLowerCase();
const chiave = (quando, casa, osp) => `${String(quando ?? "").slice(0, 10)}|${norm(casa)}|${norm(osp)}`;
const squadre = (p) => String(p ?? "").split(" - ").map((x) => x.trim());
const vuoto = (x) => x === null || x === undefined;
const equa = (p) => (p > 0 ? Math.round(10000 / p) / 100 : null);

// Probabilita' (in %) di 1, X, 2 e over 1.5 con due Poisson indipendenti sugli xG.
export function daXg(xgC, xgO, max = 10) {
  if (typeof xgC !== "number" || typeof xgO !== "number" || !(xgC >= 0) || !(xgO >= 0)) return null;
  const pois = (l) => { const p = [Math.exp(-l)]; for (let k = 1; k <= max; k++) p.push(p[k - 1] * l / k); return p; };
  const a = pois(xgC), b = pois(xgO);
  let p1 = 0, px = 0, p2 = 0;
  for (let i = 0; i <= max; i++) for (let j = 0; j <= max; j++) { const p = a[i] * b[j]; if (i > j) p1 += p; else if (i === j) px += p; else p2 += p; }
  const tot = p1 + px + p2, u15 = a[0] * b[0] + a[1] * b[0] + a[0] * b[1];
  const r = (x) => Math.round(x * 1000) / 10;
  return { p1: r(p1 / tot), px: r(px / tot), p2: r(p2 / tot), o15: r(1 - u15) };
}

// Righe di una sezione come oggetti {colonna: valore}, per partita.
function indice(sec, casa = "Home", osp = "Away", data = "Date") {
  const m = new Map(), c = sec?.colonne || [];
  for (const r of sec?.righe || []) {
    const o = Object.fromEntries(c.map((k, i) => [k, r[i]]));
    m.set(chiave(o[data], o[casa], o[osp]), o);
  }
  return m;
}

// Riga di classifica di una squadra: {pos, pt, g, v, n, p, casa, fuori, forma}; null se non c'e'.
// cl = {calcio: parseClassifiche, basket/volley: parseClassificheGen, alias}.
export function rigaClassifica(cl, sport, lega, squadra, pos = null) {
  if (sport === "calcio") {
    const a = trovaAlias(cl.alias || new Map(), "calcio", lega, squadra);
    if (a === null || (!a && coppa(lega))) return null; // in coppa niente classifica di campionato (salvo un abbinamento a mano)
    const nome = normA(a?.squadra ?? squadra), lg = normA(a?.lega ?? pulisciLega(lega));
    // stesso nome esatto del campionato ("Championship" c'e' in Inghilterra e in Scozia: decide la squadra)
    const leghe = (cl.calcio?.leghe || []).filter((l) => normA(l.lega) === lg);
    let l = leghe.find((x) => x.righe.some((y) => normA(y.squadra) === nome)) || null, r = l?.righe.find((y) => normA(y.squadra) === nome) || null;
    if (!r && pos !== null && leghe.length === 1) { l = leghe[0]; r = l.righe.find((x) => x.pos === pos) || null; }
    return r ? { pos: r.pos, pt: r.pt, g: r.g, v: r.v, n: r.n, p: r.p, gf: r.gf, gs: r.gs, casa: `${r.casa.v}-${r.casa.n}-${r.casa.p}`, fuori: `${r.fuori.v}-${r.fuori.n}-${r.fuori.p}`, forma: r.forma, lega: l, riga: r } : null;
  }
  const x = rigaSquadraGen(cl[sport]?.leghe || [], sport, lega, squadra, cl.alias || new Map());
  if (!x) return null;
  const g = (c) => x.riga[x.lega.colonne.indexOf(c)] ?? "";
  return { pos: num(g("Pos")), pt: num(g("Pt")), g: num(g("G")), v: num(g("V")), p: num(g("P")), casa: g("Casa"), fuori: g("Fuori"), forma: g("Forma") };
}

// Pronostico da una scelta del pool: {sel, mercato, prob, quota, stimaQ, scelta}; la quota manca -> equa, segnata.
function daScelta(s) {
  if (!s) return null;
  const quota = s.quota || s.equa || equa(s.prob);
  return { sel: s.selezione, mercato: s.mercato, prob: s.prob ?? null, quota: quota ?? null, stimaQ: !s.quota && quota !== null && quota !== undefined, scelta: s };
}
const piuProbabile = (l) => l.filter((s) => s.prob !== null && s.prob !== undefined).sort((a, b) => b.prob - a.prob)[0] || l[0] || null;

// Partite dello stesso giorno con i nomi scritti in modo diverso dalle varie fonti ("Fenerbahce Women" e "Fenerbahce W")
// diventano una sola: chiave = giorno + prima parola di casa e ospite.
const chiaveLarga = (p) => { const [c, o] = squadre(p.partita); return `${p.giorno}|${parole(c)[0] || ""}|${parole(o)[0] || ""}`; };
export function unisci(partite) {
  const per = new Map();
  for (const p of partite) {
    const k = chiaveLarga(p), g = per.get(k);
    if (!g) per.set(k, { ...p, scelte: [...p.scelte], refs: [p.ref] });
    else { g.scelte.push(...p.scelte); g.refs.push(p.ref); if (p.partita.length > g.partita.length) { g.partita = p.partita; g.lega = p.lega; g.ref = p.ref; } }
  }
  return [...per.values()];
}

// Pallavolo: la sezione "volley_tutte" della VM ha tutte le partite previste (probabilita' 0-1 e quote 1-2 dove ci sono).
// Ogni partita va sulla riga gia' presente (stessa chiave larga e stesso orario) o diventa una riga nuova senza scelte
// del pool. Due partite diverse della VM non si fondono mai ("CSM Bucuresti - X" e "CSM Targoviste - Y" alla stessa ora).
export function conTutteVolley(lista, sec) {
  if (!sec?.righe?.length) return lista;
  const conOra = (p) => `${chiaveLarga(p)}|${String(p.quando ?? "").slice(0, 16)}`;
  const per = new Map(lista.map((p) => [conOra(p), p])), c = sec.colonne;
  const pct = (x) => { const n = num(x); return n === null ? null : Math.round(n * 1000) / 10; };
  for (const r of sec.righe) {
    const o = Object.fromEntries(c.map((k, i) => [k, r[i]]));
    if (!o.home || !o.away || !o.date) continue;
    const m = { p1: pct(o.p_home), p2: pct(o.p_away), q1: num(o.q_home), q2: num(o.q_away), book: o.q_book_home || o.q_book_away || "" };
    const x = { quando: o.date, giorno: String(o.date).slice(0, 10), lega: o.league, partita: `${o.home} - ${o.away}`, ref: null, scelte: [], refs: [] };
    const g = per.get(conOra(x));
    if (g && !g.modello) g.modello = m;
    else { x.modello = m; lista.push(x); }
  }
  return lista;
}

// Colonne in piu' (bottone «Colonne»), dalle sezioni che non sono nel menu: [sezione, [colonna, campo o funzione]...].
const pct100 = (c) => (o) => { const n = num(o[c]); return n === null ? "" : Math.round((n <= 1 ? n * 100 : n) * 10) / 10; };
const uguali = (...cc) => cc.map((c) => [c, (o) => o[c] ?? ""]);
const DA_SEZIONI = {
  basket: [
    ["basket_handicap", uguali("Handicap", "Prob. handicap %", "Quota handicap", "Scarto previsto", "Punti squadra", "Prob. punti %", "Punti casa", "Punti ospite")],
    ["basket_linee_alt", [["Linea over", (o) => o.alt_over_line ?? ""], ["Prob. linea over %", pct100("alt_over_p")], ["Linea under", (o) => o.alt_under_line ?? ""], ["Prob. linea under %", pct100("alt_under_p")]]]],
  volley: [
    ["volley_set", uguali("Handicap", "Prob. handicap %", "Totale set", "Prob. totale %", "Prob. 3-0 %", "Prob. 3-1 %", "Prob. 3-2 %", "Prob. 2-3 %", "Prob. 1-3 %", "Prob. 0-3 %", "Prob. over 3.5 set %", "Prob. set casa %")],
    ["volley_quote_basse", [["Squadra a quota bassa", (o) => o.team ?? ""], ["Quota bassa", (o) => o.odd ?? ""]]]],
};
export const colonneAggiunte = (sport) => (DA_SEZIONI[sport] || []).flatMap(([, cc]) => cc.map(([c]) => c));
// Per ogni partita i valori delle colonne in piu': stessa partita per nome o, con i nomi scritti in un altro modo, per
// giorno, orario e prima parola delle squadre.
function conAggiunte(sport, sections, lista) {
  const larga = (p) => `${chiaveLarga(p)}|${String(p.quando ?? "").slice(0, 16)}`;
  const fonti = (DA_SEZIONI[sport] || []).map(([id, cc]) => {
    const esatte = new Map(), larghe = new Map(), sec = sections.find((s) => s.id === id);
    for (const r of sec?.righe || []) {
      const o = Object.fromEntries(sec.colonne.map((k, i) => [k, r[i]])), casa = o.home_team ?? o.home, osp = o.away_team ?? o.away;
      esatte.set(chiave(o.date, casa, osp), o);
      larghe.set(larga({ quando: o.date, giorno: String(o.date).slice(0, 10), partita: `${casa} - ${osp}` }), o);
    }
    return { cc, trova: (p) => esatte.get(chiave(p.quando, ...squadre(p.partita))) || larghe.get(larga(p)) };
  });
  for (const p of lista) p.extra = Object.fromEntries(fonti.flatMap(({ cc, trova }) => { const o = trova(p); return cc.map(([c, f]) => [c, o ? f(o) : ""]); }));
  return lista;
}

// sections = sezioni gia' con bandiere e posizioni; partite = partite(pool) dell'app; cl = classifiche (vedi rigaClassifica).
// Torna [{quando, giorno, lega, partita, ref, cl: {c, o}, v: {campo: valore}, stima: Set(campi calcolati), pron, vinc, ou}].
export function tuttePartite(sport, sections, partite, cl = {}) {
  const per = (id) => sections.find((s) => s.id === id);
  if (sport === "calcio") {
    const dati = per("calcio_dati");
    if (!dati) return [];
    const pool = new Map(partite.filter((p) => p.sport === "Calcio").map((p) => { const [c, o] = squadre(p.partita); return [chiave(p.quando, c, o), p]; }));
    const fav = indice(per("calcio_favorita")), seg = new Map([...indice(per("calcio_segno1")), ...indice(per("calcio_segno2"))]), o15 = indice(per("calcio_over15"));
    return [...indice(dati).entries()].map(([k, d]) => {
      const f = fav.get(k), s = seg.get(k), ov = o15.get(k), p = pool.get(k), v = {}, stima = new Set();
      v.posC = num(d["Pos. casa"]); v.posO = num(d["Pos. ospite"]);
      v.xgC = num(d["xG H"]); v.xgO = num(d["xG A"]); v.gg = num(d["GG %"]); v.o25 = num(d["O2.5"]);
      const modello = f ? [num(f["Ens 1%"]), num(f["Ens X%"]), num(f["Ens 2%"])] : s ? [num(s["1 %"]), num(s["X %"]), num(s["2 %"])] : null;
      const x = daXg(v.xgC, v.xgO);
      const { unica, p: pu } = modelloCalcio(d); // con le quote Bet365 l'1-X-2 e' quello di tutta l'app
      if (unica) [v.p1, v.px, v.p2] = pu.map((n) => Math.round(n * 1000) / 10);
      else if (modello && modello.every((n) => n !== null)) [v.p1, v.px, v.p2] = modello;
      else if (x) { [v.p1, v.px, v.p2] = [x.p1, x.px, x.p2]; ["p1", "px", "p2"].forEach((c) => stima.add(c)); }
      v.o15 = num(d["O1.5"]);
      if (v.o15 === null && x) { v.o15 = x.o15; stima.add("o15"); }
      // quote del bookmaker dove ci sono (segno consigliato, over 1.5), altrimenti eque dalla probabilita'
      const book = {}, r = f || s;
      if (r && num(r["Q.Bet365"])) book[{ 1: "q1", X: "qx", 2: "q2" }[String(r.Segno).toUpperCase()]] = num(r["Q.Bet365"]);
      if (ov && num(ov["Q.O1.5"])) book.qo15 = num(ov["Q.O1.5"]);
      for (const [q, pk] of [["q1", "p1"], ["qx", "px"], ["q2", "p2"], ["qo15", "o15"]]) {
        if (book[q]) v[q] = book[q];
        else if (v[pk] !== null && v[pk] !== undefined) { v[q] = equa(v[pk]); stima.add(q); }
      }
      let pron = p ? daScelta(dellaVm(p.scelte)) : null;
      if (!pron) {
        const cand = [["1", "1X2", v.p1, v.q1, "q1"], ["X", "1X2", v.px, v.qx, "qx"], ["2", "1X2", v.p2, v.q2, "q2"], ["Over 1.5", "Over/Under", v.o15, v.qo15, "qo15"]].filter((c) => c[2] !== null && c[2] !== undefined);
        if (cand.length) {
          const m = cand.reduce((a, b) => (b[2] > a[2] ? b : a));
          // scelta per la multipla, come quelle della VM (1X2 con il nome della squadra, X per il pareggio). Non entra
          // nel pool. La quota calcolata non diventa quota della gamba: senza bookmaker resta da inserire.
          const selezione = m[0] === "1" ? d.Home : m[0] === "2" ? d.Away : m[0];
          const scelta = { sport: "Calcio", giorno: String(d.Date).slice(0, 10), quando: d.Date, partita: `${d.Home} - ${d.Away}`, lega: d.League,
            mercato: m[1], selezione, prob: m[2], quota: stima.has(m[4]) ? null : m[3], equa: m[3], fonti: ["Calcio: tutte le partite"] };
          pron = { sel: m[0], mercato: m[1], prob: m[2], quota: m[3], stimaQ: stima.has(m[4]), stima: true, scelta };
        }
      }
      const lega = d.League;
      return { quando: d.Date, giorno: String(d.Date).slice(0, 10), lega, partita: `${d.Home} - ${d.Away}`, ref: p?.ref || null, v, stima, pron, meteo: leggiMeteo(d), idCasa: d["Id casa"] || "",
        cl: { c: rigaClassifica(cl, "calcio", lega, d.Home, v.posC), o: rigaClassifica(cl, "calcio", lega, d.Away, v.posO) } };
    }).sort((a, b) => String(a.quando).localeCompare(String(b.quando)) || a.partita.localeCompare(b.partita));
  }
  const nome = { basket: "Basket", volley: "Pallavolo" }[sport];
  const bf = sport === "basket" ? indice(per("basket_favorite"), "home_team", "away_team", "date") : new Map();
  const lista = unisci(partite.filter((p) => p.sport === nome));
  if (sport === "volley") conTutteVolley(lista, per("volley_tutte"));
  return conAggiunte(sport, sections, lista.map((p) => {
    const [c, o] = squadre(p.partita), v = {}, stima = new Set(), m = p.modello;
    const vincenti = p.scelte.filter((s) => /testa a testa|vincente/i.test(s.mercato || ""));
    // la vincente: la scelta piu' probabile; la quota del bookmaker anche da un'altra fonte sulla stessa squadra
    const best = piuProbabile(vincenti);
    let vinc = daScelta(best);
    if (vinc && vinc.stimaQ) {
      const conQuota = vincenti.find((s) => s.quota && parole(s.selezione)[0] === parole(best.selezione)[0]);
      if (conQuota) Object.assign(vinc, { quota: conQuota.quota, stimaQ: false });
    }
    // pallavolo: probabilita' 1 e 2 del modello per ogni partita, quota del bookmaker o equa (calcolata, segnata)
    if (m) {
      v.p1 = m.p1; v.p2 = m.p2;
      for (const [q, pk] of [["q1", "p1"], ["q2", "p2"]]) {
        if (m[q]) v[q] = m[q];
        else if (v[pk] !== null) { v[q] = equa(v[pk]); stima.add(q); }
      }
      const lato = (sel) => (parole(sel)[0] === parole(c)[0] ? "1" : parole(sel)[0] === parole(o)[0] ? "2" : null);
      if (!vinc && v.p1 !== null && v.p2 !== null) {
        const k = v.p1 >= v.p2 ? "1" : "2";
        const sel = k === "1" ? c : o, real = stima.has(`q${k}`) ? null : v[`q${k}`];
        // scelta per la multipla (non entra nel pool: niente doppioni tra le sezioni d'accordo). Senza quota del
        // bookmaker la gamba resta "da inserire", come gli altri eventi senza quota.
        const scelta = { sport: "Pallavolo", giorno: p.giorno, quando: p.quando, partita: p.partita, lega: p.lega, mercato: "Testa a testa",
          selezione: sel, prob: v[`p${k}`], quota: real, equa: v[`q${k}`], fonti: ["Pallavolo: tutte le partite"] };
        vinc = { sel, mercato: "Vincente", prob: v[`p${k}`], quota: v[`q${k}`], stimaQ: stima.has(`q${k}`), scelta };
      } else if (vinc) {
        const k = lato(vinc.sel);
        if (k && vinc.stimaQ && m[`q${k}`]) Object.assign(vinc, { quota: m[`q${k}`], stimaQ: false });
        if (k && (vinc.prob === null || vinc.prob === undefined) && v[`p${k}`] !== null) vinc.prob = v[`p${k}`];
        if (k && (vinc.quota === null || vinc.quota === undefined) && !vuoto(v[`q${k}`])) Object.assign(vinc, { quota: v[`q${k}`], stimaQ: stima.has(`q${k}`) });
      }
    }
    if (vinc && (vinc.prob === null || vinc.prob === undefined) && vinc.quota) { vinc.prob = Math.round(10000 / vinc.quota) / 100; vinc.stimaP = true; }
    const ou = sport === "basket" ? daScelta(piuProbabile(p.scelte.filter((s) => /totale|over|under/i.test(s.mercato || "")))) : null;
    const b = bf.get(chiave(p.quando, c, o));
    v.tot = b ? num(b.total) : null;
    const pos0 = p.scelte.find((s) => s.posC !== null && s.posC !== undefined) || {};
    const lega = p.lega;
    return { quando: p.quando, giorno: p.giorno, lega, partita: p.partita, ref: p.ref, v, stima, vinc, ou,
      pron: sport === "volley" ? vinc : daScelta(dellaVm(p.scelte)),
      cl: { c: rigaClassifica(cl, sport, lega, c, pos0.posC ?? null), o: rigaClassifica(cl, sport, lega, o, pos0.posO ?? null) } };
  }).sort((a, b) => String(a.quando).localeCompare(String(b.quando)) || a.partita.localeCompare(b.partita)));
}
