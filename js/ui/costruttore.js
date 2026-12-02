// Crea bolletta: filtri su tutte le scelte, bolletta automatica e aggiunta alla multipla.
import { $, esc, state, save, maniglia, applicaLarghezze, azzeraLarghezze, haLarghezze, criteriAuto, azioni, cambi, scritture, disegna, toast, chiedi, spunta, segni, linkPartita, cardScelta, inMultipla, telefono, vuoto, scheletro, scarica, fmtN, fmtPct, fmtV, fmtQuando, clsV, plur, ICONE } from "./base.js";
import { applyFilters, defaultFilters, facets, descrizioneFiltri, migliorePerPartita, esportaScelte, csvExcel, gambaDa } from "../builder.js";
import { METRICHE } from "../dati.js";
import { formatCell, isoGiorno, nomeGiorno } from "../model.js";
import { sameLeg, num, riepilogo } from "../slip.js";
import { proponi } from "../auto.js";
import { conTipi, mercatiPerSport, cambia, descrivi } from "../tipi.js";

const MAX_RIGHE = 400;
const PRESET = [
  ["Sicure: probabilità da 80%", { probMin: "80" }],
  ["Quota 1,20–1,40, probabilità da 70%", { quotaMin: "1.20", quotaMax: "1.40", probMin: "70" }],
  ["Valore positivo", { valoreMin: "0.1" }],
  ["Almeno 3 sezioni d'accordo", { consensoMin: "3", senzaContrasti: true }],
  ["Solo candidate delle 10:30", { fonti: ["Candidate 10:30"] }],
  ["Casa nelle prime 4, ospite dalla 11ª", { casaMax: "4", ospMin: "11" }],
  ["Ospite nelle prime 4, casa dalla 11ª", { ospMax: "4", casaMin: "11" }],
];
const setFil = (patch) => { state.fil = { ...state.fil, ...patch }; save("pronos.filtri", state.fil); };
const azzera = () => setFil({ ...defaultFilters(), sort: state.fil.sort });
const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
// Scelte dei tipi di scommessa ammessi (riquadro in alto): base dell'elenco e della bolletta automatica.
const ammesse = () => conTipi(state.pool, state.tipi);
const filtrate = () => applyFilters(ammesse(), state.fil, state.legs);
const attivi = () => descrizioneFiltri(state.fil);

function chips(key, valori) {
  const on = state.fil[key];
  return `<div class="chips">${valori.map(([v, n]) => `<button type="button" class="chip ${on.includes(v) ? "on" : ""}" data-az="f-chip" data-c="${key}" data-v="${esc(v)}">${esc(v)}${n ? ` <small>${n}</small>` : ""}</button>`).join("")}</div>`;
}

