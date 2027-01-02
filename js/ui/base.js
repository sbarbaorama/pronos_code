// Stato condiviso e piccoli attrezzi dell'interfaccia.
import { Repo } from "../repo.js";
import { defaultFilters, gambaDa, chiaveScelta } from "../builder.js";
import { COLONNE_DEFAULT } from "../dati.js";
import { sameLeg, scriviQuota } from "../slip.js";
import { bollini } from "../strategia.js";
import { fasciaDi } from "../storico.js";
import { formatCell, inCorso, nomeLega, quanteCoppe } from "../model.js";
import { vivaDi, liveHtml, vaHtml } from "./segui.js";
import { imposta, regole, limita } from "../larghezze.js";
import { loghi, nomiPartita } from "./squadre.js";

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage non disponibile */ } };

const filtri = load("pronos.filtri", {});
export const state = {
  cfg: load("pronos.cfg", { owner: "", repo: "", token: "", branch: "main" }),
  feed: null, pron: null, storico: null, storicoErrore: "", grezze: [], sections: [], iniziate: [], partiteGia: [], poolGia: [], fase: "", pool: [], indice: new Map(), partite: [], indiceEsiti: new Map(), reg: new Map(), leghe: new Map(), live: null, liveDoc: null,
  alias: new Map(), luoghi: new Map(), dati: new Map(), class: { leghe: [], mappa: new Map() },
  class2: { basket: { leghe: [], mappa: new Map() }, volley: { leghe: [], mappa: new Map() } },
  vista: load("pronos.vista", "oggi"), sec: load("pronos.sezione", null), secSport: load("pronos.secSport", {}), day: "", q: "", senzaCoppe: load("pronos.senzaCoppe", false), senzaInCorso: load("pronos.senzaInCorso", true), legheSel: load("pronos.leghe", []), elencoLeghe: [], poolTutto: [], partiteTutte: [], caricamento: true, offline: false,
  cl: { vista: "tutto", sport: "calcio", ...load("pronos.classifica", { lega: "" }) },
  fil: { ...defaultFilters(), ...filtri, sort: { ...defaultFilters().sort, ...(filtri.sort || {}) } },
  filSalvati: load("pronos.filtrisalvati", []), colCos: load("pronos.coscolonne", COLONNE_DEFAULT), criterio: load("pronos.criterio", "prob"),
  auto: { obiettivo: "5", gambe: "0", probMin: "65", valoreMin: "", soloFiltrate: false, evitaContrasti: true, ...load("pronos.auto", {}) }, proposte: null,
  pref: { squadre: [], leghe: [], ...load("pronos.preferiti", {}) }, tipi: load("pronos.tipi", {}), oggiN: load("pronos.oggi", {}), scartati: load("pronos.autoNo", []), aliasEff: new Map(),
  legs: load("pronos.multipla", []), puntata: load("pronos.puntata", ""), salvate: [], masaniello: [], cassa: null, tennis: null, scheda: "multipla", creaModo: load("pronos.creaModo", "multipla"),
  menuStretto: load("pronos.menuStretto", false),
  sort: {}, hidden: load("pronos.colonne", {}), requests: load("pronos.richieste", []), periodo: load("pronos.periodo", "30"),
};

let istanza = null;
export const repo = () => (istanza ??= new Repo(state.cfg));
export const nuovoRepo = () => { istanza = null; };

// Azioni dei pulsanti (data-az), dei campi che cambiano (data-cambia) e di quelli in scrittura (data-scrivi).
export const azioni = {}, cambi = {}, scritture = {};
// Funzioni di disegno, riempite da app.js: cosi' i moduli non si importano a vicenda.
export const disegna = { tutto() {}, multipla() {}, vista() {} };

// Icone disegnate (sprite in index.html). Con un'etichetta l'icona ha un nome per i lettori di schermo, altrimenti e' decorativa.
export const ico = (nome, etichetta = "") => `<svg class="ico ico-${nome}"${etichetta ? ` role="img" aria-label="${esc(etichetta)}"` : ' aria-hidden="true"'}><use href="#i-${nome}"/></svg>`;
const SPORT_ICO = { Calcio: "calcio", Basket: "basket", Pallavolo: "volley", Tennis: "tennis", Misto: "misto" };
// Icona dello sport, con il nome dello sport come etichetta; accetta sia "Calcio" sia "calcio".
export const ICONE = Object.fromEntries([...Object.entries(SPORT_ICO), ["calcio", "calcio"], ["basket", "basket"], ["volley", "volley"], ["tennis", "tennis"], ["misto", "misto"]]
  .map(([k, n]) => [k, ico(n, { calcio: "Calcio", basket: "Basket", volley: "Pallavolo", tennis: "Tennis", misto: "Misto" }[n])]));
