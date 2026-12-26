// Crea bolletta, scheda «Sistema»: tre modi di scegliere (Escono insieme, Con copertura, Da zero) e il riepilogo dei conti.
import { $, esc, state, load, save, azioni, cambi, scritture, disegna, toast, linkPartita, nomeLega, quandoHtml, vuoto, scheletro, fmtN, fmtEuro, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num } from "../slip.js";
import { SEMPLICI, COPERTURE, MIN_SISTEMA, MAX_COLONNA, partiteSistema, adatte, iniziali, suggerisci, copertura, tuttiGliIds, analisi, conti, nomeEsito, mercatoEsito, testoGiocata } from "../sistema.js";

const MODI = [["insieme", "Escono insieme", "pronostici che possono uscire tutti"], ["copertura", "Con copertura", "l'app aggiunge il pronostico che ti salva"], ["zero", "Da zero", "scegli tu partite e pronostici"]];
const FORME = [["2", "2 per partita"], ["misto", "Misto 3 e 2"], ["3", "3 per partita"]];
const MAX_GRUPPI = 6; // gruppi mostrati per ogni multi esiti, dal piu' probabile

// Quello che si ricorda nel browser. "zero" e "quote" (quelle di Sisal, per partita e pronostico) sono scritti a mano; nei due modi
// automatici le scelte si rifanno dai dati finche' non si tocca qualcosa (scelte = null).
const st = { modo: "insieme", n: 5, forma: "misto", tipo: COPERTURE[0], cent: 0.05, giorno: null, zero: {}, quote: {}, scelte: null, ...load("pronos.sistema", {}) };
const salva = () => save("pronos.sistema", st);
let cerca = "", partite = [], calcolate = -1, primaScheda = null;
const aperte = new Set();

const attivo = () => state.vista === "costruttore" && state.creaModo === "sistema";
export const sistemaAttivo = attivo;
const trova = (ref) => partite.find((m) => m.ref === ref);
const adattePerModo = () => adatte(partite, st.modo);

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
  return g.find((x) => l.filter((y) => y.m.giorno === x).length >= st.n) ?? "";
}
const delGiorno = (l, di) => { const g = giornoAttivo(); return g ? l.filter((x) => di(x) === g) : l; };
const proposte = () => delGiorno(adattePerModo(), (x) => x.m.giorno);

// {ref: {ids, cop}} del modo in uso, solo con partite ancora da giocare.
function scelte() {
  // una proposta modificata su partite ormai iniziate (di ieri, per esempio) non serve piu': si riparte da una nuova
  if (st.scelte && partite.length && Object.keys(st.scelte).length && !Object.keys(st.scelte).some(trova)) st.scelte = null;
  const s = st.modo === "zero" ? st.zero : st.scelte ?? iniziali(proposte(), st.modo, st.n, st.forma, st.tipo);
  return Object.fromEntries(Object.entries(s).filter(([ref]) => trova(ref)));
}
const scrivi = (s) => { if (st.modo === "zero") st.zero = s; else st.scelte = s; salva(); };

const quotaMia = (m, id) => st.quote[m.ref]?.[id] ?? null;
const quota = (m, id) => quotaMia(m, id) ?? m.es[id].q;
const quotaTesto = (m, id) => { const q = quota(m, id); return q ? `${id[0] === "M" && !quotaMia(m, id) ? "≈" : ""}${fmtN(q)}` : "–"; };
const gambe = (s = scelte()) => partite.filter((m) => s[m.ref]?.ids.length).map((m) => { const ids = tuttiGliIds(m, s[m.ref]); return { m, ids, quote: ids.map((id) => quota(m, id)) }; });

