// Vista "Tutte le partite" di uno sport: tabella su PC, schede sul telefono. I valori calcolati dall'app sono in corsivo matita.
import { $, esc, state, azioni, linkPartita, telefono, vuoto, fmtN, fmtQuota, fmtPct, fmtQuando, quandoLive, plur, spunta, chipCoppe, quotaCalc } from "./base.js";
import { filterRows, nomeGiorno, nomeLega } from "../model.js";
import { colonneAggiunte } from "../tutte.js";
import { popColonne, extraDi, thExtra, tdExtra, valoreExtra, eExtra } from "./colonne.js";
import { applicaLarghezze, ico } from "./base.js";
import { corto, esteso } from "../meteo.js";
import { nomiPartita, loghi, fasciaSport, squadreDi as nomiSquadre } from "./squadre.js";
import { bottoneMenu, sezione, chipFase, vuotaFase, ordineGia } from "./sezione.js";
import { vaHtml, contoHtml } from "./segui.js";

// Colonne per sport: [campo, intestazione, tipo, campo della quota].
const COLONNE = {
  calcio: [["partita", "Partita"], ["cl", "Classifica", "cl"], ["xg", "xG", "xg"], ["p1", "1", "pct", "q1"], ["px", "X", "pct", "qx"],
    ["p2", "2", "pct", "q2"], ["o15", "O1.5", "pct", "qo15"], ["pron", "Pronostico", "pron"]],
  basket: [["partita", "Partita"], ["cl", "Classifica", "cl"], ["vinc", "Vincente", "pron"], ["ou", "Over/Under", "pron"], ["tot", "Punti tot.", "num"]],
  volley: [["partita", "Partita"], ["cl", "Classifica", "cl"], ["p1", "1", "pct", "q1"], ["p2", "2", "pct", "q2"], ["vinc", "Vincente", "pron"]],
};

const v0 = (x) => (x === null || x === undefined ? "" : x);
const conStima = (on, x) => (x === null || x === undefined || x === "" ? "" : `${on ? "≈" : ""}${x}`);

// Sezione per il menu, la ricerca e il CSV: righe di testo, "≈" davanti ai valori calcolati.
export function sezioneTutte(sport, righe) {
  const t = (r, k) => r.cl[k] || {};
  const pr = (p) => (p ? [`${p.stima ? "≈" : ""}${p.sel}`, p.mercato || "", conStima(p.stimaP, p.prob), conStima(p.stimaQ, p.quota)] : ["", "", "", ""]);
  const vp = (x) => (x.v !== undefined && x.v !== null ? `${x.v}-${x.p}` : "");
  const def = {
    calcio: [["Pos. casa", "Pt casa", "G casa", "Pos. ospite", "Pt ospite", "G ospite", "xG casa", "xG ospite", "Goal %", "Over 2.5 %", "1 %", "Q. 1", "X %", "Q. X", "2 %", "Q. 2", "Over 1.5 %", "Q. Over 1.5", "Pronostico", "Mercato", "Prob. %", "Quota", "Meteo"],
      (r) => [t(r, "c").pos ?? r.v.posC, t(r, "c").pt, t(r, "c").g, t(r, "o").pos ?? r.v.posO, t(r, "o").pt, t(r, "o").g, r.v.xgC, r.v.xgO, r.v.gg, r.v.o25,
        ...["p1", "q1", "px", "qx", "p2", "q2", "o15", "qo15"].map((k) => conStima(r.stima.has(k), r.v[k])), ...pr(r.pron), r.meteo && !r.meteo.manca ? esteso(r.meteo) : ""]],
    basket: [["Pos. casa", "V-P casa", "In casa", "Pos. ospite", "V-P ospite", "Fuori casa", "Vincente", "Prob. vincente %", "Quota vincente", "Over/Under", "Prob. over/under %", "Quota over/under", "Punti tot."],
      (r) => [t(r, "c").pos, vp(t(r, "c")), t(r, "c").casa, t(r, "o").pos, vp(t(r, "o")), t(r, "o").fuori,
        ...pr(r.vinc).filter((_, i) => i !== 1), ...pr(r.ou).filter((_, i) => i !== 1), r.v.tot]],
    volley: [["Pos. casa", "Pt casa", "G casa", "Pos. ospite", "Pt ospite", "G ospite", "1 %", "Q. 1", "2 %", "Q. 2", "Vincente", "Prob. %", "Quota"],
      (r) => [t(r, "c").pos, t(r, "c").pt, t(r, "c").g, t(r, "o").pos, t(r, "o").pt, t(r, "o").g,
        ...["p1", "q1", "p2", "q2"].map((k) => conStima(r.stima.has(k), r.v[k])), ...pr(r.vinc).filter((_, i) => i !== 1)]],
  }[sport];
  const aggiunte = colonneAggiunte(sport);
  return { id: `tutte_${sport}`, titolo: "Tutte le partite", sport, tutte: righe, aggiunte, colonne: ["Data", "Lega", "Partita", ...def[0], ...aggiunte],
    righe: righe.map((r) => [r.quando, r.lega, r.partita, ...def[1](r), ...aggiunte.map((c) => r.extra?.[c])].map(v0)) };
}

