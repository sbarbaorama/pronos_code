// Una voce alla volta ("Over 2.5", "Multigol 1-3", "Goal", "Over 9.5 corner"): tutte le partite di calcio con la loro probabilita', divise
// in fasce, le piu' probabili segnate TOP, e quante volte ogni fascia e' uscita finora (storico della VM).
import { righe, num, chiave, SQUADRA, COMBO, CARTELLINI, altraQuota, COLONNE_SQUADRA, COLONNE_COMBO } from "./mercati.js";
import { quoteAltre } from "./dati.js";

const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
// sel = selezione uguale per tutte le partite; selDi(d) dove cambia (favorita 1 o 2): allora sel e' il titolo.
const voce = (nome, mercato, sel, p, q = () => null, selDi = () => sel) => ({ nome, mercato, sel, p, q, selDi });
const lati = (linee, fai) => ["Over", "Under"].flatMap((lato) => linee.map((l) => fai(lato, l)));
const complementare = (lato, x) => (x === null ? null : lato === "Over" ? x : 100 - x);
const goal = (d) => num(d["GG %"]);
const attesi = (d) => { const c = num(d["xG H"]), o = num(d["xG A"]); return c === null || o === null ? "" : r1(c + o); };
const dato = (c) => (d) => d[c] ?? "";
const GOL = [["Gol attesi", attesi], ["xG casa", dato("xG H")], ["xG ospite", dato("xG A")], ["Gol casa", dato("gph")], ["Gol ospite", dato("gpa")]];
const linea = (l) => [`Prob. ${l[0]}${l.slice(1)} %`, (d) => { const x = complementare(l[0] === "O" ? "Over" : "Under", num(d[`O${l.slice(1)}`])); return x === null ? "" : r1(x); }];

// Over di una linea dei corner: la VM pubblica 8.5, 9.5 e 10.5, le altre si ricavano dalla piu' vicina (cornerDa; errore entro 0,1 punti
// sulle 114 partite del 30/12/2026).
function overDaVm(d, l) {
  const v = num(d[`Prob. O${l} %`]);
  if (v !== null) return v;
  const vicina = l < 9 ? "8.5" : "10.5", p = num(d[`Prob. O${vicina} %`]);
  return p === null ? null : cornerDa(Number(vicina), p)(Number(l));
}
const LINEE_CARTELLINI = [...["2.5", "3.5", "4.5", "5.5"].map((l) => ["Over", l]), ...["3.5", "4.5", "5.5", "6.5"].map((l) => ["Under", l])];
const LINEE_CORNER = { Over: ["4.5", "5.5", "6.5", "7.5", "8.5", "9.5", "10.5", "11.5"], Under: ["7.5", "8.5", "9.5", "10.5", "11.5", "12.5", "13.5"] };