function htmlFiltri() {
  const f = state.fil, fa = facets(ammesse()), giorni = state.feed?.giorni || [];
  const inp = (k, ph) => `<input data-scrivi="filtro" data-f="${k}" value="${esc(f[k])}" placeholder="${ph}" aria-label="${ph}" inputmode="decimal" autocomplete="off">`;
  const chk = (k, t) => `<label class="spunta"><input type="checkbox" data-cambia="filtro" data-f="${k}" ${f[k] ? "checked" : ""}> ${t}</label>`;
  const gruppo = (id, titolo, corpo, aiuto = "", aperto = false) => `<details class="grp" data-g="${id}" ${aperto ? "open" : ""}><summary>${titolo}</summary>${aiuto ? `<div class="aiuto">${aiuto}</div>` : ""}${corpo}</details>`;
  const sport = ["Calcio", "Basket", "Pallavolo"].map((s) => [s, ammesse().filter((r) => r.sport === s).length]);
  return gruppo("rapide", "Partenze rapide", `<div class="chips">${PRESET.map(([t], i) => `<button type="button" class="chip" data-az="f-preset" data-i="${i}">${esc(t)}</button>`).join("")}</div>
      <div class="et">I miei filtri</div><div class="chips">${state.filSalvati.map((x, i) => `<span class="chip doppio"><button type="button" data-az="f-mio" data-i="${i}">${esc(x.nome)}</button><button type="button" data-az="f-mio-via" data-i="${i}" aria-label="Elimina ${esc(x.nome)}">×</button></span>`).join("")}<button type="button" class="chip" data-az="f-salva">+ Salva questi filtri</button></div>`, "", true)
    + gruppo("partita", "Partita", `<div class="et">Sport</div>${chips("sports", sport)}
      <div class="et">Giorno</div><div class="chips">${[["", "Tutti"], ...giorni.map((g) => [g, nomeGiorno(g)])].map(([d, l]) => `<button type="button" class="chip ${f.giorno === d ? "on" : ""}" data-az="f-giorno" data-g="${d}">${l}</button>`).join("")}</div>
      <div class="coppia"><label>Dalle ore<input type="time" data-scrivi="filtro" data-f="da" value="${esc(f.da)}"></label><label>Alle ore<input type="time" data-scrivi="filtro" data-f="a" value="${esc(f.a)}"></label></div>
      <div class="et">Campionato</div><input data-scrivi="filtro" data-f="lega" list="dl-leghe" value="${esc(f.lega)}" placeholder="es. Serie A, Liga, NBA" aria-label="Campionato" autocomplete="off"><datalist id="dl-leghe">${fa.leghe.map(([l]) => `<option value="${esc(l)}">`).join("")}</datalist>
      <div class="aiuto">Basta una parte del nome; per più campionati separali con la virgola.</div>${chk("soloPreferiti", "Solo squadre e campionati preferiti")}`, "", true)
    + gruppo("quota", "Quota e probabilità", `<div class="et">Quota</div><div class="coppia">${inp("quotaMin", "da (es. 1,20)")}${inp("quotaMax", "a (es. 1,60)")}</div>${chk("senzaQuota", "Tieni anche le scelte senza quota")}
      <div class="et">Probabilità %</div><div class="coppia">${inp("probMin", "da (es. 70)")}${inp("probMax", "a (es. 100)")}</div>
      <div class="et">Valore minimo %</div>${inp("valoreMin", "es. 0 = solo valore positivo")}`, "Valore = probabilità × quota − 1: positivo se la quota è più alta del dovuto.", true)
    + gruppo("accordo", "Accordo tra sezioni", `<div class="et">Sezioni d'accordo, almeno</div>${inp("consensoMin", "es. 2")}${chk("senzaContrasti", "Nascondi le scelte in contrasto tra loro")}`)
    + gruppo("pos", "Posizione in classifica", `<div class="pos-riga"><span>Casa</span>${inp("casaMax", "fino alla")}${inp("casaMin", "dalla")}</div><div class="pos-riga"><span>Ospite</span>${inp("ospMax", "fino alla")}${inp("ospMin", "dalla")}</div>`, "«Fino alla 4» tiene le prime 4. Le scelte senza classifica restano escluse.")
    + gruppo("gol", "Gol e campionato", `<div class="et">Gol medi del campionato</div><div class="coppia">${inp("gmMin", "da (es. 2,8)")}${inp("gmMax", "a (es. 3,5)")}</div>
      <div class="et">Gol a partita della squadra</div><div class="coppia">${inp("gphMin", "casa da")}${inp("gpaMin", "ospite da")}</div>
      <div class="et">Gol attesi (xG)</div><div class="coppia">${inp("xghMin", "xG casa da")}${inp("xgaMin", "xG ospite da")}</div>`, "Solo calcio. Le scelte senza questi dati restano escluse.")
    + gruppo("mercato", "Scelta", `<div class="aiuto">I mercati si scelgono in «Tipi di scommessa», in alto.</div>${chips("selezioni", fa.selezioni.filter(([, n]) => n >= 3).slice(0, 18))}`)
    + gruppo("fonti", "Da dove arriva la scelta", chips("fonti", fa.fonti))
    + gruppo("opzioni", "Opzioni", chk("unaPerPartita", "Una sola scelta per partita (la più probabile)") + chk("escludiInMultipla", "Nascondi le altre scelte delle partite in multipla") + chk("soloAmmesse", "Solo ammesse dalla bolletta delle 10:30"));
}