// Meteo previsto (solo calcio): riga corta sotto la partita, con l'avviso se le condizioni sono pesanti; per esteso nella scheda.
export const icoMeteo = (m) => (m.cielo ? ico(`m-${m.cielo.icona}`, m.cielo.testo) : "");
const avvisoMeteo = (m) => (m.avviso ? ` <span class="meteo-avv">${esc(m.avviso)}</span>` : "");
const meteoRiga = (m) => (m && !m.manca ? `<small class="meteo" title="${esc(`${m.citta}: ${esteso(m)}${m.avviso ? ` (${m.avviso})` : ""}`)}">${icoMeteo(m)} ${esc(corto(m))}${avvisoMeteo(m)}</small>` : "");
const meteoScheda = (m) => (m === undefined ? "" : m === null ? '<p class="nota">Non ancora disponibile: arriva con il prossimo aggiornamento della VM.</p>'
  : m.manca ? '<p class="nota">Manca la città della partita. <button type="button" class="lk" data-az="vai-meteo">Sceglila nella sezione Meteo</button></p>'
  : `<p class="meteo-sc">${icoMeteo(m)} ${esc(esteso(m))}${avvisoMeteo(m)}</p><p class="nota">${esc(m.citta)}${m.ora ? `, previsione delle ${esc(m.ora.slice(11))} del ${esc(m.ora.slice(8, 10))}/${esc(m.ora.slice(5, 7))}` : ""}. Dati <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0). Non cambia i pronostici.</p>`);

// Chiave della scheda della partita: quella del pool se la partita ha pronostici, altrimenti una propria.
export const chiaveTutte = (r) => r.ref || `tutte|${r.giorno}|${r.partita}`;
export const rigaTutte = (ref) => {
  for (const sec of [...state.sections, ...state.iniziate]) if (sec.tutte) { const r = sec.tutte.find((x) => chiaveTutte(x) === ref); if (r) return { sec, r }; }
  return null;
};
// Per la scheda della partita: i pronostici di "Tutte le partite" (con la casella della multipla) e i numeri del modello.
export function datiTutte(ref) {
  const t = rigaTutte(ref);
  if (!t) return null;
  const { sec: { sport }, r } = t, cols = COLONNE[sport], numerici = cols.filter((c) => ["pct", "xg", "num"].includes(c[2]) && haNumero(r, c));
  return { r, sport, meteo: meteoScheda(r.meteo), pron: cols.filter(([k, , t2]) => t2 === "pron" && r[k]).map((c) => `<div class="tutte-pron"><span class="et">${esc(c[1])}</span>${contenuto(sport, r, c)}</div>`).join(""),
    numeri: numerici.length ? `<div class="numeri">${numerici.map((c) => `<div class="${classeTd(c[2])}"><span>${etichetta(r, c)}</span><b>${contenuto(sport, r, c)}</b></div>`).join("")}</div>` : "",
    cl: `<div class="tutte-cl">${contenuto(sport, r, ["cl", "", "cl"], true)}</div>` };
}