// Larghezze fisse delle colonne di una tabella (null = prende lo spazio che resta): cosi' non cambiano da una classifica all'altra.
export const colonneFisse = (px) => `<colgroup>${px.map((w) => (w ? `<col style="width:${w}px">` : "<col>")).join("")}</colgroup>`;
export const telefono = () => matchMedia("(max-width:700px)").matches;

// --- numeri e date -----------------------------------------------------------------------------
export const fmtN = (v, d = 2) => (v === null || v === undefined || v === "" ? "–" : Number(v).toFixed(d).replace(".", ","));
// Una quota: due decimali, tre quando servono (1,85 e 1,855).
export const fmtQuota = (v) => (v === null || v === undefined || v === "" ? "–" : scriviQuota(v));
export const fmtPct = (v, d = 0) => (v === null || v === undefined ? "–" : `${fmtN(v, d)}%`);
export const fmtV = (v) => (v === null || v === undefined ? "–" : `${v >= 0 ? "+" : ""}${fmtN(v, 1)}%`);
export const fmtEuro = (v) => (v === null || v === undefined ? "–" : `${fmtN(v)} €`);
export const fmtQuando = (q) => (q ? formatCell("Data", q).text : "");
// Data e ora di una partita, con l'etichetta "in corso" nelle 2 ore dopo l'inizio.
export const quandoHtml = (q) => `${esc(fmtQuando(q))}${inCorso(q) ? ' <span class="in-corso">in corso</span>' : ""}`;
// Data e ora di una partita con il risultato, se c'e'; altrimenti come quandoHtml.
export const quandoLive = (x) => { const p = vivaDi(x); return p ? `${esc(fmtQuando(x.quando))} ${liveHtml(p)}` : quandoHtml(x.quando); };
export const clsV = (v) => (v === null || v === undefined ? "" : v >= 0 ? "pos" : "neg");
// Nome del campionato senza la bandiera iniziale (le emoji delle bandiere su Windows diventano lettere): resta "Serie A (IT)".
export { nomeLega };
export const plur = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;


// --- scelte ------------------------------------------------------------------------------------
// Registra una scelta e torna la sua chiave: i pulsanti portano solo la chiave.
export const reg = (r) => { const k = chiaveScelta(r); state.reg.set(k, r); return esc(k); };
export const inMultipla = (r) => { const g = gambaDa(r); return state.legs.some((l) => sameLeg(l, g)); };
export const spunta = (r) => `<input type="checkbox" data-cambia="gamba" data-k="${reg(r)}" ${inMultipla(r) ? "checked" : ""} aria-label="${esc(`Aggiungi alla multipla: ${r.partita}, ${r.selezione || r.mercato}`)}">`;

// Etichette di consenso e contrasto di una scelta.
export function segni(r) {
  let h = "";
  if (r.consenso > 1) h += ` <span class="cons" title="${esc(`${r.consenso} sezioni d'accordo: ${r.fonti.join(", ")}`)}">×${r.consenso}</span>`;
  if (r.contrasti?.length) h += ` <span class="contr" title="${esc(`In contrasto con ${r.contrasti.join(", ")}`)}" role="img" aria-label="${esc(`In contrasto con ${r.contrasti.join(", ")}`)}">${ico("attenzione")}</span>`;
  return h;
}

export const linkPartita = (ref, testo, intero = "") => `<button type="button" class="lk" data-az="partita" data-ref="${esc(ref)}" title="${esc(intero ? `${intero}: apri la scheda della partita` : "Apri la scheda della partita")}">${esc(testo)}</button>`;