function renderFiltri() {
  const box = $("filtri");
  if (box.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox") return; // l'utente sta scrivendo
  const aperti = new Map([...box.querySelectorAll("details[data-g]")].map((d) => [d.dataset.g, d.open]));
  box.innerHTML = htmlFiltri();
  box.querySelectorAll("details[data-g]").forEach((d) => { if (aperti.has(d.dataset.g)) d.open = aperti.get(d.dataset.g); });
}

function htmlAuto() {
  const a = state.auto;
  return `<div class="auto-form"><label>Quota obiettivo<input data-scrivi="auto" data-f="obiettivo" value="${esc(a.obiettivo)}" inputmode="decimal"></label>
    <label>Eventi<select data-cambia="auto" data-f="gambe">${[["0", "Liberi (2–8)"], ...[2, 3, 4, 5, 6, 7, 8, 10].map((n) => [String(n), n])].map(([v, t]) => `<option value="${v}"${a.gambe === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label>Prob. minima %<input data-scrivi="auto" data-f="probMin" value="${esc(a.probMin)}" inputmode="decimal"></label>
    <label>Valore minimo %<input data-scrivi="auto" data-f="valoreMin" value="${esc(a.valoreMin)}" placeholder="qualsiasi" inputmode="decimal"></label>
    <label class="spunta"><input type="checkbox" data-cambia="auto" data-f="soloFiltrate" ${a.soloFiltrate ? "checked" : ""}> Solo le scelte filtrate</label>
    <label class="spunta"><input type="checkbox" data-cambia="auto" data-f="evitaContrasti" ${a.evitaContrasti ? "checked" : ""}> Evita le scelte in contrasto</label>
    <button type="button" class="primario" data-az="auto">Proponi</button></div><div id="proposte"></div>`;
}

function renderProposte() {
  const p = state.proposte;
  if (!$("proposte")) return;
  $("proposte").innerHTML = !p ? '<div class="aiuto">Cerca le combinazioni più probabili vicine alla quota obiettivo, con una scelta per partita. Le probabilità sono quelle dei modelli: sono stime.</div>'
    : !p.length ? vuoto("Nessuna combinazione: abbassa la probabilità minima o il numero di eventi.")
    : `<div class="proposte">${p.map((b, i) => `<article class="card"><div class="numeri"><div><span>Quota</span><b class="grande">${fmtN(b.quota)}</b></div><div><span>Probabilità</span><b>${fmtPct(b.prob, 1)}</b></div><div><span>Valore</span><b class="${clsV(b.valore)}">${fmtV(b.valore)}</b></div></div>
      ${b.vicina ? "" : '<div class="giallo">Lontana dalla quota obiettivo: è la più vicina che ho trovato.</div>'}
      <ul>${b.scelte.map((r) => `<li><span>${linkPartita(r.ref, r.partita)}<small>${ICONE[r.sport] || ""} ${esc(r.lega)}</small><small>${esc(fmtQuando(r.quando))} · ${esc(r.mercato)}</small></span><span><b class="pick">${esc(r.selezione)}</b> ${fmtN(r.quota)}</span></li>`).join("")}</ul>
      <button type="button" class="primario" data-az="auto-usa" data-i="${i}">Metti in multipla</button></article>`).join("")}</div>`;
}

function righeTabella(rows) {
  const f = state.fil, col = (k) => state.cosRows.some((r) => r[k] !== null && r[k] !== undefined);
  const extra = METRICHE.filter((x) => state.colCos.includes(x.k) && col(`m_${x.k}`));
  const pos = col("posC") || col("posO");
  const COLS = [["quando", "Data"], ["partita", "Partita"], ["selezione", "Scelta"], ["quota", "Quota"], ["prob", "Prob."], ["valore", "Valore"], ...(pos ? [["posC", "Pos."]] : []), ...extra.map((x) => [`m_${x.k}`, x.etichetta]), ["consenso", "Origine"]];
  const NUM = ["posC", "quota", "prob", "valore", ...extra.map((x) => `m_${x.k}`)];
  const head = COLS.map(([k, l]) => { const on = f.sort.col === k; return `<th data-col="${k}" class="${NUM.includes(k) ? "num" : ""}" ${on ? `aria-sort="${f.sort.dir === "asc" ? "ascending" : "descending"}"` : ""}><button type="button" class="th" data-az="f-ordina" data-c="${k}"><span>${l}</span><span class="fr">${on ? (f.sort.dir === "asc" ? "▲" : "▼") : "⇅"}</span></button>${maniglia("costruttore", k, l)}</th>`; }).join("");
  const p = (v) => { const x = formatCell("Pos. casa", v === null ? "" : String(v)); return `<span class="pos-n ${x.cls.includes("rk-alta") ? "alta" : x.cls.includes("rk-bassa") ? "bassa" : ""}">${x.text || "–"}</span>`; };
  const body = rows.map((r) => `<tr class="${inMultipla(r) ? "sel" : ""}"><td class="chk">${spunta(r)}</td><td class="date">${esc(fmtQuando(r.quando))}</td>
    <td class="due">${linkPartita(r.ref, r.partita)}<small>${ICONE[r.sport] || ""} ${esc(r.lega)}</small></td>
    <td class="due"><b class="pick">${esc(r.selezione)}</b>${segni(r)}<small>${esc(r.mercato)}</small></td><td class="num quota">${fmtN(r.quota)}</td>
    <td class="num${r.prob !== null ? " barra" : ""}"${r.prob !== null ? ` style="--b:${r.prob}%"` : ""}>${fmtPct(r.prob)}</td><td class="num ${clsV(r.valore)}">${fmtV(r.valore)}</td>
    ${pos ? `<td class="num">${r.posC === null && r.posO === null ? "–" : `${p(r.posC)} ${p(r.posO)}`}</td>` : ""}${extra.map((x) => `<td class="num" title="${esc(x.titolo)}">${fmtN(r[`m_${x.k}`], x.dec)}</td>`).join("")}
    <td class="origine" title="${esc(r.fonti.join(", "))}${r.stato ? ` · ${esc(r.stato)}` : ""}">${esc(r.fonte)}${r.fonti.length > 1 ? ` <small>+${r.fonti.length - 1}</small>` : ""}</td></tr>`).join("");
  return `<div class="tabella-box"><table class="griglia" data-tab="costruttore"><thead><tr><th class="chk"><span class="sr">Multipla</span></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export function renderRisultati() {
  if (!$("cos-ris")) return;
  const rows = filtrate(), n = attivi();
  state.cosRows = rows.slice(0, MAX_RIGHE);
  state.cosAttivi = n;
  const partite = new Set(rows.map((r) => r.ref)).size, nuove = migliorePerPartita(rows, state.criterio).filter((r) => !inMultipla(r)).length;
  $("cos-attivi").textContent = n.length ? plur(n.length, "attivo", "attivi") : "";
  const r = riepilogo(state.legs);
  const box = $("cos-ris"), sy = box.querySelector(".tabella-box")?.scrollTop || 0, aperto = $("cos-colonne")?.open;
  box.innerHTML = `<div class="intestazione"><h2>Scelte trovate</h2><span class="conteggio">${plur(rows.length, "scelta", "scelte")} · ${plur(partite, "partita", "partite")}</span><span class="grow"></span>
      <span class="muted no-tel">${state.legs.length ? `In multipla: ${state.legs.length}, quota ${r.quota ? fmtN(r.quota) : "da completare"}` : ""}</span>
      <details class="pop no-tel" id="cos-colonne"><summary>Colonne</summary><div class="pop-box">${haLarghezze("costruttore") ? '<div class="azioni"><button type="button" class="piccolo" data-az="cos-larghezze">Larghezze originali</button></div>' : ""}<span class="aiuto">Trascina il bordo destro di un'intestazione per allargarla.</span>${METRICHE.map((x) => `<label><input type="checkbox" data-cambia="cos-colonna" data-k="${x.k}" ${state.colCos.includes(x.k) ? "checked" : ""}> ${esc(x.titolo)}</label>`).join("")}</div></details>
      <button type="button" class="no-tel" data-az="cos-esporta" ${rows.length ? "" : "disabled"}>Esporta CSV</button>
      <span class="unito"><select data-cambia="criterio" aria-label="Quale scelta per ogni partita">${[["prob", "La più probabile"], ["valore", "La migliore per valore"]].map(([v, t]) => `<option value="${v}"${state.criterio === v ? " selected" : ""}>${t}</option>`).join("")}</select><button type="button" class="primario" data-az="cos-tutte" ${nuove ? "" : "disabled"}>Aggiungi ${nuove}</button></span></div>
    ${n.length ? `<div class="attivi">${n.map((x, i) => `<button type="button" class="filtro-on" data-az="f-togli" data-i="${i}">${esc(x.testo)} <span aria-hidden="true">×</span></button>`).join("")}<button type="button" class="piccolo" data-az="f-azzera">Azzera filtri</button></div>` : ""}
    ${!state.pool.length ? (state.caricamento ? scheletro() : vuoto("Nessuna scelta ancora da giocare."))
    : !rows.length ? vuoto("Nessuna scelta con questi filtri. Togline qualcuno qui sopra.")
    : telefono() ? `<div class="schede">${state.cosRows.slice(0, 120).map((x) => cardScelta(x)).join("")}</div>` : righeTabella(state.cosRows)}
    <p class="nota">${rows.length > MAX_RIGHE ? `Mostrate le prime ${MAX_RIGHE} di ${rows.length}: restringi i filtri.` : telefono() && rows.length > 120 ? `Mostrate le prime 120 di ${rows.length}: restringi i filtri.` : ""}</p>`;
  if (aperto && $("cos-colonne")) $("cos-colonne").open = true;
  applicaLarghezze(box.querySelector("table[data-tab]"));
  const t = box.querySelector(".tabella-box");
  if (t) t.scrollTop = sy;
}

// Una riga per sport: Tutti, i mercati di quello sport, Escludi.
function renderTipi() {
  const per = mercatiPerSport(state.pool), t = state.tipi;
  const ordine = ["Calcio", "Basket", "Pallavolo", ...Object.keys(per).filter((s) => !["Calcio", "Basket", "Pallavolo"].includes(s))].filter((s) => per[s] || t[s]);
  // i mercati scelti restano visibili anche se oggi non ci sono scelte
  const mercati = (s) => [...(per[s] || []), ...(t[s] || []).filter((m) => !(per[s] || []).some(([x]) => x.toLowerCase() === m.toLowerCase())).map((m) => [m, 0])];
  const chip = (s, v, testo, on, n = "") => `<button type="button" class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-az="tipo" data-s="${esc(s)}" data-v="${esc(v)}">${esc(testo)}${n ? ` <small>${n}</small>` : ""}</button>`;
  $("tipi-sintesi").textContent = descrivi(t) || "tutti i mercati";
  $("tipi-corpo").innerHTML = ordine.length ? `<p class="aiuto">Scegli i mercati da includere per ogni sport. Valgono per l'elenco qui sotto, per la Bolletta automatica e per le Scommesse consigliate di Oggi.</p>
    <div class="tipi-righe">${ordine.map((s) => {
      const l = t[s], tutti = !Array.isArray(l), nessuno = Array.isArray(l) && !l.length;
      return `<div class="tipi-riga"><span class="tipi-sport">${ICONE[s] || ""} ${esc(s)}</span><div class="chips">${chip(s, "tutti", "Tutti", tutti)}${mercati(s).map(([m, n]) => chip(s, m, m, !tutti && l.some((x) => x.toLowerCase() === m.toLowerCase()), n)).join("")}${chip(s, "nessuno", "Escludi", nessuno)}</div></div>`;
    }).join("")}</div>${descrivi(t) ? '<button type="button" class="piccolo" data-az="tipi-azzera">Tutti i mercati di tutti gli sport</button>' : ""}`
    : '<p class="aiuto">I mercati compaiono quando arrivano i pronostici.</p>';
}

export function renderCostruttore() {
  const box = $("v-costruttore");
  if (!box.firstChild) {
    box.innerHTML = `<details class="card tipi" id="tipi" ${descrivi(state.tipi) ? "" : "open"}><summary><b>Tipi di scommessa</b> <span class="muted" id="tipi-sintesi"></span></summary><div id="tipi-corpo"></div></details>
      <details class="card auto" id="auto" data-g="auto"><summary><b>Bolletta automatica</b> <span class="muted">dici la quota, l'app propone le combinazioni</span></summary>${htmlAuto()}</details>
      <div class="cos"><details class="filtri-box" id="filtri-box" ${innerWidth > 900 ? "open" : ""}><summary>Filtri <span id="cos-attivi" class="muted"></span></summary><div id="filtri" class="filtri"></div></details><div id="cos-ris" class="cos-ris"></div></div>`;
    renderProposte();
  }
  renderTipi();
  renderFiltri();
  renderRisultati();
}

const ridisegna = () => { document.activeElement?.blur?.(); renderFiltri(); renderRisultati(); };
azioni["f-chip"] = (d) => { setFil({ [d.c]: toggleIn(state.fil[d.c], d.v) }); ridisegna(); };
azioni["f-giorno"] = (d) => { setFil({ giorno: d.g }); ridisegna(); };
azioni["f-preset"] = (d) => { azzera(); setFil(PRESET[Number(d.i)][1]); ridisegna(); };
azioni["f-azzera"] = () => { azzera(); ridisegna(); };
azioni["f-togli"] = (d) => { setFil(state.cosAttivi[Number(d.i)].togli); ridisegna(); };
const salvaTipi = (t) => { state.tipi = t; save("pronos.tipi", t); state.proposte = null; renderTipi(); renderFiltri(); renderRisultati(); renderProposte(); };
azioni.tipo = (d) => salvaTipi(cambia(state.tipi, d.s, d.v));
azioni["tipi-azzera"] = () => salvaTipi({});
azioni["cos-larghezze"] = () => { azzeraLarghezze("costruttore"); renderRisultati(); };
azioni["f-ordina"] = (d) => {
  const s = state.fil.sort, desc = ["prob", "valore", "consenso"].includes(d.c) || d.c.startsWith("m_");
  setFil({ sort: s.col === d.c ? { col: s.col, dir: s.dir === "asc" ? "desc" : "asc" } : { col: d.c, dir: desc ? "desc" : "asc" } });
  renderRisultati();
};
azioni["f-mio"] = (d) => { setFil({ ...defaultFilters(), ...state.filSalvati[Number(d.i)].f }); ridisegna(); };
azioni["f-mio-via"] = (d) => {
  const prima = state.filSalvati;
  const metti = (l) => { state.filSalvati = l; save("pronos.filtrisalvati", l); renderFiltri(); };
  metti(prima.filter((_, i) => i !== Number(d.i)));
  toast("Filtro eliminato", "Annulla", () => metti(prima));
};
azioni["f-salva"] = async () => {
  if (!attivi().length) { toast("Imposta almeno un filtro prima di salvarlo"); return; }
  const nome = await chiedi({ titolo: "Salva questi filtri", testo: attivi().map((x) => x.testo).join(" · "), campo: "", ok: "Salva" });
  if (!nome) return;
  const { giorno, ...f } = state.fil; // il giorno cambia: non si salva
  state.filSalvati = [...state.filSalvati.filter((x) => x.nome !== nome), { nome, f }];
  save("pronos.filtrisalvati", state.filSalvati);
  renderFiltri();
  toast("Filtri salvati");
};
scritture.filtro = (d, el) => { setFil({ [d.f]: el.value }); renderRisultati(); };
cambi.filtro = (d, el) => { if (el.type === "checkbox") { setFil({ [d.f]: el.checked }); renderRisultati(); } };
cambi.criterio = (d, el) => { state.criterio = el.value; save("pronos.criterio", el.value); renderRisultati(); };
cambi["cos-colonna"] = (d) => { state.colCos = toggleIn(state.colCos, d.k); save("pronos.coscolonne", state.colCos); renderRisultati(); };
azioni["cos-esporta"] = () => {
  const { colonne, righe } = esportaScelte(filtrate());
  scarica(`scelte_${isoGiorno(new Date())}.csv`, csvExcel(colonne, righe), "text/csv;charset=utf-8");
};
azioni["cos-tutte"] = async () => {
  const gambe = migliorePerPartita(filtrate(), state.criterio).filter((r) => !inMultipla(r)).map(gambaDa);
  if (gambe.length > 15 && !(await chiedi({ titolo: "Aggiungere tutti?", testo: `Stai per aggiungere ${gambe.length} eventi alla multipla.`, ok: "Aggiungi" }))) return;
  const prima = state.legs;
  state.legs = [...prima, ...gambe.filter((g) => !prima.some((l) => sameLeg(l, g)))];
  disegna.tutto();
  toast(`${plur(gambe.length, "evento aggiunto", "eventi aggiunti")}`, "Annulla", () => { state.legs = prima; disegna.tutto(); });
};

const setAuto = (k, v) => { state.auto = { ...state.auto, [k]: v }; save("pronos.auto", state.auto); };
scritture.auto = (d, el) => setAuto(d.f, el.value);
cambi.auto = (d, el) => setAuto(d.f, el.type === "checkbox" ? el.checked : el.value);
azioni.auto = () => {
  const a = state.auto, ob = num(a.obiettivo);
  if (!(ob > 1)) { toast("Scrivi una quota obiettivo maggiore di 1"); return; }
  state.proposte = proponi(a.soloFiltrate ? applyFilters(ammesse(), { ...state.fil, escludiInMultipla: false }) : ammesse(),
    { obiettivo: ob, gambe: Number(a.gambe) || 0, ...criteriAuto() });
  renderProposte();
};
azioni["auto-usa"] = (d) => {
  const prima = state.legs;
  state.legs = state.proposte[Number(d.i)].scelte.map(gambaDa);
  disegna.tutto();
  toast("Combinazione messa in multipla", prima.length ? "Annulla" : "", prima.length ? () => { state.legs = prima; disegna.tutto(); } : null);
};