const posN = (n) => `<span class="pos-n ${n !== null && n !== undefined && n <= 4 ? "alta" : n >= 11 ? "bassa" : ""}">${n ?? "–"}</span>`;
const segna = (on, testo) => (on ? `<span class="stima" title="Calcolato dall'app">${testo}</span>` : testo);
// quota calcolata (100 / probabilita'): "≈" e la sigla "calc.", perche' non si scambi per una quota del bookmaker
const segnaQ = (on, testo) => (on ? quotaCalc(testo) : testo);
const vuota = (x) => x === null || x === undefined;

// Una riga di classifica per squadra: posizione e, secondo lo sport, punti e partite o vinte-perse in casa / fuori.
function lineaCl(sport, x, lato, nome = "") {
  const n = nome ? `<span class="cl-nome">${esc(nome)}</span>` : "";
  if (!x) return `<div class="cl-l" title="Squadra non trovata nelle classifiche">${n}${posN(null)} <small>n.d.</small></div>`;
  const forma = x.forma ? ` title="Forma: ${esc(x.forma)}"` : "";
  if (sport === "basket") return `<div class="cl-l"${forma}>${n}${posN(x.pos)} <b>${x.v ?? "–"}-${x.p ?? "–"}</b> <small>${lato === "c" ? `casa ${esc(x.casa || "–")}` : `fuori ${esc(x.fuori || "–")}`}</small></div>`;
  return `<div class="cl-l"${forma}>${n}${posN(x.pos)} <b>${x.pt ?? "–"}</b><small> pt · ${x.g ?? "–"} g</small></div>`;
}
const squadreDi = (r) => nomiSquadre(r.partita);
// Etichetta di una cifra sulla scheda del telefono: "1" e "2" con il nome della squadra, cosi' non si confondono.
function etichetta(r, [k, l]) {
  const [c, o] = squadreDi(r), nome = { p1: c, p2: o }[k];
  return nome ? `${esc(l)} <i class="et-sq">${esc(nome)}</i>` : esc(l);
}
const haNumero = (r, [k, , t, q]) => (t === "xg" ? !vuota(r.v.xgC) : !vuota(r.v[k]) || (q && !vuota(r.v[q])));
const sceltaTutte = (p, sport, r) => ({ sport, partita: r.partita, quando: r.quando, mercato: p.mercato || "", selezione: p.sel });
function pronHtml(p, sport, r) {
  if (!p) return "–";
  const chk = p.scelta ? spunta(p.scelta) : "";
  const dati = [p.mercato && !/testa a testa|vincente/i.test(p.mercato) ? esc(p.mercato) : "", vuota(p.prob) ? "" : segna(p.stimaP || p.stima, fmtPct(p.prob)), vuota(p.quota) ? "" : segnaQ(p.stimaQ, fmtQuota(p.quota))].filter(Boolean).join(" · ");
  return `<div class="pron-t">${chk ? `<label class="pron-chk">${chk}</label>` : ""}<span class="${p.stima ? "stima" : ""}"${p.stima ? ' title="Il più probabile secondo i numeri: non è una scelta della VM"' : ""}><b class="pick">${esc(p.sel)}</b><small>${dati}</small>${vaHtml(sceltaTutte(p, sport, r))}</span></div>`;
}
function contenuto(sport, r, [k, , t, q], conNomi = false) {
  if (t === "cl") { const [c, o] = conNomi ? squadreDi(r) : ["", ""]; return `${lineaCl(sport, r.cl.c, "c", c)}${lineaCl(sport, r.cl.o, "o", o)}`; }
  if (t === "pct") return `${segna(r.stima.has(k), fmtPct(r.v[k]))}<small>${vuota(r.v[q]) ? "–" : segnaQ(r.stima.has(q), fmtQuota(r.v[q]))}</small>`;
  if (t === "xg") return vuota(r.v.xgC) ? "–" : `${fmtN(r.v.xgC)} <span class="in">–</span> ${fmtN(r.v.xgO)}<small>${[vuota(r.v.gg) ? "" : `Goal ${fmtPct(r.v.gg)}`, vuota(r.v.o25) ? "" : `O2.5 ${fmtPct(r.v.o25)}`].filter(Boolean).join(" · ")}</small>`;
  if (t === "num") return vuota(r.v[k]) ? "–" : fmtN(r.v[k], 1);
  if (t === "pron") return pronHtml(r[k], sport, r);
  return "";
}
const partita = (sport, r) => nomiPartita({ ...r, sport }, `<small>${quandoLive({ ...r, sport })} · ${esc(nomeLega(r.lega))}</small>${meteoRiga(r.meteo)}`, chiaveTutte(r));
const classeTd = (t) => (t === "pct" ? "num pq" : t === "xg" ? "num xg" : t === "num" ? "num" : t === "cl" ? "cl" : t === "pron" ? "pron" : "due");