// Come e' andato il modello nella fascia di probabilita' della scelta (pronostici chiusi pubblicati dalla VM).
export function fiducia(r) {
  const f = fasciaDi(state.fasce || [], r.prob);
  if (!f) return "";
  const basso = f.n >= 20 && f.reale < f.previsto - 5; // con pochi dati la differenza non dice niente
  return `<div class="fiducia ${basso ? "neg" : ""}" title="Pronostici singoli chiusi negli ultimi 30 giorni con probabilità tra ${f.da}% e ${f.a}%: previsto ${fmtN(f.previsto, 1)}%, centrati ${fmtN(f.reale, 1)}%">Storico ${f.da}–${f.a}%: centrati ${fmtPct(f.reale)} su ${f.n}${f.n < 20 ? " · pochi dati" : basso ? " · sotto il previsto" : ""}</div>`;
}

// Quota del bookmaker; se manca, la quota calcolata (100 / probabilita') con "≈" e "calc.": non va scambiata per una vera.
export const quotaCalc = (testo) => `<span class="stima q-calc" title="Quota calcolata dall'app (100 / probabilità): non è del bookmaker">≈${testo}<abbr class="calc" title="calcolata">calc.</abbr></span>`;
// La quota di un altro bookmaker, con il suo nome: e' vera ma non e' di Bet365, quindi non entra nel valore ne' nella multipla.
const quotaAltra = (a) => `<span class="stima q-calc" title="Quota di ${esc(a.libro)}: su questa linea Bet365 non ne dà">${fmtQuota(a.quota)}<abbr class="calc" title="bookmaker">${esc(a.libro)}</abbr></span>`;
export const quotaOEqua = (r) => (r.quota ? fmtQuota(r.quota) : r.altra ? quotaAltra(r.altra) : r.prob > 0 ? quotaCalc(fmtQuota(100 / r.prob)) : "n.d.");

// Numeri di una scelta con l'etichetta: probabilita', quota, valore.
export const metriche = (r) => `<span class="metr"><span class="m"><small>Prob.</small><b>${fmtPct(r.prob)}</b></span><span class="m"><small>Quota</small><b class="q">${quotaOEqua(r)}</b></span>${r.valore !== null && r.valore !== undefined ? `<span class="m"><small>Valore</small><b class="${clsV(r.valore)}">${fmtV(r.valore)}</b></span>` : ""}</span>`;

// Riga compatta di una scelta (telefono): ora e campionato, partita, la scelta con probabilita' e quota, la casella della
// multipla. Tutto il resto (bollini, storico, valore, dati delle sezioni, altri mercati) e' nella scheda della partita,
// che si apre toccando la riga.
export const bolliniHtml = (r) => { const b = bollini(r); return b.length ? `<div class="bollini">${b.map(([k, t]) => `<span class="bol ${k}">${esc(t)}</span>`).join("")}</div>` : ""; };
export const BOLLO_TOP = ' <span class="bol bol-top">TOP</span>'; // Over / Under: fra le piu' probabili della linea (linee.js)
export function cardScelta(r, extra = "", spiega = false, pos = 0) {
  return `<article class="sc riga-p ${inMultipla(r) ? "sel" : ""}"><label class="sc-chk">${spunta(r)}</label>${pos ? `<span class="sc-pos" title="Posizione ${pos}">${pos}</span>` : ""}${loghi(r)}<div class="sc-c">
    <div class="sc-m"><span>${quandoLive(r)}</span><span class="tronca">${esc(nomeLega(r.lega))}</span></div>
    <div class="sc-p">${r.ref ? linkPartita(r.ref, r.partita) : esc(r.partita)}</div>
    <div class="sc-s"><span class="sc-pk"><b class="pick">${esc(r.selezione || "Scelta da inserire")}</b>${r.top ? BOLLO_TOP : ""} <small>${esc(r.mercato)}</small>${segni(r)}</span><span class="sc-n"><b>${fmtPct(r.prob)}</b><span class="q">${quotaOEqua(r)}</span></span></div>${vaHtml(r)}${extra}</div></article>`;
}

