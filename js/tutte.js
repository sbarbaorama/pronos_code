// "Tutte le partite" di uno sport: ogni partita con posizioni, xG, probabilita' 1X2 e over 1.5, quote e pronostico.
// I valori del modello della VM restano come sono; quelli che l'app calcola (1X2 dagli xG, quote eque) sono segnati come stime.

const num = (v) => { const s = String(v ?? "").trim().replace(",", "."); const n = Number(s); return s !== "" && Number.isFinite(n) ? n : null; };
const norm = (s) => String(s ?? "").trim().toLowerCase();
const chiave = (quando, casa, osp) => `${String(quando ?? "").slice(0, 10)}|${norm(casa)}|${norm(osp)}`;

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

const equa = (p) => (p > 0 ? Math.round(10000 / p) / 100 : null);

// Righe di una sezione come oggetti {colonna: valore}, per partita.
function indice(sec, casa = "Home", osp = "Away", data = "Date") {
  const m = new Map(), c = sec?.colonne || [];
  for (const r of sec?.righe || []) {
    const o = Object.fromEntries(c.map((k, i) => [k, r[i]]));
    m.set(chiave(o[data], o[casa], o[osp]), o);
  }
  return m;
}

// Colonne per sport: [campo, intestazione, tipo, campo della quota]. pct = probabilita' con la quota sotto; xg2 = xG casa e ospite.
export const COLONNE = {
  calcio: [["quando", "Data"], ["partita", "Partita"], ["pos", "Pos.", "pos"], ["xg", "xG", "xg2"],
    ["p1", "1", "pct", "q1"], ["px", "X", "pct", "qx"], ["p2", "2", "pct", "q2"], ["o15", "Over 1.5", "pct", "qo15"], ["pron", "Pronostico"]],
  basket: [["quando", "Data"], ["partita", "Partita"], ["pos", "Pos.", "pos"], ["pC", "Casa", "pct", "qC"], ["pO", "Ospite", "pct", "qO"],
    ["tot", "Punti tot.", "num"], ["pron", "Pronostico"]],
  volley: [["quando", "Data"], ["partita", "Partita"], ["pos", "Pos.", "pos"], ["pron", "Pronostico"], ["prob", "Prob.", "pct", "quota"]],
};

// Pronostico dell'app per la partita: la scelta piu' probabile del pool.
const pronDaPool = (p) => (p?.scelte?.[0] ? { sel: p.scelte[0].selezione, mercato: p.scelte[0].mercato, prob: p.scelte[0].prob } : null);

// sections = sezioni gia' con bandiere e posizioni; partite = partite(pool) dell'app.
// Torna [{quando, giorno, lega, partita, ref, v: {campo: valore}, stima: Set(campi calcolati), pron}].
export function tuttePartite(sport, sections, partite) {
  const per = (id) => sections.find((s) => s.id === id);
  const pool = new Map(partite.map((p) => { const [c, o] = String(p.partita).split(" - "); return [chiave(p.quando, c, o), p]; }));
  if (sport === "calcio") {
    const dati = per("calcio_dati");
    if (!dati) return [];
    const fav = indice(per("calcio_favorita")), seg = indice(per("calcio_segno1")), o15 = indice(per("calcio_over15"));
    return indice(dati).size ? [...indice(dati).entries()].map(([k, d]) => {
      const f = fav.get(k), s = seg.get(k), ov = o15.get(k), p = pool.get(k), v = {}, stima = new Set();
      v.posC = num(d["Pos. casa"]); v.posO = num(d["Pos. ospite"]);
      v.xgC = num(d["xG H"]); v.xgO = num(d["xG A"]);
      const modello = f ? [num(f["Ens 1%"]), num(f["Ens X%"]), num(f["Ens 2%"])] : s ? [num(s["1 %"]), num(s["X %"]), num(s["2 %"])] : null;
      const x = daXg(v.xgC, v.xgO);
      if (modello && modello.every((n) => n !== null)) [v.p1, v.px, v.p2] = modello;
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
      let pron = pronDaPool(p);
      if (!pron) {
        const cand = [["1", "1X2", v.p1], ["X", "1X2", v.px], ["2", "1X2", v.p2], ["Over 1.5", "Over/Under", v.o15]].filter((c) => c[2] !== null && c[2] !== undefined);
        if (cand.length) { const m = cand.reduce((a, b) => (b[2] > a[2] ? b : a)); pron = { sel: m[0], mercato: m[1], prob: m[2], stima: true }; }
      }
      return { quando: d.Date, giorno: String(d.Date).slice(0, 10), lega: d.League, partita: `${d.Home} - ${d.Away}`, ref: p?.ref || null, v, stima, pron };
    }).sort((a, b) => String(a.quando).localeCompare(String(b.quando)) || a.partita.localeCompare(b.partita)) : [];
  }
  const nome = { basket: "Basket", volley: "Pallavolo" }[sport];
  const bf = sport === "basket" ? indice(per("basket_favorite"), "home_team", "away_team", "date") : new Map();
  return partite.filter((p) => p.sport === nome).map((p) => {
    const [c, o] = String(p.partita).split(" - "), k = chiave(p.quando, c, o), r0 = p.scelte[0] || {}, v = {}, stima = new Set();
    v.posC = r0.posC ?? null; v.posO = r0.posO ?? null;
    const b = bf.get(k);
    if (b) {
      const fh = num(b.fair_home), fa = num(b.fair_away);
      if (fh && fa) { v.pC = Math.round(1000 / fh) / 10; v.pO = Math.round(1000 / fa) / 10; }
      v.tot = num(b.total);
      // quota del bookmaker dalla scelta del pool sulla stessa squadra, altrimenti equa
      for (const [q, pk, sq] of [["qC", "pC", c], ["qO", "pO", o]]) {
        const s = p.scelte.find((x) => /testa a testa|vincente/i.test(x.mercato || "") && norm(x.selezione) === norm(sq) && x.quota);
        if (s) v[q] = s.quota;
        else if (v[pk]) { v[q] = equa(v[pk]); stima.add(q); }
      }
    }
    v.prob = r0.prob ?? null;
    if (r0.quota) v.quota = r0.quota; else if (r0.prob) { v.quota = equa(r0.prob); stima.add("quota"); }
    return { quando: p.quando, giorno: p.giorno, lega: p.lega, partita: p.partita, ref: p.ref, v, stima, pron: pronDaPool(p) };
  });
}
