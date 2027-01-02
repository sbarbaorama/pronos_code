// Una sezione di pronostici: tabella su PC, schede su telefono.
import { $, esc, ico, state, save, load, chipCoppe, maniglia, applicaLarghezze, azzeraLarghezze, haLarghezze, repo, azioni, cambi, disegna, warn, spunta, segni, linkPartita, cardScelta, BOLLO_TOP, inMultipla, telefono, vuoto, scheletro, scarica, fmtN, fmtQuota, fmtPct, fmtV, clsV, fmtQuando, quandoHtml, quandoLive, plur, ICONE, quotaOEqua } from "./base.js";
import { filterRows, iniziata, formatCell, label, notaSezione, nomeGiorno, legaDi, partitaDi, nomeLega } from "../model.js";
import { passa } from "../strategia.js";
import { SQUADRA, COMBO, CARTELLINI, OVER_UNDER, UNITE, sceltaOu, MULTI, MULTI_ESITI, soloMulti, COLONNE_GRUPPI, leggiGruppo } from "../mercati.js";
import { VOCI, FASCE, SENZA_TOP, voceDi, fasciaDi, sezioneVoce, altraDellaLinea, sogliaTop, sogliaScritta, esitiFasce } from "../linee.js";
import { FAVORITE, PROVA, DAL, contaFavorite } from "../favorite.js";
import { posSezione, voceMenu } from "../menu.js";
import { nomiPartita, classificaPartita, fasciaSport } from "./squadre.js";
import { scriviCache, leggiCache } from "../cache.js";
import { barra, attiva } from "./strategia.js";
import { sceltaDaRiga, gambaDa, csvExcel } from "../builder.js";
import { toggleLeg, sameLeg } from "../slip.js";
import { messaggioErrore } from "../repo.js";
import { badgeEsito, inviaRichiesta } from "./multipla.js";
import { renderTutte, chiaveTutte } from "./tutte.js";
import { METEO, renderMeteo } from "./meteo.js";
import { linkArbitro } from "./arbitro.js";
import { sezioniTennis, renderTennis, eTennis } from "./tennis.js";
import { vaHtml, contoHtml, vivaDi } from "./segui.js";
import { popColonne, extraDi, thExtra, tdExtra, valoreExtra, eExtra, cambiaExtra, nessunaExtra } from "./colonne.js";

// Tolte dal menu: i loro dati sono colonne di "Tutte le partite" e restano nella scheda della partita, nel pool e nei consigli.
const FUORI_MENU = { volley_set: "tutte_volley", volley_quote_basse: "tutte_volley", basket_handicap: "tutte_basket", basket_linee_alt: "tutte_basket" };
if (FUORI_MENU[state.sec]) state.sec = FUORI_MENU[state.sec];
for (const [k, v] of Object.entries(state.secSport || {})) if (FUORI_MENU[v]) state.secSport = { ...state.secSport, [k]: FUORI_MENU[v] };
const NASCOSTE = ["scelte", "calcio_dati", "volley_tutte", ...UNITE];
// chi aveva aperta una delle sezioni unite ritrova la voce unica
if (UNITE.includes(state.sec)) state.sec = OVER_UNDER;
if (UNITE.includes(state.secSport?.calcio)) state.secSport = { ...state.secSport, calcio: OVER_UNDER };
// Multi esiti: in elenco una riga per partita, la migliore dei cinque (0, all'apertura) o il multi
// esiti scelto con i pulsanti (1-5).
state.multi = 0;
const elenco = (sezioni = state.sections) => sezioni.filter((s) => !NASCOSTE.includes(s.id) && !s.id.startsWith("classifiche"))
  .map((s, i) => [s, i]).sort(([a, i], [b, j]) => posSezione(a.id) - posSezione(b.id) || i - j).map(([s]) => s);
export const lista = () => [...elenco().filter((s) => !FUORI_MENU[s.id]).map((s) => (s.id === MULTI ? soloMulti(s, state.multi) : s)), ...sezioniTennis()];
// La voce scelta con i pulsanti in Over / Under, Multigol, Goal / No Goal e Corner ("" = le scelte dell'app), sezione per sezione.
state.voci = {};
state.sogliaTop = load("pronos.sogliatop", {});
const sogliaDi = (id) => (VOCI[id]?.top ? sogliaScritta(state.sogliaTop[id], VOCI[id].top) : null);
const voceScelta = (id) => state.voci[id] || "";
const datiCalcio = (sezioni = state.sections) => sezioni.find((s) => s.id === "calcio_dati");
// Le partite di oggi gia' iniziate della stessa sezione (state.fase = "gia"): per vedere come vanno i pronostici.
function gia(s) {
  const x = elenco(state.iniziate).find((y) => y.id === s.id), y = x?.id === MULTI ? soloMulti(x, state.multi) : x || { ...s, righe: [], ...(s.tutte ? { tutte: [] } : {}) };
  return voceDi(s.id, voceScelta(s.id)) ? sezioneVoce(y, datiCalcio(state.iniziate), voceScelta(s.id)) : y;
}
const conFasi = (s) => s && !s.gambe && s.id !== METEO && !eTennis(s.id);
export const sezione = () => {
  const s = lista().find((x) => x.id === state.sec) || lista().find((x) => x.righe.length) || lista()[0] || null;
  if (state.fase && conFasi(s)) return gia(s);
  return voceDi(s?.id, voceScelta(s?.id)) ? sezioneVoce(s, datiCalcio(), voceScelta(s.id)) : s; // una voce sola: tutte le partite
};