// Riga della classifica dei consigli (Oggi su schermo largo): una riga per scelta, cifre in colonna.
export function rigaConsiglio(r, pos) {
  const b = bollini(r);
  return `<tr class="${inMultipla(r) ? "sel" : ""}"><td class="chk">${spunta(r)}</td><td class="pos-c"><span class="sc-pos">${pos}</span></td><td class="date">${quandoLive(r)}</td>
    <td class="due">${nomiPartita(r, `<small>${ICONE[r.sport] || ""} ${esc(nomeLega(r.lega))}${b.map(([k, t]) => ` <span class="bol ${k}">${esc(t)}</span>`).join("")}${fiducia(r)}</small>`)}</td>
    <td class="due"><b class="pick">${esc(r.selezione || "Scelta da inserire")}</b>${segni(r)}<small>${esc(r.mercato)}</small>${vaHtml(r)}</td>
    <td class="num${r.prob !== null && r.prob !== undefined ? " barra" : ""}"${r.prob !== null && r.prob !== undefined ? ` style="--b:${r.prob}%"` : ""}>${fmtPct(r.prob)}</td><td class="num quota">${quotaOEqua(r)}</td><td class="num ${clsV(r.valore)}">${fmtV(r.valore)}</td></tr>`;
}
export const tabellaConsigli = (righe) => `<div class="tabella-box auto oggi-tab"><table class="griglia"><thead><tr><th class="chk"><span class="sr">Multipla</span></th><th>#</th><th>Ora</th><th>Partita</th><th>Scelta</th><th class="num">Prob.</th><th class="num">Quota</th><th class="num">Valore</th></tr></thead><tbody>${righe.map((r, i) => rigaConsiglio(r, i + 1)).join("")}</tbody></table></div>`;

export const vuoto = (testo) => `<div class="vuoto">${testo}</div>`;
// Bottone "Senza coppe" accanto ai giorni: nasconde le partite di coppa (vedi diCoppa). Nascosto nelle sezioni
// senza campionato e in quelle senza coppe, a meno che il filtro non sia gia' acceso.
export const chipCoppe = (sec) => {
  const n = quanteCoppe(sec, state.day);
  if (n === null || (!n && !state.senzaCoppe)) return "";
  return `<button type="button" class="chip chip-coppe ${state.senzaCoppe ? "on" : ""}" aria-pressed="${state.senzaCoppe}" data-az="coppe" title="Nasconde le ${n} partite di coppa (competizioni con «cup», «coppa», «copa», «pokal» o «taça» nel nome)">Senza coppe <small>−${n}</small></button>`;
};
// Bottone "Senza in corso": nasconde ovunque le partite gia' iniziate. Si vede solo se ce ne sono (n).
export const chipInCorso = (n) => (!n ? "" : `<button type="button" class="chip chip-coppe ${state.senzaInCorso ? "on" : ""}" aria-pressed="${state.senzaInCorso}" data-az="in-corso" title="Nasconde le partite già iniziate in Oggi e in Crea bolletta">Senza in corso <small>−${n}</small></button>`);
export const soloInCorso = 'Ci sono solo partite già iniziate. <button type="button" class="lk" data-az="in-corso">Mostra le partite in corso</button>';
export const scheletro = (n = 6) => `<div class="scheletro" aria-label="Caricamento">${"<i></i>".repeat(n)}</div>`;

// --- messaggi ----------------------------------------------------------------------------------
export function warn(msg) { const a = $("avviso"); a.hidden = !msg; a.textContent = msg || ""; }

let toastT = 0;
// Messaggio breve in basso, con un pulsante facoltativo (per esempio "Annulla").
export function toast(testo, etichetta = "", fn = null) {
  const t = $("toast");
  t.innerHTML = `<span>${esc(testo)}</span>${etichetta ? `<button type="button">${esc(etichetta)}</button>` : ""}`;
  t.hidden = false;
  if (fn) t.querySelector("button").onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, etichetta ? 8000 : 4000);
}

// Finestra di domanda: con "campo" chiede un testo. Torna null se si annulla, true o il testo se si conferma.
export function chiedi({ titolo, testo = "", campo = null, ok = "Conferma", pericolo = false }) {
  const d = $("dlg-chiedi");
  $("ch-titolo").textContent = titolo;
  $("ch-testo").textContent = testo;
  $("ch-testo").hidden = !testo;
  const c = $("ch-campo");
  c.hidden = campo === null;
  c.value = campo ?? "";
  $("ch-ok").textContent = ok;
  $("ch-ok").className = pericolo ? "pericolo" : "primario";
  $("ch-no").onclick = () => d.close(); // non un submit: con Invio partirebbe il primo pulsante, Annulla
  d.returnValue = "";
  d.showModal();
  if (campo !== null) c.select();
  return new Promise((res) => {
    d.addEventListener("close", () => res(d.returnValue !== "ok" ? null : campo === null ? true : c.value.trim()), { once: true });
  });
}