const pct = (p) => (p === null ? "–" : p <= 0 ? "mai" : p > 0.995 && p < 1 - 1e-9 ? "oltre 99%" : p >= 0.1 ? `${Math.round(p * 100)}%` : p >= 0.01 ? `${fmtN(p * 100, 1)}%` : `1 su ${Math.round(1 / p).toLocaleString("it-IT")}`);
const euro = (v) => (v === null ? "–" : `${v.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
const punti = (t) => esc(t.replaceAll(" / ", " · "));

// --- una partita -------------------------------------------------------------------------------
function griglia(m, a) {
  return `<div class="si-g" role="img" aria-label="${esc(`Pronostici che escono per ogni risultato da 0-0 a 4-4. ${a.buchi.length ? `Scoperti: ${a.buchi.join(", ")}` : "Nessun risultato scoperto"}`)}"><i></i>${[0, 1, 2, 3, 4].map((j) => `<i>${j}</i>`).join("")}${a.presi.map((r, i) => `<i>${i}</i>${r.map((h, j) => `<span class="h${Math.min(3, h)}" title="${i}-${j}: ${plur(h, "pronostico", "pronostici")}">${h}</span>`).join("")}`).join("")}</div>`;
}
function htmlAnalisi(m, ids) {
  const a = analisi(m, ids), coperto = 1 - a.almenoUno < 0.005;
  return `<div class="si-pie"><div class="si-t"><p>Almeno uno esce nel <b class="pos">${Math.round(a.almenoUno * 100)}%</b> dei casi.</p>
    <p>${coperto ? "Nessun risultato probabile resta scoperto." : `Restano scoperti <b class="neg">${a.buchi.join(", ")}</b>${a.altriBuchi ? " e altri" : ""}.`}</p>
    ${ids.length > 1 ? `<p>${a.tutti > 0.005 ? `Escono tutti con <b class="pos">${a.pieni.join(", ")}</b> (${Math.round(a.tutti * 100)}%).` : "Non possono uscire tutti insieme."}</p>` : ""}</div>${griglia(m, a)}</div>`;
}
function htmlCoperture(m, scelta) {
  const s = suggerisci(m, scelta.ids), on = copertura(m, scelta), k = scelta.ids.length + 1;
  if (!s.length) return "";
  return `<div class="si-con"><h4>Se ${scelta.ids.length === 1 ? "perde" : "perdono"} ${scelta.ids.map((id) => `<b>${punti(nomeEsito(m, id))}</b>`).join(" e ")}, puoi coprirti con:</h4>
    ${s.map((x) => `<button type="button" class="${x.id === on ? "on" : ""}" aria-pressed="${x.id === on}" data-az="sis-cop" data-ref="${esc(m.ref)}" data-t="${esc(x.tipo)}"><span><small>${esc(x.tipo)}${x.id[0] === "M" ? ` · ${mercatoEsito(x.id)}` : ""}</small><b>${punti(nomeEsito(m, x.id))}</b></span>
      <span>ti salva nel <b>${Math.round(x.s * 100)}%</b> di quei casi<small>se esce solo lei riprendi ${fmtEuro(quota(m, x.id) / k)} per ogni euro</small></span><i>${quotaTesto(m, x.id)}</i></button>`).join("")}</div>`;
}
function htmlQuote(m, ids) {
  const manca = ids.some((id) => !quota(m, id));
  return `<details class="si-det" data-g="q|${esc(m.ref)}" ${manca ? "open" : ""}><summary>Scrivi le quote di Sisal</summary>${manca ? '<div class="giallo">Manca una quota: senza, gli incassi non si possono calcolare.</div>' : ""}
    <div class="si-quote">${ids.map((id) => `<label>${punti(nomeEsito(m, id))}<input inputmode="decimal" autocomplete="off" data-cambia="sis-quota" data-ref="${esc(m.ref)}" data-id="${esc(id)}" value="${quotaMia(m, id) ? fmtN(quotaMia(m, id)) : ""}" placeholder="${m.es[id].q ? quotaTesto(m, id) : "quota"}"></label>`).join("")}</div></details>`;
}
function htmlMercati(m, ids) {
  const b = (id) => `<button type="button" class="${ids.includes(id) ? "on" : ""}" aria-pressed="${ids.includes(id)}" data-az="sis-esito" data-ref="${esc(m.ref)}" data-id="${esc(id)}">${punti(nomeEsito(m, id))}<small>${Math.round(m.es[id].p * 100)}% · ${quotaTesto(m, id)}</small></button>`;
  const gruppo = (t, l) => `<h4>${t}</h4><div class="chips">${l.map(b).join("")}</div>`;
  const multi = [1, 2, 3, 4, 5].map((n) => {
    const l = Object.keys(m.es).filter((id) => id.startsWith(`M${n}|`)).sort((x, y) => m.es[y].p - m.es[x].p);
    return gruppo(`Multi esiti ${n}`, l.filter((id, i) => i < MAX_GRUPPI || ids.includes(id)));
  });
  return `<details class="si-det si-mk" data-g="m|${esc(m.ref)}"><summary>${ids.length ? "Cambia o aggiungi pronostici" : "Scegli i pronostici"}</summary>${gruppo("Esito", SEMPLICI.slice(0, 6))}${gruppo("Gol", SEMPLICI.slice(6))}${multi.join("")}</details>`;
}
function scheda(m, scelta, proposti) {
  const ids = scelta ? tuttiGliIds(m, scelta) : [], cop = copertura(m, scelta), zero = st.modo === "zero";
  // nei modi automatici restano in vista anche i pronostici proposti e spenti, da riaccendere con un tocco
  const mostra = !scelta ? [] : [...new Set([...(zero ? [] : proposti || []), ...ids])];
  return `<article class="si-p ${scelta ? "" : "fuori"}"><div class="si-r"><input type="checkbox" data-cambia="sis-partita" data-k="${esc(m.ref)}" ${scelta ? "checked" : ""} aria-label="${esc(`Metti nel sistema ${m.partita}`)}">
      <div class="t"><small>${quandoHtml(m.quando)} · ${esc(nomeLega(m.lega))}</small>${linkPartita(m.ref, m.partita)}</div>${ids.length ? `<span class="si-n">${plur(ids.length, "esito", "esiti")}</span>` : ""}</div>
    ${mostra.length ? `<div class="si-e ${mostra.length > 3 || zero ? "libera" : ""}">${mostra.map((id) => { const on = ids.includes(id); return `<button type="button" class="${on ? "on" : ""}${id === cop ? " cop" : ""}" aria-pressed="${on}" data-az="sis-esito" data-ref="${esc(m.ref)}" data-id="${esc(id)}"><small>${id === cop ? "Copertura" : st.modo === "insieme" && id === proposti?.[0] ? "Favorevole" : mercatoEsito(id)}</small><b>${punti(nomeEsito(m, id))}</b><i><em>${Math.round(m.es[id].p * 100)}%</em>${quotaTesto(m, id)}</i></button>`; }).join("")}</div>` : ""}
    ${ids.length ? htmlAnalisi(m, ids) + (st.modo === "insieme" ? "" : htmlCoperture(m, scelta)) + htmlQuote(m, ids) : ""}${scelta ? htmlMercati(m, ids) : ""}</article>`;
}

// --- riepilogo ---------------------------------------------------------------------------------
const barra = (t, p) => `<div class="si-b"><div><span>${t}</span><b>${pct(p)}</b></div><u><i style="width:${p > 0 ? Math.max(p * 100, 0.6) : 0}%"></i></u></div>`;
export function htmlRiepilogo() {
  const g = gambe(), c = conti(g, st.cent);
  if (!g.length) return '<div class="si-ri"><h3>Il tuo sistema</h3><p class="muted">Scegli le partite e i loro pronostici.</p></div>';
  const note = [c.partite < 2 && "Serve almeno un'altra partita.", c.spesa < MIN_SISTEMA - 1e-9 && `Sotto i ${MIN_SISTEMA} € minimi di Sisal: alza la puntata a colonna.`,
    c.mancano && `${plur(c.mancano, "quota mancante", "quote mancanti")}: scrivila nella partita.`, c.colonnaMax > MAX_COLONNA && `Una colonna può superare i ${MAX_COLONNA.toLocaleString("it-IT")} € che Sisal paga al massimo.`].filter(Boolean);
  const stimate = g.some((x) => x.ids.some((id) => id[0] === "M" && !quotaMia(x.m, id)));
  return `<div class="si-ri"><h3>Il tuo sistema</h3><div class="si-sp"><div><small>Spesa</small><b>${euro(c.spesa)}</b></div><label>€ a colonna<input inputmode="decimal" autocomplete="off" data-cambia="sis-cent" value="${fmtN(st.cent)}"></label></div>
    <p class="muted">${g.map((x) => x.ids.length).join(" × ")} = ${plur(c.colonne, "colonna", "colonne")}</p>${note.map((t) => `<div class="giallo">${esc(t)}</div>`).join("")}
    <h3>Quanto è probabile</h3>${barra("Vincere almeno una colonna", c.vincere)}${barra("Riprendere la spesa", c.riprendere)}${barra("Incassare 10 volte la spesa", c.dieci)}
    <div class="si-max"><span>Incasso massimo<small>${c.pMax === null ? "" : pct(c.pMax)}</small></span><b class="${c.max !== null && c.max < c.spesa ? "neg" : "pos"}">${euro(c.max)}</b></div>
    <button type="button" class="primario" data-az="sis-copia">Copia le giocate</button>
    <p class="nota">${stimate ? "≈ quota del multi esiti stimata dai risultati esatti Bet365. " : ""}Prima di giocare controlla le quote su Sisal.</p></div>`;
}

// --- pagina ------------------------------------------------------------------------------------
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
const campo = (t, h) => `<div><span class="et">${t}</span>${h}</div>`;

function htmlElenco() {
  const s = scelte(), prop = new Map(st.modo === "zero" ? [] : adattePerModo().map((x) => [x.m.ref, x.ids]));
  const dentro = partite.filter((m) => s[m.ref]).sort((a, b) => a.quando.localeCompare(b.quando));
  const q = cerca.trim().toLowerCase();
  const altre = (st.modo === "zero" ? delGiorno([...partite].sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it")), (m) => m.giorno) : proposte().map((x) => x.m)).filter((m) => !s[m.ref]);
  const viste = q ? altre.filter((m) => `${m.partita} ${m.lega}`.toLowerCase().includes(q)) : altre;
  return { dentro: dentro.map((m) => scheda(m, s[m.ref], prop.get(m.ref))).join("") || vuoto("Nessuna partita scelta. Spunta una partita qui sotto."),
    altre: viste.map((m) => scheda(m, null)).join("") || vuoto(q ? "Nessuna partita con questo nome." : "Nessun'altra partita."), n: altre.length };
}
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
  box.innerHTML = `<div class="intestazione"><h2>Bolletta a sistema</h2><span class="conteggio">calcio</span></div>
    <div class="si-var">${MODI.map(([k, t, d]) => `<button type="button" class="${st.modo === k ? "on" : ""}" aria-pressed="${st.modo === k}" data-az="sis-modo" data-v="${k}"><b>${t}</b><small>${d}</small></button>`).join("")}</div>
    <div class="si-com">${g.length > 1 ? campo("Giorno", chips([["", "Tutti"], ...g.map((x) => [x, nomeGiorno(x)])], giornoAttivo(), "sis-giorno")) : ""}
      ${zero ? "" : campo("Partite", chips([4, 5, 6].map((n) => [String(n), String(n)]), String(st.n), "sis-n")) + campo("Esiti da giocare", chips(FORME, st.forma, "sis-forma"))}
      ${st.modo === "copertura" ? campo("Copertura", chips(COPERTURE.map((t) => [t, t]), st.tipo, "sis-tipo")) : ""}
      ${!zero && st.scelte ? campo("Hai cambiato la proposta", '<button type="button" class="chip" data-az="sis-rifai">Torna alla proposta</button>') : ""}</div>
    ${Object.keys(scelte()).length ? '<p class="si-leg"><span>Pronostici che escono per ogni risultato (casa in verticale, ospite in orizzontale):</span><span><i class="h0"></i>nessuno</span><span><i class="h1"></i>1</span><span><i class="h2"></i>2</span><span><i class="h3"></i>3 o più</span></p>' : ""}
    <div id="sis-dentro">${e.dentro}</div><div id="sis-tel" class="si-tel">${htmlRiepilogo()}</div>
    <h3 class="si-alt" id="sis-na">${titoloAltre(e.n)}</h3>${zero ? `<input type="search" class="si-cerca" data-scrivi="sis-cerca" value="${esc(cerca)}" placeholder="Cerca squadra o campionato" aria-label="Cerca una partita da mettere nel sistema">` : ""}<div id="sis-altre">${e.altre}</div>
    ${barraTel()}`;
  box.querySelectorAll("details[data-g]").forEach((d) => { if (aperte.has(d.dataset.g)) d.open = true; });
}
function barraTel() {
  const c = conti(gambe(), st.cent);
  return `<button type="button" class="si-barra" data-az="sis-giu"><span><small>${plur(c.partite, "partita", "partite")} · ${plur(c.colonne, "colonna", "colonne")}</small>Spesa ${euro(c.spesa)}</span><span><small>incasso massimo</small>${euro(c.colonne ? c.max : null)}</span></button>`;
}

// Le due schede di Crea bolletta. Su schermo largo, entrando in Sistema, il pannello a destra mostra il riepilogo.
export const htmlSchede = () => `<div class="si-schede" role="tablist" aria-label="Tipo di bolletta">${[["multipla", "Multipla"], ["sistema", "Sistema"]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${state.creaModo === k}" class="${state.creaModo === k ? "on" : ""}" data-az="crea-modo" data-v="${k}">${t}</button>`).join("")}</div>`;
// Da chiamare prima di disegnare il pannello: la scheda "sistema" esiste solo qui.
export function sistemaPannello() {
  if (attivo()) { if (primaScheda === null) { primaScheda = state.scheda === "sistema" ? "multipla" : state.scheda; if (matchMedia("(min-width:1200px)").matches) state.scheda = "sistema"; } return; }
  if (state.scheda === "sistema") state.scheda = primaScheda || "multipla";
  primaScheda = null;
}

// --- azioni ------------------------------------------------------------------------------------
// Ridisegna la pagina e il riepilogo, tenendo il fuoco sul comando usato.
function ridisegna(el = null) {
  salva();
  const box = $("cos-sistema"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `${d.az ? `[data-az="${d.az}"]` : `[data-cambia="${d.cambia}"]`}${["ref", "id", "v", "t", "k"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  const dove = el?.closest(".si-e, .si-con, .si-mk, .si-quote, .si-com, .si-var")?.classList[0];
  renderSistema(true);
  if ($("pan-corpo").dataset.scheda === "sistema") $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  if (chi && box) (dove && box.querySelector(`.${dove} ${chi}`) || box.querySelector(chi))?.focus({ preventScroll: true });
}
const rifai = () => { st.scelte = null; };
azioni["crea-modo"] = (d) => { state.creaModo = d.v; save("pronos.creaModo", d.v); disegna.vista(); disegna.multipla(); };
azioni["sis-modo"] = (d, el) => { st.modo = d.v; rifai(); aperte.clear(); ridisegna(el); };
azioni["sis-giorno"] = (d, el) => { st.giorno = d.v; rifai(); ridisegna(el); };
azioni["sis-n"] = (d, el) => { st.n = Number(d.v); rifai(); ridisegna(el); };
azioni["sis-forma"] = (d, el) => { st.forma = d.v; rifai(); ridisegna(el); };
azioni["sis-tipo"] = (d, el) => { st.tipo = d.v; rifai(); ridisegna(el); };
azioni["sis-rifai"] = (d, el) => { rifai(); ridisegna(el); };
azioni["sis-giu"] = () => $("sis-tel")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "center" });
// Un pronostico acceso o spento; la copertura si spegne da sola e poi segue i pronostici che restano.
azioni["sis-esito"] = (d, el) => {
  const s = scelte(), m = trova(d.ref);
  if (!m) return;
  const x = s[d.ref] || { ids: [], cop: null };
  let nuova;
  if (d.id === copertura(m, x)) nuova = { ...x, cop: null };
  else nuova = { ...x, ids: x.ids.includes(d.id) ? x.ids.filter((id) => id !== d.id) : [...x.ids, d.id] };
  if (!nuova.ids.length) nuova.cop = null;
  scrivi({ ...s, [d.ref]: nuova });
  ridisegna(el);
};
azioni["sis-cop"] = (d, el) => {
  const s = scelte(), m = trova(d.ref), x = s[d.ref];
  if (!m || !x) return;
  const id = suggerisci(m, x.ids).find((y) => y.tipo === d.t)?.id;
  scrivi({ ...s, [d.ref]: { ...x, cop: id && id === copertura(m, x) ? null : d.t } });
  ridisegna(el);
};
cambi["sis-partita"] = (d, el) => {
  const { [d.k]: _, ...s } = scelte(), m = trova(d.k);
  if (!m) return;
  if (el.checked) {
    const p = st.modo === "zero" ? null : adattePerModo().filter((x) => x.m.ref === d.k);
    s[d.k] = p ? iniziali(p, st.modo, 1, st.forma, st.tipo)[d.k] : { ids: [], cop: null };
    if (!p) aperte.add(`m|${d.k}`);
  }
  scrivi(s);
  ridisegna(el);
};
cambi["sis-quota"] = (d, el) => {
  const q = num(el.value), { [d.id]: _, ...resto } = st.quote[d.ref] || {};
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  st.quote = { ...st.quote, [d.ref]: q > 1 ? { ...resto, [d.id]: Math.round(q * 100) / 100 } : resto };
  ridisegna();
};
cambi["sis-cent"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st.cent = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi mettere su ogni colonna");
  ridisegna();
};
scritture["sis-cerca"] = (d, el) => { cerca = el.value; const e = htmlElenco(); $("sis-altre").innerHTML = e.altre; $("sis-na").textContent = titoloAltre(e.n); };
azioni["sis-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoGiocata(gambe())); toast("Giocate copiate"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
