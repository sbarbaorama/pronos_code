// Vista "Tutte le partite" di uno sport: tabella su PC, schede sul telefono. I valori calcolati dall'app sono in corsivo matita.
import { $, esc, state, azioni, linkPartita, telefono, vuoto, fmtN, fmtPct, fmtQuando, plur, ICONE } from "./base.js";
import { filterRows, nomeGiorno, nomeLega } from "../model.js";
import { COLONNE } from "../tutte.js";

const SPORT_NOME = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo" };

// Riga per CSV e ricerca: valori grezzi, "≈" davanti a quelli calcolati.
const valori = (sport) => COLONNE[sport].flatMap(([k, l, t, q]) => t === "pct" ? [[k, `${l} %`], [q, `Q. ${l}`]] : t === "xg2" ? [["xgC", "xG casa"], ["xgO", "xG ospite"]] : t === "num" ? [[k, l]] : []);
export function sezioneTutte(sport, righe) {
  const cols = valori(sport);
  const colonne = ["Data", "Lega", "Partita", "Pos. casa", "Pos. ospite", ...cols.map(([, l]) => l), "Pronostico", "Mercato", "Prob. pronostico %"];
  const val = (r, k) => { const x = r.v[k]; return x === null || x === undefined ? "" : `${r.stima.has(k) ? "≈" : ""}${x}`; };
  return { id: `tutte_${sport}`, titolo: "Tutte le partite", sport, tutte: righe, colonne,
    righe: righe.map((r) => [r.quando, r.lega, r.partita, r.v.posC ?? "", r.v.posO ?? "", ...cols.map(([k]) => val(r, k)),
      r.pron ? `${r.pron.stima ? "≈" : ""}${r.pron.sel}` : "", r.pron?.mercato || "", r.pron?.prob ?? ""]) };
}

const posN = (n) => `<span class="pos-n ${n !== null && n !== undefined && n <= 4 ? "alta" : n >= 11 ? "bassa" : ""}">${n ?? "–"}</span>`;
const segna = (r, k, testo) => (r.stima.has(k) ? `<span class="stima" title="Calcolato dall'app">${testo}</span>` : testo);
const vuota = (x) => x === null || x === undefined;
function contenuto(r, [k, , t, q]) {
  if (t === "pos") return r.v.posC === null && r.v.posO === null ? "–" : `${posN(r.v.posC)} ${posN(r.v.posO)}`;
  if (t === "pct") return `${segna(r, k, fmtPct(r.v[k]))}<small>${segna(r, q, fmtN(r.v[q]))}</small>`;
  if (t === "xg2") return vuota(r.v.xgC) ? "–" : `${fmtN(r.v.xgC)} <small>–</small> ${fmtN(r.v.xgO)}`;
  if (t === "num") return vuota(r.v[k]) ? "–" : fmtN(r.v[k], 1);
  return "";
}
const cella = (r, c) => `<td class="num${c[2] === "pct" ? " pq" : ""}">${contenuto(r, c)}</td>`;
const pronostico = (r) => (r.pron ? `<span class="${r.pron.stima ? "stima" : ""}"${r.pron.stima ? ' title="Il più probabile secondo i numeri: non è una scelta della VM"' : ""}><b class="pick">${esc(r.pron.sel)}</b> <small>${esc(r.pron.mercato || "")}${r.pron.prob !== null && r.pron.prob !== undefined ? ` · ${fmtPct(r.pron.prob)}` : ""}</small></span>` : "–");
const partita = (r) => `${r.ref ? linkPartita(r.ref, r.partita, r.partita) : `<b>${esc(r.partita)}</b>`}<small>${ICONE[r.sport] || ""} ${esc(nomeLega(r.lega))}</small>`;

const valore = (r, k) => (k === "pos" ? r.v.posC : k === "xg" ? (vuota(r.v.xgC) ? null : r.v.xgC + r.v.xgO) : k === "pron" ? r.pron?.prob : k === "quando" ? r.quando : k === "partita" ? r.partita : r.v[k]);
function ordina(rows, { col, dir }) {
  if (!col) return rows;
  const s = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = valore(a.r, col), y = valore(b.r, col), vx = x === null || x === undefined, vy = y === null || y === undefined;
    if (vx || vy) return vx - vy || a.i - b.i;
    return s * (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "it")) || a.i - b.i;
  });
}