// Per sezione: il nome del pulsante con le scelte dell'app, gli eventuali filtri su un lato, le voci, le altre colonne (accese di partenza
// quelle in "accese") e il dato scritto anche sul telefono.
export const VOCI = {
  calcio_ou: { scelte: "Over e under", filtri: ["Over", "Under"], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "Gol casa", "Gol ospite"],
    voci: lati(["1.5", "2.5", "3.5"], (lato, l) => voce(`${lato} ${l}`, "Over/Under", `${lato} ${l}`, (d) => complementare(lato, num(d[`O${l}`])), (d) => num(d[`Q.${lato[0]}${l}`]))),
    altre: [...GOL, ...["O1.5", "O2.5", "O3.5", "U1.5", "U2.5", "U3.5"].map(linea), ["Pl_H", dato("Pl_H")], ["Pl_A", dato("Pl_A")]] },
  calcio_multigol: { scelte: "Il migliore", filtri: [], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "Gol casa", "Gol ospite"],
    voci: ["0-2", "1-3", "2-4", "3-5", "1-4", "2-5"].map((l) => voce(l, "Multigol", `Multigol ${l}`, (d) => num(d[`Prob. ${l} %`]))),
    altre: [...GOL, ...["0-2", "1-3", "2-4", "3-5", "1-4", "2-5"].map((l) => [`Prob. ${l} %`, dato(`Prob. ${l} %`)])] },
  calcio_goal: { scelte: "Goal e No Goal", filtri: [], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "xG casa", "xG ospite"],
    voci: [voce("Goal", "Goal/No Goal", "Goal", goal, (d) => num(d["Q.GG"])), voce("No Goal", "Goal/No Goal", "No Goal", (d) => complementare("Under", goal(d)), (d) => num(d["Q.NG"]))],
    altre: [...GOL, ["Pl_H", dato("Pl_H")], ["Pl_A", dato("Pl_A")]] },
  calcio_corner: { scelte: "Over e under", perLato: true, top: 75, filtri: [], sotto: "Corner attesi", accese: ["Corner attesi", "Corner fatti casa", "Corner fatti ospite"],
    voci: Object.entries(LINEE_CORNER).flatMap(([lato, ll]) => ll.map((l) => voce(`${lato} ${l}`, "Corner", `${lato} ${l} corner`, (d) => complementare(lato, overDaVm(d, l)), (d) => quoteAltre(d["Q.altre"])[`${lato} ${l} corner`] ?? null))),
    altre: ["Corner attesi", "Linea book", "Corner fatti casa", "Corner subiti casa", "Corner fatti ospite", "Corner subiti ospite"].map((c) => [c, dato(c)]) },
  [CARTELLINI]: { scelte: "Over e under", top: 75, filtri: [], sotto: "Cartellini attesi", accese: ["Quota equa", "Cartellini attesi", "Arbitro", "Media arbitro", "Gare arbitro"],
    voci: LINEE_CARTELLINI.map(([lato, l]) => voce(`${lato} ${l}`, "Cartellini", `${lato} ${l} cartellini`, (d) => complementare(lato, num(d[`Prob. O${l} %`])), (d) => num(d[`Quota ${lato[0]}${l}`]))),
    altre: ["Cartellini attesi", "Arbitro", "Media arbitro", "Gare arbitro", "Presi casa", "Provocati casa", "Presi ospite", "Provocati ospite", "Media campionato", "Altre quote"].map((c) => [c, dato(c)]) },
  [SQUADRA]: { scelte: "La più probabile", filtri: [], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "xG casa", "xG ospite"],
    voci: ["Casa segna", "Ospite segna", "Casa over 1.5", "Ospite over 1.5"].map((s, i) => voce(s, "Squadra segna", s, (d) => num(d[COLONNE_SQUADRA[i]]), (d) => quoteAltre(d["Q.altre"])[s] ?? null)),
    altre: [...GOL, ...COLONNE_SQUADRA.map((c) => [c, dato(c)])] },
  [COMBO]: { scelte: "Favorita o X + Over 1.5", filtri: [], sotto: "Gol attesi", accese: ["Quota equa", "Gol attesi", "xG casa", "xG ospite"],
    voci: [["Favorita + Over 1.5", "Combo", (d) => `${d.Segno} + Over 1.5`], ["Favorita di 2+ gol", "Handicap gol", (d) => `${d.Segno} vince di 2+`], ["Rimborso se pari", "Rimborso se pari", (d) => `${d.Segno} rimborso se pari`]]
      .map(([s, m, sel], i) => voce(s, m, s, (d) => num(d[COLONNE_COMBO[i + 1]]), (d) => quoteAltre(d["Q.altre"])[sel(d)] ?? null, sel)),
    altre: [...GOL, ...COLONNE_COMBO.map((c) => [c, dato(c)])] },
};
export const voceDi = (id, nome) => VOCI[id]?.voci.find((v) => v.nome === nome) || null;

export const FASCE = [[65, "Dal 65% in su"], [50, "Dal 50 al 65%"], [0, "Sotto il 50%"]];
export const fasciaDi = (p) => FASCE.findIndex(([min]) => p >= min);