const valore = (r, k) => ({ partita: r.quando, cl: r.cl.c?.pos ?? r.v.posC, xg: vuota(r.v.xgC) ? null : r.v.xgC + r.v.xgO, pron: r.pron?.prob, vinc: r.vinc?.prob, ou: r.ou?.prob }[k] ?? r.v[k]);
function ordina(sec, rows, { col, dir }) {
  if (!col) return rows;
  const s = dir === "desc" ? -1 : 1, val = (row) => (eExtra(col) ? valoreExtra(sec, sec.righe[row.i], col) : valore(row.r, col));
  return [...rows].sort((a, b) => {
    const x = val(a), y = val(b), vx = vuota(x), vy = vuota(y);
    if (vx || vy) return vx - vy || a.i - b.i;
    return s * (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "it")) || a.i - b.i;
  });
}

export function renderTutte(sec) {
  const box = $("v-sezione"), sport = sec.sport, cols = COLONNE[sport], giorni = state.feed?.giorni || [];
  const sort = state.sort[sec.id] || { col: "", dir: "asc" };
  const extra = extraDi(sec), popAperto = $("colonne")?.open;
  const rows = ordina(sec, filterRows(sec, { day: state.day, q: state.q, senzaCoppe: state.senzaCoppe }).map(({ i }) => ({ i, r: sec.tutte[i] })), sort);
  if (state.fase && !sort.col) rows.sort((a, b) => ordineGia({ ...a.r, sport }, { ...b.r, sport }));
  const head = `<tr>${cols.map(([k, l, t]) => { const on = sort.col === k;
    return `<th class="${t === "pct" || t === "num" || t === "xg" ? "num" : ""}"${on ? ` aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}><button type="button" class="th" data-az="ordina-tutte" data-c="${k}" title="Ordina per ${esc(l)}"><span>${esc(l)}</span><span class="fr">${on ? (sort.dir === "asc" ? "▲" : "▼") : "⇅"}</span></button></th>`; }).join("")}${extra.map((c) => thExtra(sec, c, sort, "ordina-tutte")).join("")}</tr>`;
  const riga = ({ r, i }) => `<tr>${cols.map((c) => `<td class="${classeTd(c[2])}">${c[0] === "partita" ? partita(sport, r) : contenuto(sport, r, c)}</td>`).join("")}${extra.map((c) => tdExtra(sec, sec.righe[i], c)).join("")}</tr>`;
  const numerici = cols.filter(([, , t]) => ["pct", "xg", "num"].includes(t));
  // telefono: riga corta (ora, campionato, partita, il pronostico principale); il resto nella scheda della partita
  const princ = cols.find(([, , t]) => t === "pron");
  const scheda = ({ r }) => `<article class="sc tutte-sc riga-p">${loghi({ ...r, sport })}<div class="sc-c"><div class="sc-m"><span>${quandoLive({ ...r, sport })}</span><span class="tronca">${esc(nomeLega(r.lega))}</span></div>
    <div class="sc-p">${linkPartita(chiaveTutte(r), r.partita, r.partita)}</div>${meteoRiga(r.meteo)}
    ${princ && r[princ[0]] ? `<div class="tutte-pron">${contenuto(sport, r, princ)}</div>` : ""}</div></article>`;
  const corpo = !rows.length ? vuoto(state.q ? `Nessuna partita con «${esc(state.q)}».` : state.senzaCoppe ? 'Ci sono solo partite di coppa. <button type="button" class="lk" data-az="coppe">Mostra anche le coppe</button>' : vuotaFase(sec) || "Nessuna partita in questo giorno.")
    : telefono() ? `<div class="schede">${rows.map(scheda).join("")}</div>`
    : `<div class="tabella-box"><table class="griglia tutte-tab tutte-${sport}" data-tab="${esc(sec.id)}"><thead>${head}</thead><tbody>${rows.map(riga).join("")}</tbody></table></div>`;
  box.dataset.sec = sec.id;
  box.className = `vista ${sport}`;
  const note = {
    calcio: "Sotto ogni probabilità c'è la quota; sotto gli xG, la probabilità di Goal e di Over 2.5. In classifica: posizione, punti e partite giocate (passa sopra per la forma). Sotto la partita, il meteo previsto durante il gioco: temperatura, probabilità di pioggia e vento (dati Open-Meteo); non cambia i pronostici.",
    basket: "In classifica: posizione, vinte-perse e il record in casa (per chi gioca in casa) o fuori (per l'ospite).",
    volley: "Sotto ogni probabilità del modello (1 = casa, 2 = ospite) c'è la quota. In classifica: posizione, punti e partite giocate.",
  }[sport] + (sec.aggiunte.length && !telefono() ? ` Con «Colonne» si aggiungono ${sport === "basket" ? "handicap, punti squadra e linee alternative, stimati dai modelli" : "handicap, risultati e totale dei set, stimati dall'app, e le quote basse"}.` : "");
  box.innerHTML = `${fasciaSport(sport, plur(sec.tutte.length, "partita in programma", "partite in programma"))}<div class="intestazione"><h2>Tutte le partite</h2><span class="conteggio">${plur(rows.length, "partita", "partite")}</span>
    <div class="chips">${[["", "Tutti"], ...giorni.map((g) => [g, nomeGiorno(g)])].map(([g, x]) => `<button type="button" class="chip ${state.day === g ? "on" : ""}" data-az="giorno" data-g="${g}">${x}</button>`).join("")}</div>${chipCoppe(sec)}${chipFase(sec)}
    <span class="grow"></span>${bottoneMenu()}${popColonne(sec)}<button type="button" class="no-tel" data-az="csv">Esporta CSV</button></div>
    ${state.fase && princ ? contoHtml(rows.filter(({ r }) => r[princ[0]]).map(({ r }) => sceltaTutte(r[princ[0]], sport, r))) : ""}${corpo}
    <p class="nota">${note} <span class="stima">In corsivo, color matita</span>, i valori calcolati dall'app:${sport === "calcio" ? " 1, X, 2 dagli xG quando il modello della VM non li dà, e" : ""} le quote eque (100 / probabilità, come <span class="stima q-calc">≈1,33<abbr class="calc">calc.</abbr></span>) dove manca quella del bookmaker${sport === "volley" ? ", e la probabilità ricavata dalla quota dove il modello non la dà" : ""}. ${sport === "calcio" ? "Il pronostico è la scelta più probabile dell'app; se la VM non ne ha date, è in corsivo e indica il segno o l'over più probabile secondo i numeri." : "Una riga per partita, anche quando la stessa partita arriva da più fonti."} La casella accanto al pronostico lo aggiunge alla multipla${sport !== "basket" ? " (senza quota del bookmaker la quota resta da inserire)" : ""}.</p>`;
  if (popAperto && $("colonne")) $("colonne").open = true;
  applicaLarghezze(box.querySelector("table[data-tab]"));
}

azioni["ordina-tutte"] = (d) => {
  const id = state.sec, cur = state.sort[id] || { col: "", dir: "asc" }, primo = d.c === "partita" || d.c === "cl" ? "asc" : "desc";
  state.sort[id] = cur.col !== d.c ? { col: d.c, dir: primo } : cur.dir === primo ? { col: d.c, dir: primo === "asc" ? "desc" : "asc" } : { col: "", dir: "asc" };
  renderTutte(sezione());
};
