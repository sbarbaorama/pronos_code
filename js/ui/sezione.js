// Una sezione di pronostici: tabella su PC, schede su telefono.
import { $, esc, state, save, maniglia, applicaLarghezze, azzeraLarghezze, haLarghezze, repo, azioni, cambi, disegna, warn, spunta, segni, linkPartita, cardScelta, inMultipla, telefono, vuoto, scheletro, scarica, fmtN, fmtQuando, plur } from "./base.js";
import { filterRows, sortRows, formatCell, label, toggleHidden, defaultHidden, sortOptions, notaSezione, nomeGiorno, legaDi } from "../model.js";
import { sceltaDaRiga, gambaDa, csvExcel } from "../builder.js";
import { toggleLeg, sameLeg } from "../slip.js";
import { messaggioErrore } from "../repo.js";
import { badgeEsito, inviaRichiesta } from "./multipla.js";

const NASCOSTE = ["scelte", "calcio_dati"];
export const lista = () => state.sections.filter((s) => !NASCOSTE.includes(s.id) && !s.id.startsWith("classifiche"));
export const sezione = () => lista().find((s) => s.id === state.sec) || lista().find((s) => s.righe.length) || lista()[0] || null;

// Gambe di una bolletta della VM, con orario e, se la stessa scelta e' nel pool, probabilita', sport e lega.
const gambeBolletta = (sec, i) => [sec.gambe[i]].flat().map((g, k) => {
  const x = sec.dettagli?.[i]?.[k], q = x?.quando, l = x ? legaDi(state.leghe, x) : "", r = state.pool.find((x) => sameLeg(gambaDa(x), { ...g, q }));
  return { ...(r ? gambaDa(r) : {}), ...g, ...(q ? { q } : {}), ...(l ? { l } : {}) };
});
const tutteDentro = (legs) => legs.every((g) => state.legs.some((l) => sameLeg(l, g)));

function cellaHtml(f) {
  if (f.cls.startsWith("badge")) return `<span class="${f.cls}">${esc(f.text)}</span>`;
  if (f.cls === "forma") return `<span class="forma-box">${[...f.text].map((c) => `<span class="f f-${c}">${c}</span>`).join("")}</span>`;
  return esc(f.text);
}

const SQUADRA = /^(home|home_team|casa|away|away_team|ospite|partita|game)$/i;
const CASA = /^(home|home_team|casa)$/i;

function dettaglioBolletta(sec, i) {
  const d = sec.dettagli?.[i];
  if (!d?.length) return "";
  return `<table class="mini"><tbody>${d.map((x) => `<tr><td class="date">${esc(fmtQuando(x.quando))}</td><td class="due"><b>${esc(x.evento)}</b><small>${esc(legaDi(state.leghe, x))}</small></td><td>${esc(x.mercato)}</td>
    <td class="forte pick">${esc(x.selezione)}</td><td class="num quota">${esc(x.quota || "n.d.")}</td><td>${badgeEsito(x.esito)}</td></tr>`).join("")}</tbody></table>`;
}

function bolletta(sec, { riga, i }) {
  const legs = gambeBolletta(sec, i), on = tutteDentro(legs);
  const v = (c) => riga[sec.colonne.indexOf(c)] || "";
  return `<article class="boll ${on ? "sel" : ""}"><header><label><input type="checkbox" data-cambia="bolletta" data-i="${i}" ${on ? "checked" : ""}> <b>${esc(v("Partita"))}</b></label>
    <span class="muted">${esc(fmtQuando(v("Data")))} · ${esc(v("Lega"))}</span><span class="grow"></span><span>Prob. <b>${v("Prob. %") ? `${fmtN(v("Prob. %"), 0)}%` : "–"}</b></span><span>Quota <b class="q">${v("Quota") ? fmtN(v("Quota")) : "n.d."}</b></span></header>
    ${dettaglioBolletta(sec, i) || `<p>${esc(v("Pronostico"))}</p>`}</article>`;
}