// Scarica un testo come file.
export function scarica(nome, testo, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([testo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// --- colonne ridimensionabili ------------------------------------------------------------------
// Ogni tabella ha data-tab; le intestazioni hanno data-col e una maniglia sul bordo destro.
let larghe = load("pronos.larghezze", {});
export const maniglia = (tab, col, testo) => `<span class="maniglia" role="separator" aria-orientation="vertical" tabindex="0" data-tab="${esc(tab)}" data-col="${esc(col)}"
  title="Trascina per cambiare la larghezza, doppio clic per adattarla" aria-label="${esc(`Larghezza della colonna ${testo}: frecce per cambiarla, Invio per adattarla, Canc per tornare automatica`)}"></span>`;
export const haLarghezze = (tab) => Boolean(larghe[tab]);

// Scrive le regole CSS della tabella (una <style> per tabella, nella <head>).
export function applicaLarghezze(table) {
  const tab = table?.dataset.tab;
  if (!tab) return;
  const colonne = [...table.querySelectorAll("thead th[data-col]")].map((th) => [th.dataset.col, th.cellIndex + 1]);
  let s = [...document.head.querySelectorAll("style[data-larg]")].find((x) => x.dataset.larg === tab);
  if (!s) { s = document.createElement("style"); s.dataset.larg = tab; document.head.append(s); }
  s.textContent = regole(tab, colonne, larghe[tab]);
}
const tabellaDi = (el) => el.closest("table");
function metti(el, w, salva = true) {
  larghe = imposta(larghe, el.dataset.tab, el.dataset.col, w);
  if (salva) save("pronos.larghezze", larghe);
  applicaLarghezze(tabellaDi(el));
}
// Larghezza che mostra per intero il contenuto piu' lungo della colonna.
function adatta(el) {
  const th = el.closest("th"), n = th.cellIndex, tabella = tabellaDi(el);
  metti(el, null, false); // prima automatica, poi si misura
  let w = th.querySelector(".th")?.scrollWidth || 0;
  for (const tr of tabella.tBodies[0]?.rows || []) {
    const td = tr.cells[n];
    if (!td) continue;
    const dentro = td.querySelector(".lk");
    const pad = parseFloat(getComputedStyle(td).paddingLeft) + parseFloat(getComputedStyle(td).paddingRight);
    w = Math.max(w, td.scrollWidth, dentro ? dentro.scrollWidth + pad : 0);
  }
  metti(el, limita(w + 2));
}
export function azzeraLarghezze(tab) {
  const { [tab]: _, ...resto } = larghe;
  larghe = resto;
  save("pronos.larghezze", larghe);
  document.querySelectorAll(`table[data-tab]`).forEach((t) => { if (t.dataset.tab === tab) applicaLarghezze(t); });
}

document.addEventListener("pointerdown", (e) => {
  const el = e.target.closest?.(".maniglia");
  if (!el || e.button > 0) return;
  e.preventDefault();
  const th = el.closest("th"), x0 = e.clientX, w0 = th.getBoundingClientRect().width;
  el.setPointerCapture(e.pointerId);
  document.body.classList.add("ridimensiona");
  const muovi = (ev) => metti(el, w0 + ev.clientX - x0, false);
  const fine = () => {
    el.removeEventListener("pointermove", muovi);
    document.body.classList.remove("ridimensiona");
    save("pronos.larghezze", larghe);
  };
  el.addEventListener("pointermove", muovi);
  el.addEventListener("pointerup", fine, { once: true });
  el.addEventListener("pointercancel", fine, { once: true });
});
document.addEventListener("dblclick", (e) => { const el = e.target.closest?.(".maniglia"); if (el) adatta(el); });
document.addEventListener("keydown", (e) => {
  const el = e.target.closest?.(".maniglia");
  if (!el) return;
  const w = el.closest("th").getBoundingClientRect().width;
  const passo = e.shiftKey ? 50 : 16;
  if (e.key === "ArrowRight") metti(el, w + passo);
  else if (e.key === "ArrowLeft") metti(el, w - passo);
  else if (e.key === "Enter") adatta(el);
  else if (e.key === "Delete" || e.key === "Backspace") metti(el, null);
  else return;
  e.preventDefault();
});
