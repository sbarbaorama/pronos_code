// Crea bolletta, scheda «Sistema»: quattro modi di scegliere (Escono insieme, Con copertura, Probabile + quota alta, Da zero) e il riepilogo dei conti.
// Sul telefono ogni partita e' una scheda; sugli schermi piu' larghi e' una riga di tabella, con i dettagli che si aprono sotto.
import { $, esc, state, load, save, azioni, cambi, scritture, disegna, toast, linkPartita, nomeLega, quandoHtml, vuoto, scheletro, telefono, fmtN, fmtQuota, fmtEuro, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num, arrotondaQuota } from "../slip.js";
import { contiMulti } from "../multiesiti.js";
import { buildUrl, sistemaParams } from "../bankbet.js";
import { apriBankbet } from "../apri.js";
import { SEMPLICI, COPERTURE, MIN_SISTEMA, MAX_COLONNA, partiteSistema, adatte, iniziali, proposta, migliorFissa, suggerisciPartita, suggerisci, copertura, tuttiGliIds, analisi, alternative, alternativeAlta, conti, nomeEsito, mercatoEsito, testoGiocata } from "../sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

const MODI = [["insieme", "Escono insieme", "pronostici che possono uscire tutti"], ["copertura", "Con copertura", "gol, punteggi e il pronostico che ti salva"], ["alta", "Probabile + quota alta", "esce di rado, ma paga molto"], ["zero", "Da zero", "scegli tu partite e pronostici"]];
const FORME = { insieme: [["2", "2 per partita"], ["misto", "Misto 3 e 2"], ["3", "3 per partita"]], copertura: [["2", "1 più copertura"], ["misto", "Misto"], ["3", "2 più copertura"]] };
const ZERO_COP = [["con", "Con copertura"], ["senza", "Senza copertura"]];
const PARTITE = [4, 5, 6, 7, 8], MAX_FISSE = 4;
const TANTE = 500; // colonne oltre le quali si suggerisce una fissa in piu'
const MAX_GRUPPI = 6; // gruppi mostrati per ogni multi esiti, dal piu' probabile

// Quello che si ricorda nel browser. "zero" e "quote" (quelle di Sisal, per partita e pronostico) sono scritti a mano; nei due modi
// automatici le scelte si rifanno dai dati finche' non si tocca qualcosa (scelte = null).
const st = { modo: "insieme", n: 5, f: 0, forma: "misto", formaCop: "3", tipo: COPERTURE[0], cent: 0.05, giorno: null, zero: {}, zeroN: "3", zeroCop: "con", quote: {}, scelte: null, ...load("pronos.sistema", {}) };
const salva = () => save("pronos.sistema", st);
let cerca = "", partite = [], calcolate = -1, primaScheda = null, aperta = null; // aperta: la partita con i dettagli aperti nella tabella
const aperte = new Set();

const formaAttiva = () => ({ copertura: st.formaCop, alta: "2" }[st.modo] ?? st.forma); // "alta" ha sempre due pronostici
const nFisse = () => Math.min(st.f, st.n - 1);
const attivo = () => state.vista === "costruttore" && state.creaModo === "sistema";
export const sistemaAttivo = attivo;
export const girevoleAttivo = () => state.vista === "costruttore" && state.creaModo === "girevole";
export const multiAttivo = () => state.vista === "costruttore" && state.creaModo === "multiesiti";
export const pareggiAttivo = () => state.vista === "costruttore" && state.creaModo === "pareggi";
export const setAttivo = () => state.vista === "costruttore" && state.creaModo === "set";
export const combinateAttivo = () => state.vista === "costruttore" && state.creaModo === "combinate";
const trova = (ref) => partite.find((m) => m.ref === ref);
// La scelta delle coppie prova molte combinazioni e serve piu' volte a ogni disegno: si rifa' solo se cambiano dati, partite o modo.
let memoria = { chi: null, lista: [] };
function adattePerModo() {
  const chi = `${calcolate}|${partite.length}|${st.modo}`;
  if (memoria.chi !== chi) memoria = { chi, lista: adatte(partite, st.modo) };
  return memoria.lista;
}

// Partite ancora da giocare dei campionati scelti, rifatte solo quando cambiano i dati.
function leggi() {
  if (calcolate === state.calcolato) { partite = partite.filter((m) => !iniziata(m.quando)); return; }
  calcolate = state.calcolato;
  partite = filtraPerLega(partiteSistema(state.grezze), new Set(state.legheSel)).filter((m) => !iniziata(m.quando));
  // le quote scritte per partite che non ci sono piu' si dimenticano (senza dati non si tocca niente)
  const vive = new Set(partiteSistema(state.grezze).map((m) => m.ref));
  if (vive.size) st.quote = Object.fromEntries(Object.entries(st.quote).filter(([ref]) => vive.has(ref)));
}

const giorni = () => [...new Set((st.modo === "zero" ? partite : adattePerModo().map((x) => x.m)).map((m) => m.giorno))].sort();
// Giorno in uso: quello scelto se c'e' ancora, altrimenti il primo con abbastanza partite, altrimenti tutti ("").
function giornoAttivo() {
  const g = giorni();
  if (st.giorno === "" || g.includes(st.giorno)) return st.giorno;
  if (st.modo === "zero") return "";
  const l = adattePerModo();
  return g.find((x) => l.filter((y) => y.m.giorno === x).length >= st.n - nFisse()) ?? "";
}
const delGiorno = (l, di) => { const g = giornoAttivo(); return g ? l.filter((x) => di(x) === g) : l; };
const proposte = () => delGiorno(adattePerModo(), (x) => x.m.giorno);

// {ref: {ids, cop}} del modo in uso, solo con partite ancora da giocare.
function scelte() {
  // una proposta modificata su partite ormai iniziate (di ieri, per esempio) non serve piu': si riparte da una nuova
  if (st.scelte && partite.length && Object.keys(st.scelte).length && !Object.keys(st.scelte).some(trova)) st.scelte = null;
  const s = st.modo === "zero" ? st.zero : st.scelte ?? proposta(proposte(), delGiorno(partite, (m) => m.giorno), st.modo, st.n, nFisse(), formaAttiva(), st.tipo);
  return Object.fromEntries(Object.entries(s).filter(([ref]) => trova(ref)));
}
const scrivi = (s) => { if (st.modo === "zero") st.zero = s; else st.scelte = s; salva(); };