// Gambe di una bolletta della VM, con orario e, se la stessa scelta e' nel pool, probabilita', sport e lega.
const gambeBolletta = (sec, i) => [sec.gambe[i]].flat().map((g, k) => {
  const x = sec.dettagli?.[i]?.[k], q = x?.quando, l = x ? legaDi(state.leghe, x) : "", r = state.poolTutto.find((x) => sameLeg(gambaDa(x), { ...g, q }));
  return { ...(r ? gambaDa(r) : {}), ...g, ...(q ? { q } : {}), ...(l ? { l } : {}) };
});
// "Da giocare" e "Già iniziate": le seconde con il risultato e come va ogni pronostico.
const quanteGia = (sec) => (conFasi(sec) ? filterRows(gia(sec), { day: state.day, senzaCoppe: state.senzaCoppe }).length : 0);
export function chipFase(sec) {
  const n = quanteGia(sec);
  return !n && !state.fase || !conFasi(sec) ? "" : `<div class="chips fasi" role="group" aria-label="Quali partite">${[["", "Da giocare"], ["gia", `Già iniziate <small>${n}</small>`]].map(([k, t]) => `<button type="button" class="chip ${state.fase === k ? "on" : ""}" aria-pressed="${state.fase === k}" data-az="fase" data-v="${k}">${t}</button>`).join("")}</div>`;
}
// Il testo di un elenco vuoto quando le partite stanno nell'altra fase; "" se non ce ne sono.
export const vuotaFase = (sec) => (state.fase ? 'Nessuna partita già iniziata. <button type="button" class="lk" data-az="fase" data-v="">Mostra quelle da giocare</button>'
  : quanteGia(sec) ? 'Le partite sono già iniziate. <button type="button" class="lk" data-az="fase" data-v="gia">Guarda come vanno</button>' : "");
// Senza un ordine scelto, prima le partite in gioco e poi le finite, dall'ultima iniziata.
export const ordineGia = (a, b) => { const g = (r) => (vivaDi(r)?.fase === "gioco" ? 0 : 1); return g(a) - g(b) || b.quando.localeCompare(a.quando); };
azioni.fase = (d) => { state.fase = d.v; state.aperte.clear(); disegna.vista(); };
const tutteDentro = (legs) => legs.every((g) => state.legs.some((l) => sameLeg(l, g)));

import { cella as cellaHtml } from "./colonne.js";

// Il nome apre la scheda della partita; senza pronostici si cerca in «Tutte le partite». Quelle finite non sono piu' negli elenchi: solo il nome.
function nomeInBolletta(x) {
  const p = partitaDi([...state.partiteTutte, ...state.partiteGia], x), t = p ? null : partitaDi([...state.sections, ...state.iniziate].flatMap((s) => s.tutte || []), x);
  return p || t ? linkPartita(p ? p.ref : chiaveTutte(t), x.evento, x.evento) : `<b>${esc(x.evento)}</b>`;
}

function dettaglioBolletta(sec, i) {
  const d = sec.dettagli?.[i];
  if (!d?.length) return "";
  const di = (x) => ({ sport: x.sport || partitaDi([...state.partiteTutte, ...state.partiteGia], x)?.sport || (sec.sport === "misto" ? "" : sec.sport), quando: x.quando, partita: x.evento, mercato: x.mercato, selezione: x.selezione });
  return `<table class="mini"><tbody>${d.map((x) => `<tr><td class="date">${iniziata(x.quando) ? quandoLive(di(x)) : esc(fmtQuando(x.quando))}</td><td class="due">${nomeInBolletta(x)}<small>${esc(nomeLega(legaDi(state.leghe, x)))}</small></td><td>${esc(x.mercato)}</td>
    <td class="forte pick">${esc(x.selezione)}</td><td class="num quota">${esc(x.quota || "n.d.")}</td><td>${(!x.esito && vaHtml(di(x))) || badgeEsito(x.esito)}</td></tr>`).join("")}</tbody></table>`;
}