// Cartellini: la quota di un altro bookmaker per la linea scelta, {quota, libro}; serve solo dove manca quella Bet365.
export const altraDellaLinea = (sec, riga) => { const [, lato, l] = /^(Over|Under) (\d+\.5) cartellini$/.exec(sec.linea ?? "") || []; return lato ? altraQuota(riga[sec.colonne.indexOf("Altre quote")], lato, l) : null; };

const PROPRIE = ["calcio_multigol", "calcio_corner", CARTELLINI, SQUADRA, COMBO];
// La sezione sec con tutte le partite sulla voce scelta, dalla piu' probabile. dati = calcio_dati; le sezioni in PROPRIE hanno gia' una riga per partita.
export function sezioneVoce(sec, dati, nome) {
  const v = voceDi(sec?.id, nome);
  if (!v || !dati) return sec;
  const def = VOCI[sec.id], base = PROPRIE.includes(sec.id) ? sec : dati, per = new Map();
  if (base !== dati) for (const d of righe(dati)) per.set(chiave(d.Date, d.Home, d.Away), d);
  const pos = ["Pos. casa", "Pos. ospite"].filter((c) => base.colonne.includes(c));
  const out = [];
  for (const x of righe(base)) {
    const d = { ...per.get(chiave(x.Date, x.Home, x.Away)), ...x }, p0 = v.p(d);
    if (p0 === null) continue;
    const p = r1(p0), q = v.q(d);
    out.push([d.Date, d.League, d.Home, d.Away, v.selDi(d), p, q > 1 ? q : "", p > 0 ? r2(100 / p) : "", ...def.altre.map(([, f]) => f(d)), ...pos.map((c) => d[c] ?? "")]);
  }
  out.sort((a, b) => b[5] - a[5]);
  return { ...sec, titolo: v.sel, linea: v.sel, mercato: v.mercato, html: null, righe: out,
    colonne: ["Date", "League", "Home", "Away", "Scelta", "Prob %", "Quota", "Quota equa", ...def.altre.map(([c]) => c), ...pos], ...(base.giorniInCorso ? { giorniInCorso: base.giorniInCorso } : {}) };
}

// La probabilita' minima per l'etichetta TOP: il quinto piu' alto, mai sotto il 50%; null = nessun TOP. Dove sulle 357 partite chiuse di
// dicembre 2026 il quinto piu' alto non usciva piu' delle altre (Over 1.5: 80% contro 82; Multigol 2-4: 58 contro 61) l'etichetta non c'e'.
export const SENZA_TOP = ["Over 1.5", "Multigol 2-4"];
// Una sezione con "top" (corner e cartellini) ha la stessa soglia in ogni linea, quella di partenza finche' non la si cambia a mano: quasi tutte le partite nell'Over 4.5, sempre meno salendo.
// La soglia scritta a mano: un numero da 1 a 99 (anche con la virgola), altrimenti quella di partenza.
export function sogliaScritta(testo, partenza) {
  const n = num(String(testo ?? "").replace("%", "").replace(",", ".").trim());
  return n === null ? partenza : Math.min(99, Math.max(1, r1(n)));
}
export function sogliaTop(sel, prob, fissa = null) {
  if (fissa) return fissa;
  const n = Math.round(prob.length / 5);
  if (SENZA_TOP.includes(sel) || !n) return null;
  const s = [...prob].sort((a, b) => b - a)[n - 1];
  return Math.max(s, 50);
}