function tabella(sec, rows, cols, sort) {
  const fisso = cols.find(({ c }) => CASA.test(c))?.c;
  const primoPick = cols.find(({ c }) => formatCell(c, "x").cls.includes("pick"))?.c;
  const genere = (c, i) => formatCell(c, (sec.righe.find((r) => r[i]) || [])[i]).cls.split(" ")[0];
  const head = `<tr><th class="chk"><span class="sr">Multipla</span></th>${cols.map(({ c, i }) => {
    const on = sort.col === i;
    return `<th data-col="${esc(c)}" class="${["num", "badge"].includes(genere(c, i)) ? "num" : ""}${c === fisso ? " fix" : ""}" ${on ? `aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}>
      <button type="button" class="th" data-az="ordina" data-c="${i}" title="Ordina per ${esc(label(c))}"><span>${esc(label(c))}</span><span class="fr">${on ? (sort.dir === "asc" ? "▲" : "▼") : "⇅"}</span></button>${maniglia(sec.id, c, label(c))}</th>`;
  }).join("")}<th></th></tr>`;
  const body = rows.map(({ riga }) => {
    const r = sceltaDaRiga(sec, riga, state.indice);
    const celle = cols.map(({ c, i }) => {
      const f = formatCell(c, riga[i]);
      const n = parseFloat(f.text.replace(",", "."));
      const bar = f.cls === "num prob" && n >= 0 && n <= 100;
      const testo = SQUADRA.test(c) && f.text ? linkPartita(r.ref, f.text, f.text) : cellaHtml(f) + (c === primoPick ? segni(r) : "");
      return `<td class="${f.cls}${c === fisso ? " fix" : ""}${bar ? " barra" : ""}"${bar ? ` style="--b:${n}%"` : ""}${f.cls === "testo" && f.text ? ` title="${esc(f.text)}"` : ""}>${testo}</td>`;
    }).join("");
    return `<tr class="${inMultipla(r) ? "sel" : ""}"><td class="chk">${spunta(r)}</td>${celle}<td class="act"><button type="button" class="piccolo" data-az="analisi" data-ref="${esc(r.ref)}" data-sport="${esc(sec.sport)}" data-t="${esc(r.partita)}" title="Chiedi alla VM una nuova analisi della partita">Analizza</button></td></tr>`;
  }).join("");
  return `<div class="tabella-box"><table class="griglia" data-tab="${esc(sec.id)}"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

// Sul telefono: la scelta in evidenza, le altre colonne a richiesta.
function schede(sec, rows, cols) {
  const gia = /^(date|data|league|lega|home|home_team|casa|away|away_team|ospite|partita|game|mercato|market|selezione|pick|quota|odd|odds|prob %|valore %|finale %)$/i;
  return `<div class="schede">${rows.map(({ riga }) => {
    const r = sceltaDaRiga(sec, riga, state.indice);
    const altro = cols.filter(({ c, i }) => !gia.test(c) && String(riga[i] ?? "") !== "").map(({ c, i }) => `<div><span>${esc(label(c))}</span><b>${cellaHtml(formatCell(c, riga[i]))}</b></div>`).join("");
    return cardScelta(r, altro ? `<details class="altro"><summary>Dettagli</summary><div class="numeri">${altro}</div></details>` : "");
  }).join("")}</div>`;
}