function bolletta(sec, { riga, i }) {
  const legs = gambeBolletta(sec, i), on = tutteDentro(legs);
  const v = (c) => riga[sec.colonne.indexOf(c)] || "";
  return `<article class="boll ${on ? "sel" : ""}"><header><label><input type="checkbox" data-cambia="bolletta" data-i="${i}" ${on ? "checked" : ""}> <b>${esc(v("Partita"))}</b></label>
    <span class="muted">${quandoHtml(v("Data"))} · ${esc(v("Lega"))}</span><span class="grow"></span><span class="tot">Prob. <b>${v("Prob. %") ? `${fmtN(v("Prob. %"), 0)}%` : "–"}</b></span><span class="tot">Quota <b class="q">${v("Quota") ? fmtQuota(v("Quota")) : "n.d."}</b></span></header>
    ${dettaglioBolletta(sec, i) || `<p>${esc(v("Pronostico"))}</p>`}</article>`;
}

// Colonne uguali in ogni sezione: prima quello che serve per decidere; il resto della riga e' nel dettaglio.
const CHIAVI = [["quando", "Data"], ["partita", "Partita"], ["selezione", "Scelta"], ["prob", "Prob."], ["quota", "Quota"], ["valore", "Valore"], ["consenso", "Accordo"]];
const DECRESCENTI = ["prob", "quota", "valore", "consenso"];
state.secStrategia = load("pronos.secstrategia", false);
state.aperte = new Set();

const valoreDi = (sec, row, k) => (eExtra(k) ? valoreExtra(sec, row.riga, k) : k === "pos" ? row.r.posC
  : k === "quota" && sec.id === CARTELLINI && !row.r.quota && row.r.prob > 0 ? row.r.altra?.quota ?? 100 / row.r.prob : row.r[k]); // si ordina per la quota che si vede
function ordina(sec, rows, { col, dir }) {
  if (!col) return rows;
  const s = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = valoreDi(sec, a, col), y = valoreDi(sec, b, col), vx = x === null || x === undefined || x === "", vy = y === null || y === undefined || y === "";
    if (vx || vy) return vx - vy || a.i - b.i;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "it", { sensitivity: "base" });
    return s * c || a.i - b.i;
  });
}

// Multi esiti: tutti i gruppi del mercato, nell'ordine di Sisal, con il pronostico in evidenza.
function tabellaGruppi(sec, riga) {
  if (sec.id !== MULTI) return "";
  const v = (c) => riga[sec.colonne.indexOf(c)], righe = COLONNE_GRUPPI.map((c) => leggiGruppo(v(c))).filter(Boolean);
  return `<table class="gruppi"><thead><tr><th class="num">Esito</th><th>Risultati</th><th class="num">Prob.</th><th class="num">Quota equa</th></tr></thead><tbody>${righe.map(([g, p, q], i) =>
    `<tr><td class="num">${i + 1}</td><td${g === v("Scelta") ? ' class="forte pick"' : ""}>${esc(g)}</td><td class="num">${esc(p)}</td><td class="num">${esc(q || "–")}</td></tr>`).join("")}</tbody></table>`;
}

const partitaRiga = (sec, riga) => `${riga[sec.colonne.indexOf("Home")]} - ${riga[sec.colonne.indexOf("Away")]}`;
function dettaglioRiga(sec, riga) {
  return `<div class="numeri">${sec.colonne.map((c, i) => [c, i]).filter(([c, i]) => String(riga[i] ?? "") !== "" && !(sec.id === MULTI && COLONNE_GRUPPI.includes(c)))
    .map(([c, i]) => `<div><span>${esc(label(c))}</span><b>${c === "Arbitro" ? linkArbitro(riga[i], partitaRiga(sec, riga)) : cellaHtml(formatCell(c, riga[i]))}</b></div>`).join("")}</div>${tabellaGruppi(sec, riga)}`;
}