// Le linee dei corner e i multigol 1-4 e 2-5 la VM non li registra, ma si ricavano da quello che registra della stessa partita.
// Corner: la VM salva una linea lontana con la sua probabilita' ("Over 6.5 corner", 84%) presa da una binomiale negativa: trovata la media
// che la da', le altre linee vengono da li'. DISPERSIONE e' quella della VM (32,6-36,5 a dicembre 2026): sulle 169 partite del 29/12/2026
// l'errore e' al massimo 0,2 punti.
const DISPERSIONE = 34;
function overCorner(media, linea) {
  const q = DISPERSIONE / (DISPERSIONE + media);
  let p = q ** DISPERSIONE, sotto = p;
  for (let k = 1; k < linea; k++) sotto += p *= ((k - 1 + DISPERSIONE) / k) * (1 - q);
  return 100 * (1 - sotto);
}
export function cornerDa(linea, over) {
  let a = 0.5, b = 40;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (overCorner(m, linea) < over) a = m; else b = m; }
  return (l) => overCorner(a, l);
}
// Multigol: 1-4 = 1-3 piu' i 4 gol, 2-5 = 2-4 piu' i 5 gol; 4 e 5 gol si ottengono togliendo gli altri dalle fasce e dagli Under salvati.
// null se manca un dato o se gli Under vengono da un altro calcolo (Under 2.5 diverso dal Multigol 0-2).
export function multigolDa(p) {
  const v = ["mg02", "mg13", "mg24", "mg35", "under15", "under25", "under35"].map((k) => p[k]);
  if (v.some((x) => typeof x !== "number") || Math.abs(p.mg02 - p.under25) > 0.15) return null;
  const due = p.under25 - p.under15, tre = p.under35 - p.under25, quattro = p.mg24 - due - tre, cinque = p.mg35 - tre - quattro;
  return { "1-4": p.mg13 + quattro, "2-5": p.mg24 + cinque };
}

// Dai mesi dello storico: { "Over 2.5": [[partite chiuse, uscite], ...una per fascia] }. Le scelte "under" e "multigol" sono la copia di
// una delle linee, che sono gia' registrate una per una.
const COPIE = ["under", "multigol"];
// i tipi della VM che nell'app hanno il nome del pulsante; combo_dc non ha fasce (e' la vista iniziale)
const PER_TIPO = { segna_c: "Casa segna", segna_o: "Ospite segna", segna2_c: "Casa over 1.5", segna2_o: "Ospite over 1.5", combo_fav: "Favorita + Over 1.5", handicap_gol: "Favorita di 2+ gol", rimborso: "Rimborso se pari" };
export function esitiFasce(mesi) {
  const out = {};
  const conta = (sel, p, uscita) => { const f = (out[sel] ??= FASCE.map(() => [0, 0]))[fasciaDi(p)]; f[0]++; f[1] += uscita ? 1 : 0; };
  for (const m of mesi) for (const r of m?.righe || []) {
    if (r[0] !== "mercati" || r[2] !== "Calcio") continue;
    const chiuse = (r[7] || []).filter(([, , , p, , esito]) => p > 0 && (esito === 0 || esito === 1));
    for (const [tipo, mercato, sel, p, , esito] of chiuse) {
      if (["Over/Under", "Multigol", "Goal/No Goal", "Cartellini"].includes(mercato) && !COPIE.includes(tipo)) conta(sel, p, esito);
      else if (PER_TIPO[tipo]) conta(PER_TIPO[tipo], p, esito);
    }
    const mg = multigolDa(Object.fromEntries(chiuse.map(([tipo, , , p]) => [tipo, p])));
    const gol = /^(\d+)-(\d+)/.exec(chiuse.find(([tipo]) => tipo === "mg02")?.[6] ?? "");
    if (mg && gol) for (const [k, p] of Object.entries(mg)) { const n = Number(gol[1]) + Number(gol[2]), [da, a] = k.split("-").map(Number); conta(`Multigol ${k}`, r1(p), n >= da && n <= a); }
    // una linea per partita: la prima registrata (l'altra darebbe la stessa media)
    const c = chiuse.find(([, mercato]) => mercato === "Corner"), l = /^(Over|Under) (\d+\.5) corner$/.exec(c?.[2] ?? ""), n = parseInt(c?.[6], 10);
    if (l && Number.isFinite(n)) {
      const over = cornerDa(Number(l[2]), l[1] === "Over" ? c[3] : 100 - c[3]);
      for (const x of LINEE_CORNER.Over) conta(`Over ${x} corner`, r1(over(Number(x))), n > x);
      for (const x of LINEE_CORNER.Under) conta(`Under ${x} corner`, r1(100 - over(Number(x))), n < x);
    }
  }
  return out;
}