const quotaMia = (m, id) => st.quote[m.ref]?.[id] ?? null;
const quota = (m, id) => quotaMia(m, id) ?? m.es[id].q;
const stimata = (m, id) => /^[MT]/.test(id) && !quotaMia(m, id); // multi esiti e multigol: Bet365 non da' la quota
const quotaTesto = (m, id) => { const q = quota(m, id); return q ? `${stimata(m, id) ? "≈" : ""}${fmtQuota(q)}` : "–"; };
const gambe = (s = scelte()) => partite.filter((m) => s[m.ref]?.ids.length).map((m) => { const ids = tuttiGliIds(m, s[m.ref]); return { m, ids, quote: ids.map((id) => quota(m, id)) }; });

export const pct = (p) => (p === null ? "–" : p <= 0 ? "mai" : p > 0.995 && p < 1 - 1e-9 ? "oltre 99%" : p >= 0.1 ? `${Math.round(p * 100)}%` : p >= 0.01 ? `${fmtN(p * 100, 1)}%` : `1 su ${Math.round(1 / p).toLocaleString("it-IT")}`);
export const euro = (v) => (v === null ? "–" : `${v.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
export const punti = (t) => esc(t.replaceAll(" / ", " · "));

// --- una partita -------------------------------------------------------------------------------
function griglia(m, a) {
  return `<div class="si-g" role="img" aria-label="${esc(`Pronostici che escono per ogni risultato da 0-0 a 4-4. ${a.buchi.length ? `Scoperti: ${a.buchi.join(", ")}` : "Nessun risultato scoperto"}`)}"><i></i>${[0, 1, 2, 3, 4].map((j) => `<i>${j}</i>`).join("")}${a.presi.map((r, i) => `<i>${i}</i>${r.map((h, j) => `<span class="h${Math.min(3, h)}" title="${i}-${j}: ${plur(h, "pronostico", "pronostici")}">${h}</span>`).join("")}`).join("")}</div>`;
}
const troppoCoperta = (a, ids) => a.almenoUno > 0.97 && a.ripaga !== null && a.ripaga < 0.9 && ids.length > 1;
const TROPPO = '<div class="giallo">Così giochi quasi tutti i risultati, ma spesso l\'incasso è più basso della puntata. Meglio togliere un pronostico.</div>';
function htmlAnalisi(m, ids, cop) {
  // la copertura esce quando gli altri perdono: il colpo pieno si conta sui pronostici principali
  const a = analisi(m, ids, ids.map((id) => quota(m, id))), princ = ids.filter((id) => id !== cop), t = cop ? analisi(m, princ) : a, coperto = 1 - a.almenoUno < 0.005;
  const soloCorner = ids.every((id) => id[0] === "C"), conCorner = ids.some((id) => id[0] === "C");
  return `<div class="si-pie"><div class="si-t"><p>Risultato esatto previsto: <b>${m.esatto[0]}</b> (${Math.round(m.esatto[1] * 100)}%).</p><p>Almeno uno esce nel <b class="pos">${Math.round(a.almenoUno * 100)}%</b> dei casi.</p>
    ${ids.length > 1 && a.ripaga !== null ? `<p>Incassi almeno quanto giochi sulla partita nel <b class="${a.ripaga < 0.3 ? "neg" : "pos"}">${Math.round(a.ripaga * 100)}%</b> dei casi.</p>` : ""}
    ${troppoCoperta(a, ids) ? TROPPO : ""}
    ${conCorner ? `<p>I corner non dipendono dal risultato${soloCorner ? "" : ": la tabella conta solo gli altri pronostici"}.</p>` : ""}
    ${soloCorner ? "" : `<p>${coperto || !a.buchi.length ? "Nessun risultato probabile resta scoperto." : `Restano scoperti <b class="neg">${a.buchi.join(", ")}</b>${a.altriBuchi ? " e altri" : ""}.`}</p>`}
    ${princ.length > 1 ? `<p>${t.tutti > 0.005 ? `${princ.length === 2 ? "I due pronostici escono insieme" : "Escono tutti"}${soloCorner ? "" : ` con <b class="pos">${t.pieni.join(", ")}</b>`} (${Math.round(t.tutti * 100)}%).` : "Non possono uscire tutti insieme."}</p>` : ""}</div>${soloCorner ? "" : griglia(m, a)}</div>`;
}
function htmlCoperture(m, scelta) {
  if (scelta.fissa) return "";
  const s = suggerisci(m, scelta.ids), on = copertura(m, scelta), k = scelta.ids.length + 1;
  if (!s.length) return scelta.ids.length && analisi(m, scelta.ids).almenoUno < 0.98 ? '<div class="si-con"><h4>Nessuna copertura conviene: quelle possibili pagano meno di quanto giochi sulla partita, salvano pochi casi o ti farebbero giocare quasi tutti i risultati.</h4></div>' : "";
  return `<div class="si-con"><h4>Se ${scelta.ids.length === 1 ? "perde" : "perdono"} ${scelta.ids.map((id) => `<b>${punti(nomeEsito(m, id))}</b>`).join(" e ")}, puoi coprirti con:</h4>
    ${s.map((x) => `<button type="button" class="${x.id === on ? "on" : ""}" aria-pressed="${x.id === on}" data-az="sis-cop" data-ref="${esc(m.ref)}" data-t="${esc(x.tipo)}"><span><small>${esc(x.tipo)}${x.id[0] === "M" ? ` · ${mercatoEsito(x.id)}` : ""}</small><b>${punti(nomeEsito(m, x.id))}</b></span>
      <span>ti salva nel <b>${Math.round(x.s * 100)}%</b> di quei casi<small>se esce solo lei riprendi ${fmtEuro(quota(m, x.id) / k)} per ogni euro</small></span><i>${quotaTesto(m, x.id)}</i></button>`).join("")}</div>`;
}
// Multigol e corner da giocare al posto del primo pronostico, con un tocco.
function htmlAlternative(m, scelta) {
  const alta = st.modo === "alta", l = alta && scelta.ids[0]?.[0] === "M" ? [] : (alta ? alternativeAlta : alternative)(m, scelta.ids);
  return l.length ? `<div class="si-con si-mk"><h4>Al posto di <b>${punti(nomeEsito(m, scelta.ids[0]))}</b> puoi giocare:</h4><div class="chips">${l.map((id) => `<button type="button" data-az="sis-alt" data-ref="${esc(m.ref)}" data-id="${esc(id)}">${punti(nomeEsito(m, id))}<small>${Math.round(m.es[id].p * 100)}% · ${quotaTesto(m, id)}</small></button>`).join("")}</div></div>` : "";
}
const htmlAiuti = (m, scelta) => (["copertura", "zero"].includes(st.modo) ? htmlCoperture(m, scelta) : "") + (["copertura", "alta"].includes(st.modo) ? htmlAlternative(m, scelta) : "");
function htmlQuote(m, ids) {
  const manca = ids.some((id) => !quota(m, id));
  return `<details class="si-det" data-g="q|${esc(m.ref)}" ${manca ? "open" : ""}><summary>Scrivi le quote di Sisal</summary>${manca ? '<div class="giallo">Manca una quota: senza, gli incassi non si possono calcolare.</div>' : ""}
    <div class="si-quote">${ids.map((id) => `<label>${punti(nomeEsito(m, id))}<input inputmode="decimal" autocomplete="off" data-cambia="sis-quota" data-ref="${esc(m.ref)}" data-id="${esc(id)}" value="${quotaMia(m, id) ? fmtQuota(quotaMia(m, id)) : ""}" placeholder="${m.es[id].q ? quotaTesto(m, id) : "quota"}"></label>`).join("")}</div></details>`;
}
function htmlMercati(m, ids) {
  const b = (id) => `<button type="button" class="${ids.includes(id) ? "on" : ""}" aria-pressed="${ids.includes(id)}" data-az="sis-esito" data-ref="${esc(m.ref)}" data-id="${esc(id)}">${punti(nomeEsito(m, id))}<small>${Math.round(m.es[id].p * 100)}% · ${quotaTesto(m, id)}</small></button>`;
  const gruppo = (t, l) => `<h4>${t}</h4><div class="chips">${l.map(b).join("")}</div>`;
  const del = (t) => Object.keys(m.es).filter((id) => id.startsWith(t));
  const multi = [1, 2, 3, 4, 5].map((n) => {
    const l = Object.keys(m.es).filter((id) => id.startsWith(`M${n}|`)).sort((x, y) => m.es[y].p - m.es[x].p);
    return gruppo(`Multi esiti ${n}`, l.filter((id, i) => i < MAX_GRUPPI || ids.includes(id)));
  });
  return `<details class="si-det si-mk" data-g="m|${esc(m.ref)}"><summary>${ids.length ? "Cambia o aggiungi pronostici" : "Scegli i pronostici"}</summary>${gruppo("Esito", SEMPLICI.slice(0, 6))}${gruppo("Gol", SEMPLICI.slice(6))}${gruppo("Multigol", del("T"))}${del("C").length ? gruppo("Corner", [...del("C+"), ...del("C-")]) : "<h4>Corner</h4><p class=\"aiuto\">Bet365 non dà le quote dei corner per questa partita.</p>"}${multi.join("")}</details>`;
}
function scheda(m, scelta, proposti) {
  const ids = scelta ? tuttiGliIds(m, scelta) : [], cop = copertura(m, scelta), zero = st.modo === "zero", fissa = !!scelta?.fissa;
  const nome = (id) => (id === cop ? "Copertura" : fissa && ids.includes(id) ? "Fissa" : st.modo === "insieme" && id === proposti?.[0] ? "Favorevole"
    : ["copertura", "alta"].includes(st.modo) && proposti?.includes(id) ? (id === proposti[0] ? "Più probabile" : `Quota alta${id[0] === "M" && st.modo !== "alta" ? ` · ${mercatoEsito(id)}` : ""}`) : mercatoEsito(id));
  // nei modi automatici restano in vista anche i pronostici proposti e spenti, da riaccendere con un tocco
  const mostra = !scelta ? [] : [...new Set([...(zero ? [] : proposti || []), ...ids])];
  return `<article class="si-p ${scelta ? "" : "fuori"}"><div class="si-r"><input type="checkbox" data-cambia="sis-partita" data-k="${esc(m.ref)}" ${scelta ? "checked" : ""} aria-label="${esc(`Metti nel sistema ${m.partita}`)}">
      <div class="t"><small>${quandoHtml(m.quando)} · ${esc(nomeLega(m.lega))}</small>${linkPartita(m.ref, m.partita)}</div>${ids.length > 1 ? `<span class="si-n">${ids.length} esiti</span>` : ""}${scelta ? `<button type="button" class="chip ${fissa ? "on" : ""}" aria-pressed="${fissa}" title="Un solo pronostico, uguale in tutte le colonne" data-az="sis-fissa" data-ref="${esc(m.ref)}">Fissa</button>` : ""}</div>
    ${mostra.length ? `<div class="si-e ${mostra.length > 3 || zero ? "libera" : ""}">${mostra.map((id) => { const on = ids.includes(id); return `<button type="button" class="${on ? "on" : ""}${id === cop ? " cop" : ""}" aria-pressed="${on}" data-az="sis-esito" data-ref="${esc(m.ref)}" data-id="${esc(id)}"><small>${nome(id)}</small><b>${punti(nomeEsito(m, id))}</b><i><em>${Math.round(m.es[id].p * 100)}%</em>${quotaTesto(m, id)}</i></button>`; }).join("")}</div>` : ""}
    ${zero && scelta ? htmlUna(m, scelta) : ""}
    ${ids.length ? htmlAnalisi(m, ids, cop) + htmlAiuti(m, scelta) + htmlQuote(m, ids) : ""}${scelta ? htmlMercati(m, ids) : ""}</article>`;
}

// --- tabella (schermi larghi) --------------------------------------------------------------------
const TITOLI = { insieme: ["Favorevole", "Gol", "Multi esiti"], copertura: ["Più probabile", "Quota alta", "Copertura"], alta: ["Più probabile", "Quota alta", ""], zero: ["Pronostici scelti", "", ""] };
const FRECCIA = '<svg class="ico" aria-hidden="true"><use href="#i-giu"/></svg>';
const spuntaPartita = (m, dentro) => `<input type="checkbox" data-cambia="sis-partita" data-k="${esc(m.ref)}" ${dentro ? "checked" : ""} aria-label="${esc(`Metti nel sistema ${m.partita}`)}">`;
const oraPartita = (m) => `<time title="${esc(`${nomeGiorno(m.giorno)}, ${m.quando.slice(11, 16)}`)}">${giornoAttivo() || giorni().length < 2 ? "" : `<small>${m.giorno.slice(8, 10)}/${m.giorno.slice(5, 7)}</small>`}${m.quando.slice(11, 16)}</time>`;
const cella = (m, id, on, cop) => `<button type="button" class="${on ? "on" : ""}${cop ? " cop" : ""}" aria-pressed="${on}" title="${on ? "Togli" : "Rimetti"} ${punti(nomeEsito(m, id))}" data-az="sis-esito" data-ref="${esc(m.ref)}" data-id="${esc(id)}"><b>${punti(nomeEsito(m, id))}</b><span>${Math.round(m.es[id].p * 100)}%<i>${quotaTesto(m, id)}</i></span></button>`;
// I dettagli di una partita: i numeri con la griglia, le coperture e le alternative, le quote e gli altri pronostici.
function htmlDettagli(m, scelta) {
  const ids = tuttiGliIds(m, scelta), cop = copertura(m, scelta);
  if (!ids.length) return `<div class="si-dt"><div class="si-dd">${htmlMercati(m, ids)}</div></div>`;
  const a = analisi(m, ids, ids.map((id) => quota(m, id))), princ = ids.filter((id) => id !== cop), t = cop ? analisi(m, princ) : a;
  const soloCorner = ids.every((id) => id[0] === "C"), conCorner = ids.some((id) => id[0] === "C"), nessuno = !a.buchi.length || 1 - a.almenoUno < 0.005;
  const fatti = [["Risultato esatto previsto", m.esatto[0], "", `${Math.round(m.esatto[1] * 100)}%`], ["Ne esce almeno uno", `${Math.round(a.almenoUno * 100)}%`, "pos"],
    ids.length > 1 && a.ripaga !== null && ["Riprendi la puntata", `${Math.round(a.ripaga * 100)}%`, a.ripaga < 0.3 ? "neg" : "pos"],
    princ.length > 1 && [princ.length === 2 ? "Escono entrambi" : "Escono tutti", t.tutti > 0.005 ? `${Math.round(t.tutti * 100)}%` : "mai", "", t.tutti > 0.005 && !soloCorner ? t.pieni.join(", ") : ""],
    !soloCorner && ["Risultati scoperti", nessuno ? "nessuno" : `${a.buchi.join(", ")}${a.altriBuchi ? " e altri" : ""}`, nessuno ? "pos" : "neg"]].filter(Boolean);
  return `<div class="si-dt"><div><div class="si-an"><dl>${fatti.map(([nome, v, c, con]) => `<div><dt>${nome}</dt><dd><b class="${c}">${v}</b>${con ? ` <small>${con}</small>` : ""}</dd></div>`).join("")}</dl>${soloCorner ? "" : `<div class="si-gr">${griglia(m, a)}<small>casa in verticale, ospite in orizzontale</small></div>`}</div>
      ${troppoCoperta(a, ids) ? TROPPO : ""}${conCorner ? `<p class="nota">I corner non dipendono dal risultato${soloCorner ? "" : ": la griglia conta solo gli altri pronostici"}.</p>` : ""}</div>
    <div>${htmlAiuti(m, scelta)}</div><div class="si-dd">${htmlQuote(m, ids)}${htmlMercati(m, ids)}</div></div>`;
}
function riga(m, scelta, proposti) {
  const ids = tuttiGliIds(m, scelta), cop = copertura(m, scelta), fissa = !!scelta.fissa, su = aperta === m.ref, r = esc(m.ref);
  const zero = st.modo === "zero", mostra = fissa || zero ? ids : [...new Set([...(proposti || []), ...ids])];
  const apri = `data-az="sis-apri" data-ref="${r}" aria-expanded="${su}"`;
  return `<div class="si-tr ${su ? "aperta" : ""}"><div class="si-tg">${spuntaPartita(m, true)}${oraPartita(m)}<div class="si-tn">${linkPartita(m.ref, m.partita)}<small>${esc(nomeLega(m.lega))}</small></div>
      ${zero && !ids.length ? htmlUna(m, scelta) : `<div class="si-tv">${mostra.map((id) => cella(m, id, ids.includes(id), id === cop)).join("") || `<button type="button" ${apri}><b>Scegli i pronostici</b></button>`}</div>`}
      <b class="si-tp">${ids.length ? `${Math.round(analisi(m, ids).almenoUno * 100)}%` : "–"}</b><button type="button" class="si-tf ${fissa ? "on" : ""}" aria-pressed="${fissa}" title="Un solo pronostico, uguale in tutte le colonne" data-az="sis-fissa" data-ref="${r}">Fissa</button>
      ${ids.some((id) => !quota(m, id)) ? `<button type="button" class="si-ta manca" ${apri} aria-label="${esc(`Manca una quota: dettagli di ${m.partita}`)}" title="Manca una quota">` : `<button type="button" class="si-ta" ${apri} aria-label="${esc(`Dettagli di ${m.partita}`)}" title="Dettagli">`}${FRECCIA}</button>${zero && ids.length ? htmlUna(m, scelta) : ""}</div>${su ? htmlDettagli(m, scelta) : ""}</div>`;
}
const rigaAltra = (m, proposti) => `<label class="si-al">${spuntaPartita(m, false)}${oraPartita(m)}<span class="tronca"><b>${esc(m.partita)}</b> <small>${esc(nomeLega(m.lega))}</small></span><span class="tronca muted">${(st.modo === "zero" ? [] : proposti || []).map((id) => `${punti(nomeEsito(m, id))} <i>${quotaTesto(m, id)}</i>`).join(" + ")}</span></label>`;
const tabella = (righe) => `<div class="si-tb"><div class="si-tg si-th"><span></span><span>Ora</span><span>Partita</span><div class="si-tv">${TITOLI[st.modo].map((t) => `<span>${t}</span>`).join("")}</div><span title="Probabilità che esca almeno uno dei pronostici">Ne esce uno</span><span></span><span></span></div>${righe}</div>`;
// "Da zero": quanti pronostici per partita (copertura compresa) e il pulsante che li propone per le partite spuntate.
const ZERO_N = [["2", "2"], ["3", "3"]];
const SUGGERISCI = '<button type="button" class="primario" data-az="sis-suggerisci" title="Riempie le partite spuntate, tranne quelle impostate una per una">Suggerisci per tutte</button>';
// Le stesse scelte per una partita sola: finche' non si toccano seguono quelle generali. Una fissa ha solo il pulsante, che ripropone il pronostico piu' sicuro.
const opzioni = (x) => ({ n: x?.n ?? st.zeroN, con: x?.con ?? st.zeroCop });
function htmlUna(m, x) {
  const o = opzioni(x), r = esc(m.ref);
  const menu = (t, a, l, v) => `<select aria-label="${esc(`${t}, ${m.partita}`)}" data-cambia="sis-una" data-ref="${r}" data-a="${a}">${l.map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${n}</option>`).join("")}</select>`;
  return `<div class="si-ps">${x.fissa ? "" : menu("Copertura", "con", ZERO_COP, o.con) + menu(`Numero di pronostici${o.con === "con" ? ", copertura compresa" : ""}`, "n", [["2", "2 pronostici"], ["3", "3 pronostici"]], o.n)}<button type="button" data-az="sis-una" data-ref="${r}" aria-label="${esc(`Suggerisci i pronostici di ${m.partita}`)}">${x.fissa ? "Suggerisci la fissa" : "Suggerisci"}</button></div>`;
}
// I comandi in una riga sola: il modo e i menu a tendina con le stesse scelte del telefono. "chiaro": il valore si capisce da solo, il nome del menu resta per i lettori di schermo.
function htmlComandi(g) {
  const menu = (t, az, l, v, chiaro = false) => `<label title="${t}"><span class="${chiaro ? "sr" : ""}">${t}</span><select data-cambia="sis-menu" data-a="${az}">${l.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  return `<div class="si-cm"><div class="si-md" role="group" aria-label="Come scegliere i pronostici">${MODI.map(([k, t, d]) => `<button type="button" class="${st.modo === k ? "on" : ""}" aria-pressed="${st.modo === k}" title="${esc(d)}" data-az="sis-modo" data-v="${k}">${t}</button>`).join("")}</div>
    ${g.length > 1 ? menu("Giorno", "sis-giorno", sceltaGiorni(g), giornoAttivo(), true) : ""}${st.modo === "zero" ? "" : menu("Partite", "sis-n", sceltaPartite(), String(st.n)) + menu("Fisse", "sis-f", sceltaFisse().map(([k]) => [k, k]), String(nFisse())) + (FORME[st.modo] ? menu("Esiti da giocare", "sis-forma", FORME[st.modo], formaAttiva(), true) : "")}${st.modo === "copertura" ? menu("Copertura", "sis-tipo", COPERTURE.map((t) => [t, t]), st.tipo) : ""}${st.modo === "zero" ? menu("Copertura", "sis-zero-cop", ZERO_COP, st.zeroCop, true) + menu(st.zeroCop === "con" ? "Pronostici, copertura compresa" : "Pronostici per partita", "sis-zero-n", ZERO_N, st.zeroN) + SUGGERISCI : ""}
    ${st.modo !== "zero" && st.scelte ? '<button type="button" class="si-rf" data-az="sis-rifai">Torna alla proposta</button>' : ""}</div>`;
}

// --- riepilogo ---------------------------------------------------------------------------------
export const barra = (t, p) => `<div class="si-b"><div><span>${t}</span><b>${pct(p)}</b></div><u><i style="width:${p > 0 ? Math.max(p * 100, 0.6) : 0}%"></i></u></div>`;
// Quanto si incassa se esce una colonna sola, dalla peggiore alla migliore. Con una colonna in tutto e' gia' l'incasso massimo.
export const unaColonna = (c) => (c.colonne > 1 && c.una ? `<div class="si-max"><span>Se indovini una sola colonna<small>vincita minima e massima</small></span><b>${euro(c.una[0]) === euro(c.una[1]) ? euro(c.una[0]) : `${euro(c.una[0])} – ${euro(c.una[1])}`}</b></div>` : "");
export function htmlRiepilogo() {
  const g = gambe(), c = conti(g, st.cent);
  if (!g.length) return '<div class="si-ri"><h3>Il tuo sistema</h3><p class="muted">Scegli le partite e i loro pronostici.</p></div>';
  const note = [c.partite < 2 && "Serve almeno un'altra partita.", c.spesa < MIN_SISTEMA - 1e-9 && `Sotto i ${MIN_SISTEMA} € minimi di Sisal: metti almeno ${fmtN(Math.ceil(MIN_SISTEMA / c.colonne * 100 - 1e-9) / 100)} € a colonna.`,
    c.mancano && `${plur(c.mancano, "quota mancante", "quote mancanti")}: scrivila nella partita.`, c.colonnaMax > MAX_COLONNA && `Una colonna può superare i ${MAX_COLONNA.toLocaleString("it-IT")} € che Sisal paga al massimo.`].filter(Boolean);
  const lunghi = Math.max(...g.map((x) => x.ids.length)), fisse = g.filter((x) => x.ids.length === 1).length;
  if (c.colonne > TANTE) note.push(`Sono tante colonne: con una fissa al posto di una partita da ${lunghi} esiti la spesa scende a ${euro(c.spesa / lunghi)}.`);
  const stimate = g.some((x) => x.ids.some((id) => stimata(x.m, id)));
  return `<div class="si-ri"><h3>Il tuo sistema</h3><div class="si-sp"><div><small>Spesa</small><b>${euro(c.spesa)}</b></div><label>€ a colonna<input inputmode="decimal" autocomplete="off" data-cambia="sis-cent" value="${fmtN(st.cent)}"></label></div>
    <p class="muted">${g.map((x) => x.ids.length).join(" × ")} = ${plur(c.colonne, "colonna", "colonne")}${fisse ? `, ${plur(fisse, "fissa", "fisse")}` : ""}</p>${note.map((t) => `<div class="giallo">${esc(t)}</div>`).join("")}
    ${htmlCassa("sistema", { pezzi: c.colonne, sistema: true, resa: contiMulti(g, st.cent).torna, unita: "a colonna" })}
    <h3>Quanto è probabile</h3>${barra("Vincere almeno una colonna", c.vincere)}${barra("Riprendere la spesa", c.riprendere)}${barra("Incassare 10 volte la spesa", c.dieci)}
    ${unaColonna(c)}<div class="si-max"><span>Incasso massimo<small>${c.pMax === null ? "" : pct(c.pMax)}</small></span><b class="${c.max !== null && c.max < c.spesa ? "neg" : "pos"}">${euro(c.max)}</b></div>
    <button type="button" class="primario" data-az="sis-invia" ${c.partite < 2 ? "disabled" : ""}>Invia a BankBet</button>
    <button type="button" data-az="sis-copia">Copia le giocate</button>
    <p class="nota">${stimate ? "≈ quota di multi esiti e multigol stimata dalle quote Bet365. " : ""}Prima di giocare controlla le quote su Sisal.</p></div>`;
}

// --- pagina ------------------------------------------------------------------------------------
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
const sceltaGiorni = (g) => [["", "Tutti"], ...g.map((x) => [x, nomeGiorno(x)])];
const sceltaPartite = () => PARTITE.map((n) => [String(n), String(n)]);
const sceltaFisse = () => Array.from({ length: Math.min(MAX_FISSE, st.n - 1) + 1 }, (_, n) => [String(n), n ? String(n) : "Nessuna"]);
const campo = (t, h) => `<div><span class="et">${t}</span>${h}</div>`;

function htmlElenco() {
  const s = scelte(), prop = new Map(st.modo === "zero" ? [] : adattePerModo().map((x) => [x.m.ref, x.ids]));
  const dentro = partite.filter((m) => s[m.ref]).sort((a, b) => a.quando.localeCompare(b.quando));
  const q = cerca.trim().toLowerCase();
  const altre = (st.modo === "zero" ? delGiorno([...partite].sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it")), (m) => m.giorno) : proposte().map((x) => x.m)).filter((m) => !s[m.ref]);
  const viste = q ? altre.filter((m) => `${m.partita} ${m.lega}`.toLowerCase().includes(q)) : altre;
  const tel = telefono(), una = tel ? scheda : riga, altra = tel ? (m) => scheda(m, null) : rigaAltra;
  return { dentro: dentro.map((m) => una(m, s[m.ref], prop.get(m.ref))).join("") || vuoto("Nessuna partita scelta. Spunta una partita qui sotto."),
    altre: viste.map((m) => altra(m, prop.get(m.ref))).join("") || vuoto(q ? "Nessuna partita con questo nome." : "Nessun'altra partita."), n: altre.length };
}
const htmlCerca = () => `<input type="search" class="si-cerca" data-scrivi="sis-cerca" value="${esc(cerca)}" placeholder="Cerca squadra o campionato" aria-label="Cerca una partita da mettere nel sistema">`;
const titoloAltre = (n) => `${st.modo === "zero" ? "Partite da scegliere" : "Altre partite adatte"} (${n})`;

export function renderSistema(forza = false) {
  const box = $("cos-sistema");
  if (!box) return;
  const a = document.activeElement;
  if (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox") return; // l'utente sta scrivendo
  leggi();
  if (!partite.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna partita di calcio ancora da giocare."); return; }
  for (const d of box.querySelectorAll("details[data-g]")) aperte[d.open ? "add" : "delete"](d.dataset.g);
  const e = htmlElenco(), g = giorni(), zero = st.modo === "zero";
  if (!telefono()) box.innerHTML = `${htmlComandi(g)}<div id="sis-dentro">${tabella(e.dentro)}</div>
    <div class="si-at"><h3 class="si-alt" id="sis-na">${titoloAltre(e.n)}</h3>${zero ? htmlCerca() : ""}</div><div id="sis-altre">${e.altre}</div><div id="sis-tel" class="si-tel">${htmlRiepilogo()}</div>`;
  else box.innerHTML = `<div class="intestazione"><h2>Bolletta a sistema</h2><span class="conteggio">calcio</span></div>
    <div class="si-var">${MODI.map(([k, t, d]) => `<button type="button" class="${st.modo === k ? "on" : ""}" aria-pressed="${st.modo === k}" data-az="sis-modo" data-v="${k}"><b>${t}</b><small>${d}</small></button>`).join("")}</div>
    <details class="rias" data-g="comandi"><summary><span>${esc(riassunto(g))}</span><b>Cambia</b></summary><div class="si-com">${g.length > 1 ? campo("Giorno", chips(sceltaGiorni(g), giornoAttivo(), "sis-giorno")) : ""}
      ${zero ? "" : campo("Partite", chips(sceltaPartite(), String(st.n), "sis-n")) + campo("Di cui fisse", chips(sceltaFisse(), String(nFisse()), "sis-f")) + (FORME[st.modo] ? campo("Esiti da giocare", chips(FORME[st.modo], formaAttiva(), "sis-forma")) : "")}
      ${st.modo === "copertura" ? campo("Copertura", chips(COPERTURE.map((t) => [t, t]), st.tipo, "sis-tipo")) : ""}
      ${zero ? campo("Copertura", chips(ZERO_COP, st.zeroCop, "sis-zero-cop")) + campo(`Pronostici per partita${st.zeroCop === "con" ? ", copertura compresa" : ""}`, chips(ZERO_N, st.zeroN, "sis-zero-n")) : ""}</div></details>
    ${zero ? `<div class="si-com">${campo("Per le partite spuntate, tranne quelle impostate una per una", SUGGERISCI)}</div>` : st.scelte ? '<div class="si-com"><button type="button" class="chip" data-az="sis-rifai">Torna alla proposta</button></div>' : ""}
    <div id="sis-dentro">${e.dentro}</div>${Object.keys(scelte()).length ? '<p class="si-leg"><span>Nella griglia di ogni partita, quanti pronostici escono per ogni risultato (casa in verticale, ospite in orizzontale):</span><span><i class="h0"></i>nessuno</span><span><i class="h1"></i>1</span><span><i class="h2"></i>2</span><span><i class="h3"></i>3 o più</span></p>' : ""}<div id="sis-tel" class="si-tel">${htmlRiepilogo()}</div>
    <h3 class="si-alt" id="sis-na">${titoloAltre(e.n)}</h3>${zero ? htmlCerca() : ""}<div id="sis-altre">${e.altre}</div>
    ${barraTel()}`;
  box.querySelectorAll("details[data-g]").forEach((d) => { if (aperte.has(d.dataset.g)) d.open = true; });
}
// Le impostazioni in una riga, per il telefono: "Oggi · 5 partite · nessuna fissa · misto 3 e 2".
function riassunto(g) {
  const min = (t) => t.replace(/^./, (c) => c.toLowerCase()), nome = (l, v) => min(l.find(([k]) => k === v)?.[1] || "");
  const giorno = giornoAttivo() || (g.length === 1 ? g[0] : ""), f = nFisse();
  return [giorno ? nomeGiorno(giorno) : "Tutti i giorni", ...(st.modo === "zero" ? [nome(ZERO_COP, st.zeroCop), `${st.zeroN} pronostici per partita`]
    : [plur(st.n, "partita", "partite"), f ? plur(f, "fissa", "fisse") : "nessuna fissa", FORME[st.modo] && nome(FORME[st.modo], formaAttiva()), st.modo === "copertura" && min(st.tipo)])].filter(Boolean).join(" · ");
}
function barraTel() {
  const c = conti(gambe(), st.cent);
  return `<button type="button" class="si-barra" data-az="sis-giu"><span><small>${plur(c.partite, "partita", "partite")} · ${plur(c.colonne, "colonna", "colonne")}</small>Spesa ${euro(c.spesa)}</span><span><small>incasso massimo</small>${euro(c.colonne ? c.max : null)}</span></button>`;
}

// Le schede di Crea bolletta. Su schermo largo, entrando in Sistema, Girevole, Multi esiti, Pareggi, Set o Favorite, il pannello a destra mostra il riepilogo.
export const htmlSchede = () => `<div class="si-schede" role="tablist" aria-label="Tipo di bolletta">${[["multipla", "Multipla"], ["sistema", "Sistema"], ["girevole", "Girevole"], ["multiesiti", "Multi esiti"], ["pareggi", "Pareggi"], ["set", "Set"], ["combinate", "Favorite"]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${state.creaModo === k}" class="${state.creaModo === k ? "on" : ""}" data-az="crea-modo" data-v="${k}">${t}</button>`).join("")}</div>`;
// Da chiamare prima di disegnare il pannello: la scheda "sistema", con il riepilogo di Sistema, Girevole o Multi esiti, esiste solo qui.
export function sistemaPannello() {
  if (attivo() || girevoleAttivo() || multiAttivo() || pareggiAttivo() || setAttivo() || combinateAttivo()) { if (primaScheda === null) { primaScheda = state.scheda === "sistema" ? "multipla" : state.scheda; if (matchMedia("(min-width:1200px)").matches) state.scheda = "sistema"; } return; }
  if (state.scheda === "sistema") state.scheda = primaScheda || "multipla";
  primaScheda = null;
}

// --- azioni ------------------------------------------------------------------------------------
// Ridisegna la pagina e il riepilogo, tenendo il fuoco sul comando usato.
function ridisegna(el = null) {
  salva();
  const box = $("cos-sistema"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `${d.az ? `[data-az="${d.az}"]` : `[data-cambia="${d.cambia}"]`}${["ref", "id", "v", "t", "k", "a"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  const dove = el?.closest(".si-e, .si-tv, .si-con, .si-mk, .si-quote, .si-com, .si-var, .si-ps")?.classList[0];
  renderSistema(true);
  if ($("pan-corpo").dataset.scheda === "sistema") $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  if (chi && box) (dove && box.querySelector(`.${dove} ${chi}`) || box.querySelector(chi))?.focus({ preventScroll: true });
}
// La scelta dell'app per una sola partita, null se la partita non e' adatta al modo in uso.
const unaPartita = (ref) => iniziali(adattePerModo().filter((x) => x.m.ref === ref), st.modo, 1, formaAttiva(), st.tipo)[ref] ?? null;
const rifai = () => { st.scelte = null; };
azioni["crea-modo"] = (d) => { state.creaModo = d.v; save("pronos.creaModo", d.v); disegna.vista(); disegna.multipla(); };
azioni["sis-modo"] = (d, el) => { st.modo = d.v; rifai(); aperte.clear(); aperta = null; ridisegna(el); };
azioni["sis-giorno"] = (d, el) => { st.giorno = d.v; rifai(); ridisegna(el); };
azioni["sis-n"] = (d, el) => { st.n = Number(d.v); rifai(); ridisegna(el); };
azioni["sis-f"] = (d, el) => { st.f = Number(d.v); rifai(); ridisegna(el); };
azioni["sis-forma"] = (d, el) => { st[st.modo === "copertura" ? "formaCop" : "forma"] = d.v; rifai(); ridisegna(el); };
azioni["sis-tipo"] = (d, el) => { st.tipo = d.v; rifai(); ridisegna(el); };
azioni["sis-zero-n"] = (d, el) => { st.zeroN = d.v; ridisegna(el); };
azioni["sis-zero-cop"] = (d, el) => { st.zeroCop = d.v; ridisegna(el); };
// I pronostici suggeriti per una partita con le sue opzioni, null se non ce ne sono di adatti. corta: ne mancano rispetto a quelli chiesti.
function suggerita(m, { n, con }) {
  const x = suggerisciPartita(m, Number(n), con === "con" ? COPERTURE[0] : null);
  return x && { scelta: { ...x, n, con }, corta: tuttiGliIds(m, x).length < Number(n) };
}
// L'elenco dei pronostici, se era aperto per scegliere a mano, si richiude.
function chiudi(ref) {
  aperte.delete(`m|${ref}`);
  $("cos-sistema").querySelector(`details[data-g="${CSS.escape(`m|${ref}`)}"]`)?.removeAttribute("open");
  if (aperta === ref) aperta = null;
}
// Per tutte: riempie le partite spuntate ancora vuote e rifa' quelle riempite da qui (auto); fisse e partite impostate una per una restano come sono.
azioni["sis-suggerisci"] = (d, el) => {
  const s = scelte(), tutte = Object.keys(s), generali = { n: st.zeroN, con: st.zeroCop };
  if (!tutte.length) { toast("Spunta prima le partite, poi l'app ti suggerisce i pronostici"); return; }
  const da = tutte.filter((ref) => !s[ref].fissa && (s[ref].auto || !s[ref].ids.length)), nuove = {}, senza = [];
  let corte = 0;
  for (const ref of da) {
    const m = trova(ref), sue = !s[ref].auto && s[ref].n, x = suggerita(m, sue ? opzioni(s[ref]) : generali);
    if (!x) { senza.push(m.partita); continue; }
    if (x.corta) corte++;
    nuove[ref] = sue ? x.scelta : { ...x.scelta, auto: true };
    chiudi(ref);
  }
  scrivi({ ...s, ...nuove });
  ridisegna(el);
  const fatte = Object.keys(nuove).length, tenute = tutte.length - da.length;
  toast([fatte && `Pronostici suggeriti per ${plur(fatte, "partita", "partite")}`,
    corte && `in ${corte} un pronostico in meno, perché nessun altro conviene`,
    senza.length && `nessun pronostico adatto per ${senza.length > 2 ? `${senza.length} partite` : senza.join(" e ")}`,
    tenute && `${plur(tenute, "partita già impostata resta com'è", "partite già impostate restano come sono")}`].filter(Boolean).join("; ").replace(/^./, (c) => c.toUpperCase()));
};
// Una partita sola: da qui in poi il pulsante per tutte non la tocca.
azioni["sis-una"] = (d, el) => {
  const s = scelte(), m = trova(d.ref), x = s[d.ref];
  if (!m || !x) return;
  if (x.fissa) {
    const id = migliorFissa(m);
    if (!id) { toast("Qui non c'è un pronostico abbastanza sicuro: sceglilo tu"); return; }
    scrivi({ ...s, [d.ref]: { ...x, ids: [id] } });
  } else {
    const y = suggerita(m, opzioni(x));
    if (!y) { toast("Per questa partita non ci sono pronostici adatti: sceglili tu"); return; }
    scrivi({ ...s, [d.ref]: y.scelta });
    if (y.corta) toast(y.scelta.con === "con" ? "Un pronostico in meno: qui nessuna copertura conviene" : "Un pronostico in meno: qui non ce n'è un terzo adatto");
  }
  chiudi(d.ref);
  ridisegna(el);
};
cambi["sis-una"] = (d, el) => {
  const s = scelte(), x = s[d.ref];
  if (!x) return;
  const { auto: _, ...resto } = x;
  scrivi({ ...s, [d.ref]: { ...resto, ...opzioni(x), [d.a]: el.value } });
  ridisegna(el);
};
cambi["sis-menu"] = (d, el) => azioni[d.a]({ v: el.value }, el);
azioni["sis-apri"] = (d, el) => { aperta = aperta === d.ref ? null : d.ref; ridisegna(el); };
azioni["sis-rifai"] = (d, el) => { rifai(); ridisegna(el); };
azioni["sis-giu"] = () => $("sis-tel")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "center" });
// Un pronostico acceso o spento; la copertura si spegne da sola e poi segue i pronostici che restano.
azioni["sis-esito"] = (d, el) => {
  const s = scelte(), m = trova(d.ref);
  if (!m) return;
  const { auto: _, ...x } = s[d.ref] || { ids: [], cop: null }; // toccata a mano, non e' piu' un suggerimento
  let nuova;
  if (x.fissa) nuova = { ...x, ids: [d.id] }; // una fissa ha sempre un solo pronostico: quello toccato prende il suo posto
  else if (d.id === copertura(m, x)) nuova = { ...x, cop: null };
  else nuova = { ...x, ids: x.ids.includes(d.id) ? x.ids.filter((id) => id !== d.id) : [...x.ids, d.id] };
  if (!nuova.ids.length) nuova.cop = null;
  scrivi({ ...s, [d.ref]: nuova });
  ridisegna(el);
};
// Fissa: il pronostico piu' probabile fra quelli scelti; con la copertura, il piu' sicuro della partita fra tutti i mercati, segni compresi; spenta, tornano quelli di prima.
azioni["sis-fissa"] = (d, el) => {
  const s = scelte(), m = trova(d.ref), x = s[d.ref];
  if (!m || !x) return;
  let nuova;
  if (x.fissa) nuova = x.prima ?? (st.modo === "zero" ? null : unaPartita(d.ref)) ?? { ids: x.ids, cop: null };
  else {
    const id = (st.modo === "copertura" && migliorFissa(m)) || ([...x.ids].sort((a, b) => m.es[b].p - m.es[a].p)[0] ?? migliorFissa(m));
    if (!id) { toast("Qui non c'è un pronostico abbastanza sicuro: sceglilo tu"); return; }
    nuova = { ids: [id], cop: null, fissa: true, prima: x };
  }
  scrivi({ ...s, [d.ref]: nuova });
  ridisegna(el);
};
azioni["sis-alt"] = (d, el) => {
  const s = scelte(), x = s[d.ref];
  if (!x) return;
  scrivi({ ...s, [d.ref]: { ...x, ids: [d.id, ...x.ids.slice(1)] } });
  ridisegna(el);
};
azioni["sis-cop"] = (d, el) => {
  const s = scelte(), m = trova(d.ref), { auto: _, ...x } = s[d.ref] || {};
  if (!m || !x.ids) return;
  const id = suggerisci(m, x.ids).find((y) => y.tipo === d.t)?.id;
  scrivi({ ...s, [d.ref]: { ...x, cop: id && id === copertura(m, x) ? null : d.t } });
  ridisegna(el);
};
cambi["sis-partita"] = (d, el) => {
  const { [d.k]: _, ...s } = scelte(), m = trova(d.k);
  if (!m) return;
  if (el.checked) {
    const p = st.modo === "zero" ? null : unaPartita(d.k);
    s[d.k] = p ?? { ids: [], cop: null };
    aperte.delete(`m|${d.k}`); // la partita entra chiusa: i pronostici si suggeriscono con un tocco o si aprono per sceglierli a mano
  }
  scrivi(s);
  ridisegna(el);
};
cambi["sis-quota"] = (d, el) => {
  const q = num(el.value), { [d.id]: _, ...resto } = st.quote[d.ref] || {};
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  st.quote = { ...st.quote, [d.ref]: q > 1 ? { ...resto, [d.id]: arrotondaQuota(q) } : resto };
  ridisegna();
};
usaIn.sistema = (v) => { st.cent = v; salva(); };
cambi["sis-cent"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st.cent = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi mettere su ogni colonna");
  ridisegna();
};
scritture["sis-cerca"] = (d, el) => { cerca = el.value; const e = htmlElenco(); $("sis-altre").innerHTML = e.altre; $("sis-na").textContent = titoloAltre(e.n); };
// Tutto il sistema in una scommessa sola, con ogni pronostico di ogni partita. Le partite gia' iniziate sono fuori da gambe().
azioni["sis-invia"] = () => {
  leggi(); // la pagina puo' essere aperta da ore
  const g = gambe();
  if (g.length < 2) { toast("Per un sistema servono almeno due partite ancora da giocare"); ridisegna(); return; }
  apriBankbet(buildUrl(conConto("sistema", sistemaParams(g, st.cent, { stimata, vincere: conti(g, st.cent).vincere }))), toast);
};
azioni["sis-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoGiocata(gambe())); toast("Giocate copiate"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