function tabella(sec, rows, sort) {
  const pos = rows.some(({ r }) => r.posC !== null && r.posC !== undefined || r.posO !== null && r.posO !== undefined);
  const extra = extraDi(sec), cols = [...CHIAVI, ...(pos ? [["pos", "Pos."]] : [])], ncol = cols.length + extra.length + 2;
  const head = `<tr><th class="chk"><span class="sr">Multipla</span></th>${cols.map(([k, l]) => {
    const on = sort.col === k;
    return `<th data-col="${k}" class="${DECRESCENTI.includes(k) || k === "pos" ? "num" : ""}" ${on ? `aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}>
      <button type="button" class="th" data-az="ordina" data-c="${k}" title="Ordina per ${esc(l)}"><span>${l}</span><span class="fr">${on ? (sort.dir === "asc" ? "▲" : "▼") : "⇅"}</span></button>${maniglia(sec.id, k, l)}</th>`;
  }).join("")}${extra.map((c) => thExtra(sec, c, sort, "ordina")).join("")}<th><span class="sr">Dettagli</span></th></tr>`;
  const posN = (v) => { const x = formatCell("Pos. casa", v === null || v === undefined ? "" : String(v)); return `<span class="pos-n ${x.cls.includes("rk-alta") ? "alta" : x.cls.includes("rk-bassa") ? "bassa" : ""}">${x.text || "–"}</span>`; };
  const corpo = (lista) => lista.map(({ riga, i, r }) => {
    const k = `${sec.id}:${i}`, aperta = state.aperte.has(k);
    return `<tr class="${inMultipla(r) ? "sel" : ""}"><td class="chk">${spunta(r)}</td><td class="date">${quandoLive(r)}</td>
      <td class="due">${nomiPartita(r, `<small>${esc(nomeLega(r.lega))}</small>`)}</td>
      <td class="due"><b class="pick${sec.linea ? " una-riga" : ""}">${esc(r.selezione || "–")}</b>${segni({ ...r, consenso: 1 })}<small>${sec.linea ? (r.top ? BOLLO_TOP : "") : esc(r.mercato)}</small>${vaHtml(r)}</td>
      <td class="num${r.prob !== null && r.prob !== undefined ? " barra" : ""}"${r.prob !== null && r.prob !== undefined ? ` style="--b:${r.prob}%"` : ""}>${fmtPct(r.prob)}</td>
      <td class="num quota">${quotaOEqua(r)}</td><td class="num ${clsV(r.valore)}">${fmtV(r.valore)}</td>
      <td class="num">${r.consenso > 1 ? `<span class="cons" title="${esc(r.fonti.join(", "))}">${r.consenso}</span>` : "–"}</td>
      ${pos ? `<td class="num">${r.posC === null && r.posO === null ? "–" : `${posN(r.posC)} ${posN(r.posO)}`}</td>` : ""}${extra.map((c) => (c === "Arbitro" && riga[sec.colonne.indexOf(c)] ? `<td class="extra">${linkArbitro(riga[sec.colonne.indexOf(c)], partitaRiga(sec, riga))}</td>` : tdExtra(sec, riga, c))).join("")}
      <td class="act"><button type="button" class="icona freccia" data-az="dettaglio" data-k="${esc(k)}" aria-expanded="${aperta}" aria-label="${esc(`${aperta ? "Chiudi i dettagli" : "Dettagli"}: ${r.partita}`)}" title="Classifica delle due squadre e tutti i dati della riga">${ico("giu")}</button></td></tr>
      ${aperta ? `<tr class="riga-dett"><td></td><td colspan="${ncol - 1}">${classificaPartita(r)}${dettaglioRiga(sec, riga)}<div class="azioni"><button type="button" class="piccolo" data-az="analisi" data-sport="${esc(sec.sport)}" data-t="${esc(r.partita)}">Chiedi una nuova analisi alla VM</button></div></td></tr>` : ""}`;
  }).join("");
  return `<div class="tabella-box"><table class="griglia" data-tab="${esc(sec.id)}"><thead>${head}</thead>${aFasce(sec, sort) ? inFasce(rows).map(([f, l]) => `<tbody><tr class="fascia"><th colspan="${ncol}" scope="rowgroup">${titoloFascia(sec, f, l)}</th></tr>${corpo(l)}</tbody>`).join("") : `<tbody>${corpo(rows)}</tbody>`}</table></div>`;
}

// Sul telefono: una riga corta per scelta; i dati della riga sono nella scheda della partita.
const golAttesi = (sec, riga) => { const c = sec.linea ? VOCI[sec.id].sotto : "", v = c ? riga[sec.colonne.indexOf(c)] : ""; return v === "" ? "" : `<small class="gol-att">${c} ${fmtN(v, 1)}</small>`; };
const rigaArbitro = (sec, riga) => { const n = sec.id === CARTELLINI ? riga[sec.colonne.indexOf("Arbitro")] : ""; return n ? `<small class="gol-att">Arbitro ${linkArbitro(n, partitaRiga(sec, riga))}</small>` : ""; };
const schede = (sec, rows, sort) => {
  const elenco = (l) => `<div class="schede">${l.map(({ r, riga }) => cardScelta(r, golAttesi(sec, riga) + rigaArbitro(sec, riga))).join("")}</div>`;
  return aFasce(sec, sort) ? inFasce(rows).map(([f, l]) => `<h3 class="fascia">${titoloFascia(sec, f, l)}</h3>${elenco(l)}`).join("") : elenco(rows);
};

// --- una voce sola: fasce di probabilita' con quante volte sono uscite finora ---------------------
// Le fasce ci sono solo se l'ordine e' quello della probabilita'.
const aFasce = (sec, sort) => Boolean(sec.linea) && (!sort.col || (sort.col === "prob" && sort.dir === "desc"));
const inFasce = (rows) => FASCE.map((_, k) => [k, rows.filter(({ r }) => fasciaDi(r.prob) === k)]).filter(([, l]) => l.length);
const MIN_CHIUSE = 20, MESI_FASCE = 3;
const fasce = { esiti: null, favorite: null, di: null, letto: 0 };
function titoloFascia(sec, k, l) {
  const [n, uscite] = fasce.esiti?.[sec.linea]?.[k] || [0, 0];
  const storia = !n ? "" : n < MIN_CHIUSE ? ` · finora solo ${plur(n, "partita chiusa", "partite chiuse")}` : ` · finora uscite ${Math.round((100 * uscite) / n)} su 100 (${n} partite chiuse)`;
  return `${FASCE[k][1]} <small>${plur(l.length, "partita", "partite")}${storia}</small>`;
}
// Gli ultimi mesi dello storico si scaricano solo quando cambiano (una volta al giorno); nel browser resta il conto gia' fatto.
async function leggiFasce() {
  const rp = repo();
  if (!rp.ready || (fasce.di === rp && Date.now() - fasce.letto < 600000)) return;
  if (fasce.di !== rp) fasce.esiti = fasce.favorite = null;
  fasce.di = rp; fasce.letto = Date.now();
  try {
    const mesi = ((await rp.getJson("storico/indice.json"))?.data.mesi || []).slice(-MESI_FASCE);
    if (!mesi.length) return;
    const impronta = mesi.map((m) => m.impronta).join("-");
    let nota = await leggiCache("fasce-voci3");
    if (nota?.impronta !== impronta) {
      const file = [];
      for (const m of mesi) file.push((await rp.getJson(`storico/${m.mese}.json`))?.data);
      nota = { impronta, esiti: esitiFasce(file), favorite: contaFavorite(file) };
      scriviCache("fasce-voci3", nota);
    }
    if (rp !== repo()) return;
    fasce.esiti = nota.esiti; fasce.favorite = nota.favorite;
    if (state.vista === "sezione" && (state.sec === FAVORITE || voceDi(state.sec, voceScelta(state.sec)))) renderSezione();
  } catch { fasce.letto = 0; /* senza storico le fasce restano senza il conto */ }
}

const titoloRiga = (sec, riga) => (sec.id === OVER_UNDER ? `${sec.titolo} (${riga[sec.colonne.indexOf("Scelta")]})`
  : sec.id === MULTI ? `${sec.titolo} ${riga[sec.colonne.indexOf("Multi esiti")]}` : sec.titolo);
// Per la scheda della partita: le righe delle sezioni su quella partita, ognuna con tutti i suoi dati.
export function righeDellaPartita(ref) {
  const out = [];
  for (const sec of [...elenco(), ...elenco(state.iniziate)]) {
    if (sec.tutte || sec.gambe) continue;
    for (const riga of sec.righe) if (sceltaDaRiga(sec, riga, state.indice).ref === ref) out.push({ titolo: titoloRiga(sec, riga), html: dettaglioRiga(sec, riga) });
  }
  return out;
}

// Righe della sezione con i filtri della pagina: giorno, ricerca, coppe e, in Over / Under, il lato o la linea scelta.
function visibili(sec) {
  const rows = filterRows(sec, { day: state.day, q: state.q, senzaCoppe: state.senzaCoppe }), i = sec.colonne.indexOf("Scelta");
  return sec.id === OVER_UNDER && !sec.linea ? rows.filter(({ riga }) => sceltaOu(riga[i], voceScelta(sec.id))) : rows;
}
// I pulsanti delle voci: le scelte dell'app (con i filtri Over e Under) oppure una voce sola, con tutte le partite.
const campoTop = (id) => (sogliaDi(id) ? `<label class="soglia-top">TOP dal <input type="text" inputmode="decimal" data-cambia="soglia-top" value="${String(sogliaDi(id)).replace(".", ",")}" aria-label="Probabilità minima per l'etichetta TOP, in percento">%</label>` : "");
function chipOu(sec) {
  const def = VOCI[sec.id];
  const sezioni = state.fase ? state.iniziate : state.sections, dati = datiCalcio(sezioni);
  if (!def || !dati) return "";
  const filtri = { day: state.day, q: state.q, senzaCoppe: state.senzaCoppe }, scelte = elenco(sezioni).find((s) => s.id === sec.id) || { ...sec, righe: [] }, i = scelte.colonne.indexOf("Scelta");
  const rows = filterRows(scelte, filtri), quante = (v) => (voceDi(sec.id, v) ? filterRows(sezioneVoce(scelte, dati, v), filtri).length : rows.filter((x) => !v || sceltaOu(x.riga[i], v)).length);
  // corner: tante linee, una riga per lato con il solo numero (le partite sono le stesse in ogni linea)
  if (def.perLato) return `<div class="linee-lato" role="group" aria-label="Quale pronostico"><button type="button" class="chip ${voceScelta(sec.id) ? "" : "on"}" aria-pressed="${!voceScelta(sec.id)}" data-az="ou" data-v="">${def.scelte} <small>${quante("")}</small></button>${["Over", "Under"].map((lato) =>
    `<div class="chips"><b>${lato}</b>${def.voci.filter((v) => v.nome.startsWith(lato)).map(({ nome }) => `<button type="button" class="chip ${voceScelta(sec.id) === nome ? "on" : ""}" aria-label="${nome}" aria-pressed="${voceScelta(sec.id) === nome}" data-az="ou" data-v="${nome}">${nome.slice(lato.length + 1)}</button>`).join("")}</div>`).join("")}
    ${campoTop(sec.id)}</div>`;
  return `<div class="chips chips-ou" role="group" aria-label="Quale pronostico">${["", ...def.filtri, ...def.voci.map((v) => v.nome)].map((v) => `<button type="button" class="chip ${voceScelta(sec.id) === v ? "on" : ""}" aria-pressed="${voceScelta(sec.id) === v}" data-az="ou" data-v="${v}">${v || def.scelte} <small>${quante(v)}</small></button>`).join("")}${campoTop(sec.id)}</div>`;
}

// Favorite convenienti: com'e' andata la regola, prima sui dati con cui e' stata scelta e poi sulle partite nuove, che sono la vera prova.
function contoFavorite(sec) {
  if (sec.id !== FAVORITE) return "";
  const f = fasce.favorite, perc = (a, b) => `${Math.round((100 * a) / b)}%`;
  const nuove = !f ? "" : !f.n ? "nessuna ancora chiusa" : `${f.prese} prese su ${f.n} (${perc(f.prese, f.n)}), 1 € ne ha resi ${fmtN(f.resa)}${f.n < MIN_CHIUSE * 5 ? ". Ancora poche per giudicare" : ""}`;
  return `<p class="aiuto">Dal ${DAL.slice(8)}/${DAL.slice(5, 7)}: ${nuove || "conto non ancora letto"}. Nei dati di prima, con cui è stata scelta la regola: ${PROVA.prese} su ${PROVA.n} (${perc(PROVA.prese, PROVA.n)}), 1 € ne ha resi ${fmtN(PROVA.resa)}.</p>`;
}

const chipMulti = (sec) => (sec.id !== MULTI ? "" : `<div class="chips chips-ou" role="group" aria-label="Quale multi esiti">${[0, ...MULTI_ESITI.map((_, k) => k + 1)].map((n) =>
  `<button type="button" class="chip ${state.multi === n ? "on" : ""}" aria-pressed="${state.multi === n}" data-az="multi" data-v="${n}">${n ? `Multi esiti ${n}` : "Il migliore"}</button>`).join("")}</div>`);

// Le probabilita' della voce scelta in tutto il report, senza i filtri della pagina: cosi' una partita e' TOP o no qualunque giorno si guardi.
function tutteLeProb(id) {
  const v = sezioneVoce(state.intere.find((s) => s.id === id), state.intere.find((s) => s.id === "calcio_dati"), voceScelta(id));
  return v?.linea ? v.righe.map((r) => r[v.colonne.indexOf("Prob %")]) : [];
}

function notaVoce(sec) {
  const top = sogliaDi(sec.id) ? `TOP segna le partite con almeno il ${fmtN(sogliaDi(sec.id), sogliaDi(sec.id) % 1 ? 1 : 0)}% di probabilità, la stessa soglia in ogni linea: la cambi nel campo «TOP dal».` : SENZA_TOP.includes(sec.linea) ? `In «${sec.linea}» non c'è l'etichetta TOP: finora le partite più alte non sono uscite più spesso delle altre.` : "TOP è il 20% di partite con la probabilità più alta fra tutte quelle del report, solo se almeno al 50%: non cambia scegliendo il giorno.";
  if (sec.id === "calcio_corner") return `Tutte le partite con i dati dei corner, dalla più probabile. ${top} Quante volte sono uscite si ricava dai corner finali e dalle probabilità che la VM ha salvato per ogni partita. La probabilità viene dalla linea del bookmaker su TotalCorner (75%) e dalle ultime partite delle squadre (25%); la quota è Bet365 dove Betwin l'ha scaricata.`;
  if (sec.id === CARTELLINI) return `Tutte le partite dei 18 campionati con i dati dei cartellini, dalla più probabile. ${top} Il giallo vale 1 e il rosso 2, come nella regola di Bet365. La quota è Bet365 dove Betwin l'ha scaricata, di solito una linea sola per partita. Dove manca c'è quella di un altro bookmaker, con il suo nome: serve per confronto, non entra nel valore né nella multipla. Se manca anche quella c'è la quota calcolata (100 / probabilità), con ≈ e «calc.»: è il minimo che Bet365 dovrebbe pagare perché convenga, non un prezzo che paga.`;
  const quota = sec.id === "calcio_multigol" ? " La quota è equa (100 / probabilità), non del bookmaker. Per 1-4 e 2-5 quante volte sono uscite si ricava dalle altre fasce salvate."
    : [SQUADRA, COMBO].includes(sec.id) ? " La quota è Bet365 dove Betwin l'ha scaricata; sotto la quota equa (100 / probabilità) non conviene." : "";
  return `Tutte le partite con dati, dalla più probabile. ${top} La probabilità è la media fra i modelli della VM e le quote Bet365 senza margine; i gol attesi sono quelli dei modelli.${quota}${sec.id === "calcio_multigol" ? "" : " Dove la quota Bet365 manca c'è quella calcolata (100 / probabilità), con ≈ e «calc.»."} Gol casa e ospite: la media dei gol totali nelle partite di quella squadra.`;
}