export function renderTutte(sec) {
  const box = $("v-sezione"), sport = sec.sport, cols = COLONNE[sport], giorni = state.feed?.giorni || [];
  const sort = state.sort[sec.id] || { col: "", dir: "asc" };
  const rows = ordina(filterRows(sec, { day: state.day, q: state.q }).map(({ i }) => ({ i, r: { ...sec.tutte[i], sport: SPORT_NOME[sport] } })), sort);
  const head = `<tr>${cols.map(([k, l, t]) => { const on = sort.col === k;
    return `<th class="${t && t !== "pos" ? "num" : ""}"${on ? ` aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}><button type="button" class="th" data-az="ordina-tutte" data-c="${k}" title="Ordina per ${esc(l)}"><span>${esc(l)}</span><span class="fr">${on ? (sort.dir === "asc" ? "▲" : "▼") : "⇅"}</span></button></th>`; }).join("")}</tr>`;
  const riga = ({ r }) => `<tr>${cols.map((c) => c[0] === "quando" ? `<td class="date">${esc(fmtQuando(r.quando))}</td>` : c[0] === "partita" ? `<td class="due">${partita(r)}</td>` : c[0] === "pron" ? `<td class="due">${pronostico(r)}</td>` : cella(r, c)).join("")}</tr>`;
  const scheda = ({ r }) => `<article class="sc tutte-sc"><div class="sc-c"><div class="sc-m"><span>${esc(fmtQuando(r.quando))}</span><span>${esc(nomeLega(r.lega))}</span></div>
    <h4>${r.ref ? linkPartita(r.ref, r.partita, r.partita) : esc(r.partita)}</h4><div>${pronostico(r)}</div>
    <div class="numeri">${cols.filter(([, , t]) => t).map((c) => `<div class="${c[2] === "pct" ? "pq" : ""}"><span>${esc(c[1])}</span><b>${contenuto(r, c)}</b></div>`).join("")}</div></div></article>`;
  const corpo = !rows.length ? vuoto(state.q ? `Nessuna partita con «${esc(state.q)}».` : "Nessuna partita in questo giorno.")
    : telefono() ? `<div class="schede">${rows.map(scheda).join("")}</div>`
    : `<div class="tabella-box"><table class="griglia tutte-tab"><thead>${head}</thead><tbody>${rows.map(riga).join("")}</tbody></table></div>`;
  box.dataset.sec = sec.id;
  box.className = `vista ${sport}`;
  box.innerHTML = `<div class="intestazione"><h2>Tutte le partite</h2><span class="conteggio">${plur(rows.length, "partita", "partite")}</span>
    <div class="chips">${[["", "Tutti"], ...giorni.map((g) => [g, nomeGiorno(g)])].map(([g, x]) => `<button type="button" class="chip ${state.day === g ? "on" : ""}" data-az="giorno" data-g="${g}">${x}</button>`).join("")}</div>
    <span class="grow"></span><button type="button" class="no-tel" data-az="csv">Esporta CSV</button></div>
    ${corpo}
    <p class="nota">Sotto ogni probabilità c'è la quota. <span class="stima">In corsivo, color matita</span>, i valori calcolati dall'app:${sport === "calcio" ? " 1, X, 2 dagli xG quando il modello della VM non li dà, e" : ""} le quote eque (100 / probabilità) dove manca quella del bookmaker. Il pronostico è la scelta più probabile dell'app; se la VM non ne ha date, è in corsivo e indica il segno o l'over più probabile secondo i numeri.</p>`;
}

azioni["ordina-tutte"] = (d) => {
  const id = state.sec, cur = state.sort[id] || { col: "", dir: "asc" }, primo = ["quando", "partita"].includes(d.c) ? "asc" : "desc";
  state.sort[id] = cur.col !== d.c ? { col: d.c, dir: primo } : cur.dir === primo ? { col: d.c, dir: primo === "asc" ? "desc" : "asc" } : { col: "", dir: "asc" };
  renderTutte(state.sections.find((s) => s.id === id));
};