export function renderSezione() {
  const sec = sezione(), box = $("v-sezione");
  if (!sec) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessun pronostico: la VM pubblica i report ogni mattina."); return; }
  state.sec = sec.id;
  const giorni = state.feed?.giorni || [];
  if (state.day && !giorni.includes(state.day)) state.day = "";
  const hidden = state.hidden[sec.id] ?? defaultHidden(sec.id, sec.colonne), sort = state.sort[sec.id] || { col: -1, dir: "asc" };
  const rows = sortRows(filterRows(sec, { day: state.day, q: state.q }), sort.col, sort.dir);
  const cols = sec.colonne.map((c, i) => ({ c, i })).filter((x) => !hidden.includes(x.c));
  const cur = sort.col < 0 ? "-1" : `${sort.col}:${sort.dir}`;
  const aperto = $("colonne")?.open;
  const ultimo = box.querySelector(".tabella-box"), sx = ultimo?.scrollLeft || 0, sy = box.dataset.sec === sec.id ? ultimo?.scrollTop || 0 : 0;
  box.dataset.sec = sec.id;
  box.className = `vista ${sec.sport}`;
  box.innerHTML = `<div class="intestazione"><h2>${esc(sec.titolo)}</h2><span class="conteggio">${plur(rows.length, "pronostico", "pronostici")}</span>
    <div class="chips">${[["", "Tutti"], ...giorni.map((g) => [g, nomeGiorno(g)])].map(([g, t]) => `<button type="button" class="chip ${state.day === g ? "on" : ""}" data-az="giorno" data-g="${g}">${t}</button>`).join("")}</div>
    <span class="grow"></span>
    <select data-cambia="ordina-tel" class="solo-tel" aria-label="Ordina per">${sortOptions(sec.colonne, hidden).map((o) => `<option value="${o.value}"${o.value === cur ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
    ${sec.gambe ? "" : `<details class="pop no-tel" id="colonne"><summary>Colonne</summary><div class="pop-box"><div class="azioni"><button type="button" class="piccolo" data-az="mostra-colonne">Mostra tutte</button>${haLarghezze(sec.id) ? '<button type="button" class="piccolo" data-az="larghezze">Larghezze originali</button>' : ""}</div><span class="aiuto">Trascina il bordo destro di un'intestazione per allargarla; doppio clic la adatta al nome più lungo.</span>${sec.colonne.map((c) => `<label><input type="checkbox" data-cambia="colonna" data-c="${esc(c)}" ${hidden.includes(c) ? "" : "checked"}> ${esc(label(c))}</label>`).join("")}</div></details>`}
    ${sec.html ? '<button type="button" data-az="report">Apri report</button>' : ""}<button type="button" class="no-tel" data-az="csv">Esporta CSV</button></div>
    ${!rows.length ? vuoto(state.q ? `Nessun pronostico con «${esc(state.q)}» in questa sezione.` : "Nessuna partita ancora da giocare in questa sezione.")
    : sec.gambe ? rows.map((x) => bolletta(sec, x)).join("") : telefono() ? schede(sec, rows, cols) : tabella(sec, rows, cols, sort)}
    <p class="nota">${notaSezione(sec.id, sec.sport)}</p>`;
  if (aperto && $("colonne")) $("colonne").open = true;
  applicaLarghezze(box.querySelector("table[data-tab]"));
  const nuovo = box.querySelector(".tabella-box");
  if (nuovo) { nuovo.scrollTop = sy; nuovo.scrollLeft = sx; }
}

azioni.giorno = (d) => { state.day = d.g; renderSezione(); };
azioni.ordina = (d) => {
  const cur = state.sort[state.sec] || { col: -1, dir: "asc" }, col = Number(d.c);
  state.sort[state.sec] = cur.col !== col ? { col, dir: "asc" } : cur.dir === "asc" ? { col, dir: "desc" } : { col: -1, dir: "asc" };
  renderSezione();
};
cambi["ordina-tel"] = (d, el) => {
  const [col, dir] = el.value.split(":");
  state.sort[state.sec] = Number(col) < 0 ? { col: -1, dir: "asc" } : { col: Number(col), dir };
  renderSezione();
};
azioni.larghezze = () => { azzeraLarghezze(state.sec); renderSezione(); };
azioni["mostra-colonne"] = () => { state.hidden[state.sec] = []; save("pronos.colonne", state.hidden); renderSezione(); };
cambi.colonna = (d) => {
  const sec = sezione();
  state.hidden[sec.id] = toggleHidden(state.hidden[sec.id] ?? defaultHidden(sec.id, sec.colonne), d.c);
  save("pronos.colonne", state.hidden);
  renderSezione();
};
cambi.bolletta = (d) => {
  const legs = gambeBolletta(sezione(), Number(d.i)), tutte = tutteDentro(legs);
  for (const g of legs) if (tutte || !state.legs.some((l) => sameLeg(l, g))) state.legs = toggleLeg(state.legs, g);
  disegna.tutto();
};
azioni.csv = () => {
  const sec = sezione();
  scarica(`${sec.id}.csv`, csvExcel(sec.colonne, filterRows(sec, { day: state.day, q: state.q }).map((x) => x.riga)), "text/csv;charset=utf-8");
};
azioni.analisi = (d) => inviaRichiesta(["basket", "volley"].includes(d.sport) ? d.sport : "calcio", String(d.t).split(" - ")[0]);

// Il report si apre in un riquadro isolato (sandbox senza stessa origine): i suoi script non possono leggere il token.
azioni.report = async () => {
  const sec = sezione();
  try {
    const f = await repo().getText(`report/${sec.html}`);
    if (!f) { warn("Report non ancora pubblicato dalla VM."); return; }
    $("rep-titolo").textContent = sec.titolo;
    $("rep-frame").srcdoc = f.text;
    $("rep-scarica").onclick = () => scarica(sec.html, f.text, "text/html;charset=utf-8");
    $("dlg-report").showModal();
  } catch (e) { warn(`Report non letto: ${messaggioErrore(e)}`); }
};