// «62 partite in programma» nella fascia dello sport.
export const inProgramma = (sport) => plur(state.sections.find((s) => s.id === `tutte_${sport}`)?.tutte.length || 0, "partita in programma", "partite in programma");
export const bottoneMenu = () => (state.menuStretto ? '<button type="button" class="solo-largo" data-az="menu-stretto">Mostra il menù</button>' : "");

export function renderSezione() {
  const sec = sezione(), box = $("v-sezione");
  if (!sec) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessun pronostico: la VM pubblica i report ogni mattina."); return; }
  state.sec = sec.id;
  if (eTennis(sec.id)) { renderTennis(); return; }
  if (sec.id === METEO) { renderMeteo(sec); return; }
  if (sec.tutte) { renderTutte(sec); return; }
  const giorni = state.feed?.giorni || [];
  if (state.day && !giorni.includes(state.day)) state.day = "";
  const sort = state.sort[sec.id] || { col: "", dir: "asc" }, filtra = state.secStrategia && !sec.gambe, s = attiva();
  const base = visibili(sec).map(({ riga, i }) => ({ riga, i, r: sec.gambe ? null : sceltaDaRiga(sec, riga, state.indice) }));
  if (sec.linea) {
    // la probabilita' e' quella della linea per tutte le partite, anche dove il pool ha quella delle 10:30; TOP non dipende dalla ricerca
    const c = (n) => sec.colonne.indexOf(n), posDi = (r, n) => Number(r[c(n)]) || null, min = sogliaTop(sec.linea, tutteLeProb(sec.id), sogliaDi(sec.id));
    for (const x of base) {
      const prob = x.riga[c("Prob %")], quota = x.riga[c("Quota")] || null;
      x.r = { ...x.r, prob, quota, altra: quota ? null : altraDellaLinea(sec, x.riga), equa: x.riga[c("Quota equa")], valore: quota ? Math.round((prob * quota - 100) * 10) / 10 : null, top: min !== null && prob >= min,
        posC: x.r.posC ?? posDi(x.riga, "Pos. casa"), posO: x.r.posO ?? posDi(x.riga, "Pos. ospite") }; // fuori dal pool la posizione e' nella riga
    }
    leggiFasce();
  }
  if (sec.propria) {
    // probabilita' e quota sono quelle della regola, anche dove il pool ha quelle di «Favorite del giorno»
    const c = (n) => sec.colonne.indexOf(n);
    for (const x of base) { const prob = x.riga[c("Prob %")], quota = x.riga[c("Quota")]; x.r = { ...x.r, prob, quota, valore: Math.round((prob * quota - 100) * 10) / 10 }; }
    leggiFasce();
  }
  const rows = ordina(sec, filtra ? base.filter(({ r }) => passa(r, s, sec.id === CARTELLINI)) : base, sort);
  if (state.fase && !sec.gambe && !sort.col && !sec.linea) rows.sort((a, b) => ordineGia(a.r, b.r));
  const popAperto = $("colonne")?.open;
  const cur = sort.col ? `${sort.col}:${sort.dir}` : "";
  const ultimo = box.querySelector(".tabella-box"), sx = ultimo?.scrollLeft || 0, sy = box.dataset.sec === sec.id ? ultimo?.scrollTop || 0 : 0;
  box.dataset.sec = sec.id;
  box.className = `vista ${sec.sport}${filtra ? "" : " strat-corta"}`;
  const interruttore = `<label class="spunta"><input type="checkbox" data-cambia="sec-strategia" ${state.secStrategia ? "checked" : ""}> Filtra questa sezione</label>`;
  box.innerHTML = `${sec.gambe ? "" : fasciaSport(sec.sport, inProgramma(sec.sport))}${sec.gambe ? "" : barra(interruttore)}<div class="intestazione"><h2 title="${esc(sec.titolo)}">${esc(voceMenu(sec).nome)}</h2><span class="conteggio">${filtra ? `${rows.length} di ` : ""}${plur(filtra ? base.length : rows.length, ...(sec.linea ? ["partita", "partite"] : ["pronostico", "pronostici"]))}</span>
    <div class="chips">${[["", "Tutti"], ...giorni.map((g) => [g, nomeGiorno(g)])].map(([g, x]) => `<button type="button" class="chip ${state.day === g ? "on" : ""}" data-az="giorno" data-g="${g}">${x}</button>`).join("")}</div>${chipCoppe(sec)}${chipFase(sec)}
    <span class="grow"></span>
    ${sec.gambe ? "" : `<select data-cambia="ordina-tel" class="solo-tel" aria-label="Ordina per" title="Ordina per"><option value="">Ordina…</option>${CHIAVI.flatMap(([k, l]) => [[`${k}:${DECRESCENTI.includes(k) ? "desc" : "asc"}`, `${l} ${DECRESCENTI.includes(k) ? "▼" : "▲"}`]]).map(([v, l]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`}
    ${sec.gambe ? "" : `${bottoneMenu()}${popColonne(sec)}`}
    ${sec.html ? '<button type="button" data-az="report">Apri report</button>' : ""}<button type="button" class="no-tel" data-az="csv">Esporta CSV</button></div>${chipOu(sec)}${chipMulti(sec)}${contoFavorite(sec)}${state.fase && !sec.gambe ? contoHtml(rows.map(({ r }) => r)) : ""}
    ${!rows.length ? vuoto(filtra && base.length ? 'Nessun pronostico di questa sezione rispetta la strategia. Togli la spunta «Filtra questa sezione» o <button type="button" class="lk" data-az="strat-apri">cambia i criteri</button>.' : state.q ? `Nessun pronostico con «${esc(state.q)}» in questa sezione.` : state.senzaCoppe && base.length < filterRows(sec, { day: state.day, q: state.q }).length ? 'In questa sezione ci sono solo partite di coppa. <button type="button" class="lk" data-az="coppe">Mostra anche le coppe</button>' : sec.id === FAVORITE ? "Per ora nessuna favorita rispetta la regola: le quote sono troppo basse o mancano. Meglio saltare che forzare.": voceScelta(sec.id) ? `Nessun «${esc(voceScelta(sec.id))}» in questa sezione.` : vuotaFase(sec) || "Nessuna partita ancora da giocare in questa sezione.")
    : sec.gambe ? rows.map((x) => bolletta(sec, x)).join("") : telefono() ? schede(sec, rows, sort) : tabella(sec, rows, sort)}
    <p class="nota">${sec.linea ? notaVoce(sec) : notaSezione(sec.id, sec.sport)}${sec.gambe ? "" : " La freccia in fondo alla riga apre la classifica delle due squadre e tutti i dati del modello."}</p>`;
  if (popAperto && $("colonne")) $("colonne").open = true;
  applicaLarghezze(box.querySelector("table[data-tab]"));
  const nuovo = box.querySelector(".tabella-box");
  if (nuovo) { nuovo.scrollTop = sy; nuovo.scrollLeft = sx; }
}

azioni.giorno = (d) => { state.day = d.g; renderSezione(); };
azioni.ou = (d) => { state.voci[state.sec] = d.v || ""; renderSezione(); };
azioni.multi = (d) => { state.multi = Number(d.v); state.aperte.clear(); disegna.vista(); disegna.nav?.(); };
azioni.coppe = () => { state.senzaCoppe = !state.senzaCoppe; save("pronos.senzaCoppe", state.senzaCoppe); renderSezione(); };
// Primo clic: ordine naturale della colonna (numeri dal piu' alto), secondo clic al contrario, terzo: ordine della sezione.
azioni.ordina = (d) => {
  const cur = state.sort[state.sec] || { col: "", dir: "asc" }, primo = DECRESCENTI.includes(d.c) || eExtra(d.c) ? "desc" : "asc";
  state.sort[state.sec] = cur.col !== d.c ? { col: d.c, dir: primo } : cur.dir === primo ? { col: d.c, dir: primo === "asc" ? "desc" : "asc" } : { col: "", dir: "asc" };
  renderSezione();
};
cambi["ordina-tel"] = (d, el) => {
  const [col, dir] = el.value.split(":");
  state.sort[state.sec] = { col: col || "", dir: dir || "asc" };
  renderSezione();
};
azioni.dettaglio = (d) => { if (state.aperte.has(d.k)) state.aperte.delete(d.k); else state.aperte.add(d.k); renderSezione(); };
// vuoto o senza numero = si torna alla soglia di partenza
cambi["soglia-top"] = (d, el) => {
  state.sogliaTop = { ...state.sogliaTop, [state.sec]: sogliaScritta(el.value, VOCI[state.sec].top) };
  save("pronos.sogliatop", state.sogliaTop); renderSezione();
};
cambi["sec-strategia"] = (d, el) => { state.secStrategia = el.checked; save("pronos.secstrategia", el.checked); renderSezione(); };
azioni.larghezze = () => { azzeraLarghezze(state.sec); renderSezione(); };
cambi["col-extra"] = (d) => { cambiaExtra(sezione(), d.c); renderSezione(); };
azioni["col-nessuna"] = () => { nessunaExtra(sezione()); renderSezione(); };
cambi.bolletta = (d) => {
  const legs = gambeBolletta(sezione(), Number(d.i)), tutte = tutteDentro(legs);
  for (const g of legs) if (tutte || !state.legs.some((l) => sameLeg(l, g))) state.legs = toggleLeg(state.legs, g);
  disegna.tutto();
};
azioni.csv = () => {
  const sec = sezione();
  scarica(`${sec.id}.csv`, csvExcel(sec.colonne, visibili(sec).map((x) => x.riga)), "text/csv;charset=utf-8");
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
