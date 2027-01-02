// Crea bolletta, scheda «Girevole»: le partite con i loro pronostici, le bollette e il riepilogo dei conti.
import { $, esc, state, load, save, azioni, cambi, scritture, disegna, toast, linkPartita, nomeLega, vuoto, scheletro, telefono, fmtN, fmtQuota, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num, arrotondaQuota } from "../slip.js";
import { buildUrl, girevoleParams } from "../bankbet.js";
import { apriBankbet } from "../apri.js";
import { partiteSistema } from "../sistema.js";
import { VERSIONI, QUANTE, QUANTE_ZERO, SCHEDINE, TIPI, GIRI, ESEMPIO, schedineDi, ALTE, GOL, MIN_BOLLETTA, ruoliDi, nome, partiteGirevole, calcolate as bolletteCalcolate, cambiaCasella, quanteAMano, schedineConsigliate, contiGirevole, testoBolletta } from "../girevole.js";
import { pct, euro, punti, barra } from "./sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

const TITOLI = { multigol: ["Su misura", "scegli tu schedine e pronostici"], zero: ["Da zero", "scegli tu i pronostici che girano"], originale: ["Originale", "le 12 bollette del tuo Excel"] };
const NOMI_ALTE = { X: "X", M: "Multi esiti" }, NOMI_GOL = { T: "Multigol", A: "No Goal", C: "Over corner" };
const MAX = Math.max(...QUANTE), MIN = Math.min(...QUANTE);

// Quello che si ricorda nel browser. scelte = partite messe a mano, null = quelle proposte; quote = quelle di Sisal, per partita e pronostico;
// tante = schedine scelte a mano, null = quelle consigliate; nZero, tanteZero = lo stesso per «Da zero», dove girano i primi giri tipi di pronostico; mano = caselle delle bollette cambiate a mano; inviate = bollette gia' aperte in BankBet.
const st = { versione: VERSIONI[0], n: 7, giorno: null, euro: 1, tante: null, alta: ALTE[0], gol: GOL[0], scelte: null, quote: {}, mano: {}, inviate: [], nZero: 6, giri: 5, tipi: [], tanteZero: null, ...load("pronos.girevole", {}) };
const salva = () => save("pronos.girevole", st);
let partite = [], calcolate = -1, cerca = "", elenco = false; // tutte le partite ancora da giocare, dalla favorita piu' probabile; elenco: quello delle altre partite e' aperto

function leggi() {
  if (calcolate !== state.calcolato) {
    calcolate = state.calcolato;
    const tutte = partiteSistema(state.grezze), vive = new Set(tutte.map((m) => m.ref));
    partite = partiteGirevole(filtraPerLega(tutte, new Set(state.legheSel)));
    // quote, caselle e bollette inviate di partite che non ci sono piu' si dimenticano (senza dati non si tocca niente)
    if (vive.size) {
      st.quote = Object.fromEntries(Object.entries(st.quote).filter(([ref]) => vive.has(ref)));
      st.mano = Object.fromEntries(Object.entries(st.mano).map(([k, l]) => [k, Object.fromEntries(Object.entries(l).filter(([ref]) => vive.has(ref)))]));
      st.inviate = st.inviate.filter((k) => vive.has(k.split("=")[0]));
    }
  }
  partite = partite.filter((x) => !iniziata(x.m.quando));
}
// «Da zero» ha il suo numero di partite e di schedine; finche' manca il tipo di una colonna le bollette non si possono fare.
const zero = () => st.versione === "zero";
const nPartite = () => (zero() ? st.nZero : st.n), minimo = () => (zero() ? 3 : MIN);
const tipi = () => Array.from({ length: st.giri }, (_, i) => (TIPI[st.tipi[i]] ? st.tipi[i] : null));
const pronta = () => !zero() || tipi().every(Boolean);
const tante = () => (zero() ? (st.tanteZero >= st.giri ? st.tanteZero : null) : st.tante);
const scriviTante = (n) => { st[zero() ? "tanteZero" : "tante"] = n; };
const giorni = () => [...new Set(partite.map((x) => x.m.giorno))].sort();
// Giorno in uso: quello scelto se c'e' ancora, altrimenti il primo con abbastanza partite, altrimenti tutti ("").
function giornoAttivo() {
  const g = giorni();
  if (st.giorno === "" || g.includes(st.giorno)) return st.giorno;
  return g.find((x) => partite.filter((y) => y.consigliata && y.m.giorno === x).length >= nPartite()) ?? "";
}
const delGiorno = () => { const g = giornoAttivo(); return g ? partite.filter((x) => x.m.giorno === g) : partite; };
// Le partite giocate, in ordine di orario: da quest'ordine dipende come girano i pronostici.
function giocate() {
  if (st.scelte?.length && partite.length && !partite.some((x) => st.scelte.includes(x.m.ref))) st.scelte = null; // erano di ieri
  const l = st.scelte ? partite.filter((x) => st.scelte.includes(x.m.ref)) : delGiorno().filter((x) => x.consigliata).slice(0, nPartite());
  return [...l].sort((a, b) => a.m.quando.localeCompare(b.m.quando) || a.m.partita.localeCompare(b.m.partita, "it"));
}
const mia = (x, id) => st.quote[x.m.ref]?.[id] ?? null;
const quota = (x, id) => mia(x, id) ?? x.es[id].q;
const stimata = (x, id) => /^[PTM]/.test(id) && !mia(x, id); // Bet365 non da' alla VM le quote di pari, multigol e multi esiti
const testoQuota = (x, id) => `${stimata(x, id) ? "≈" : ""}${fmtQuota(quota(x, id))}`;
// Quante schedine conviene giocare con queste partite e queste quote: si ricalcola solo se cambiano.
let consiglio = { chiave: "", n: 0 };
function consigliate(g) {
  const chiave = JSON.stringify([zero() ? tipi() : [st.alta, st.gol], g.map((x) => [x.m.ref, x.ruoli, Object.keys(x.es).map((id) => [quota(x, id), x.es[id].p])])]);
  if (consiglio.chiave !== chiave) consiglio = { chiave, n: schedineConsigliate(g, { ...st, versione: zero() ? "zero" : "multigol", tipi: tipi() }, quota) };
  return consiglio.n;
}
const opzioni = (g) => ({ ...st, tipi: tipi(), schedine: tante() ?? (pronta() ? consigliate(g) : st.giri) });
const conti = (g = giocate()) => contiGirevole(g, opzioni(g), quota, st.euro);
const firma = (g, b) => g.map((x, k) => `${x.m.ref}=${b.ids[k]}`).join("|");

// --- pagina ------------------------------------------------------------------------------------
const spunta = (x, dentro) => `<input type="checkbox" data-cambia="gir-partita" data-k="${esc(x.m.ref)}" ${dentro ? "checked" : ""} aria-label="${esc(`Metti nelle bollette ${x.m.partita}`)}">`;
const ora = (x) => `<time title="${esc(nomeGiorno(x.m.giorno))}">${giornoAttivo() || giorni().length < 2 ? "" : `<small>${x.m.giorno.slice(8, 10)}/${x.m.giorno.slice(5, 7)}</small>`}${x.m.quando.slice(11, 16)}</time>`;
// I segni si scrivono come sulla schedina (1, 1X, X), non con il nome della squadra.
const scritta = (x, id) => punti(["F", "D", "X"].some((r) => x.ruoli[r] === id) ? id : id[0] === "M" ? `Multi ${id[1]}: ${nome(x.m, id)}` : nome(x.m, id));
// Nella tabella lo spazio e' poco: i punteggi del multi esiti si leggono nelle bollette.
const breve = (x, id) => ({ T: `${id.slice(1)} gol`, M: `Multi ${id[1]}`, C: `+${id.slice(2)} ang.` }[id[0]] ?? scritta(x, id));
// Le colonne sono i pronostici che girano; da zero ognuna sta sotto il suo menu, e quelli messi a mano vanno a capo.
function riga(x, usati) {
  const base = ruoliDi({ ...st, tipi: tipi() }).map((r) => x.ruoli[r]), colonne = zero() ? [...base, ...new Set(usati.filter((id) => !base.includes(id)))] : [...new Set([...base, ...usati])];
  return `<div class="gi-p">${spunta(x, true)}${ora(x)}<div class="gi-n">${linkPartita(x.m.ref, x.m.partita)}<small>${esc(nomeLega(x.m.lega))}</small></div>
    <div class="gi-q${zero() ? " gi-qz" : ""}"${zero() ? ` style="--c:${st.giri}"` : ""}>${colonne.map((id) => !id ? '<span class="gi-no">–</span>' : `<label title="${esc(nome(x.m, id))}"><b>${breve(x, id)}</b><small>${Math.round(x.es[id].p * 100)}%</small><input inputmode="decimal" autocomplete="off" data-cambia="gir-quota" data-ref="${esc(x.m.ref)}" data-id="${esc(id)}" value="${mia(x, id) ? fmtQuota(mia(x, id)) : ""}" placeholder="${testoQuota(x, id)}" aria-label="${esc(`Quota di Sisal per ${nome(x.m, id)}, ${x.m.partita}`)}"></label>`).join("")}</div></div>`;
}
const altra = (x) => `<label class="gi-al">${spunta(x, false)}${ora(x)}<span class="tronca"><b>${esc(x.m.partita)}</b> <small>${esc(nomeLega(x.m.lega))}</small></span><span class="muted">${x.consigliata ? "<b>consigliata</b> · " : ""}${x.ruoli.F} a ${fmtQuota(quota(x, x.ruoli.F))}</span></label>`;
// I pronostici fra cui si sceglie: da zero tutti, altrimenti quelli delle altre due versioni.
const voci = (x) => (zero() ? Object.keys(x.es) : [...new Set(["F", "D", "X", "O", "N", "P", "T", "U", "M", "C"].map((r) => x.ruoli[r]))]);
// La riga sopra le partite, da zero: il tipo di pronostico di ogni colonna.
const htmlTipi = () => `<div class="gi-p gi-ti"><div class="gi-tn"><b>Pronostici che girano</b><small>scegli il tipo di ogni colonna</small></div><div class="gi-q gi-qz" style="--c:${st.giri}">${tipi().map((t, i, tutti) => `<select class="${t ? "" : "manca"}" data-cambia="gir-tipo" data-n="${i}" aria-label="Pronostico ${i + 1} di ${st.giri}"><option value="">Scegli…</option>${Object.entries(TIPI).map(([k, nomeTipo]) => `<option value="${k}" ${k === t ? "selected" : ""} ${k !== t && tutti.includes(k) ? "disabled" : ""}>${esc(nomeTipo)}</option>`).join("")}</select>`).join("")}</div></div>`;
// Ogni casella si cambia con il menu del dispositivo, steso invisibile sopra la riga.
function casella(x, b, k, n, prima) {
  const id = b.ids[k], voce = (v) => `${scritta(x, v)}${v === prima ? " (calcolato)" : ""} · ${Math.round(x.es[v].p * 100)}% · ${testoQuota(x, v)}`;
  return `<li class="${b.mano.includes(k) ? "mano" : ""}"><span class="tronca">${esc(x.m.partita)}</span><b>${scritta(x, id)}</b><i>${testoQuota(x, id)}</i><select data-cambia="gir-casella" data-n="${n}" data-ref="${esc(x.m.ref)}" title="Cambia pronostico" aria-label="${esc(`Bolletta ${n + 1}, pronostico per ${x.m.partita}`)}">${[...new Set([...voci(x), id])].map((v) => `<option value="${esc(v)}" ${v === id ? "selected" : ""}>${voce(v)}</option>`).join("")}</select></li>`;
}
function bolletta(g, b, n, prima) {
  const fatta = st.inviate.includes(firma(g, b));
  return `<article class="gi-b"><header><b>${n + 1}</b><span>${{ zero: "Da zero", favorite: "Favorite", girevole: "Girevole", mista: "Mista", alta: st.alta === "M" ? "Mista con multi esiti" : "Mista con la X" }[b.tipo]}${b.mano.length ? ", modificata" : ""}</span><i>quota ${fmtQuota(b.quota)}</i></header>
    <ul>${g.map((x, k) => casella(x, b, k, n, prima[k])).join("")}</ul>
    <p>Vincita <b>${euro(b.vincita)}</b><span>${pct(b.p)}</span></p>
    <footer><button type="button" data-az="gir-invia" data-n="${n}">${fatta ? "✓ Inviata" : "Invia a BankBet"}</button><button type="button" data-az="gir-copia" data-n="${n}" aria-label="Copia la bolletta ${n + 1}">Copia</button></footer></article>`;
}
export function htmlRiepilogoGirevole() {
  leggi();
  const g = giocate();
  if (!g.length) return '<div class="si-ri"><h3>Le tue bollette</h3><p class="muted">Scegli le partite.</p></div>';
  if (!pronta()) return `<div class="si-ri"><h3>Le tue bollette</h3><p class="muted">Scegli il tipo di pronostico in ogni colonna: ne ${st.giri - tipi().filter(Boolean).length === 1 ? "manca 1" : `mancano ${st.giri - tipi().filter(Boolean).length}`} su ${st.giri}.</p></div>`;
  const c = conti(g), v = c.lista.map((b) => b.vincita), chiavi = c.lista.map((b) => b.ids.join()), doppia = chiavi.findIndex((x, n) => chiavi.indexOf(x) < n), note = [
    doppia > 0 && `Le bollette ${chiavi.indexOf(chiavi[doppia]) + 1} e ${doppia + 1} sono uguali.`, g.length < minimo() && `Con ${plur(g.length, "partita", "partite")} le bollette si somigliano troppo: ne servono almeno ${minimo()}.`,
    st.euro < MIN_BOLLETTA && `Sotto ${euro(MIN_BOLLETTA)} a bolletta: è il minimo di Sisal per una multipla.`].filter(Boolean);
  return `<div class="si-ri"><h3>Le tue ${v.length} bollette</h3><div class="si-sp"><div><small>Spesa</small><b>${euro(c.spesa)}</b></div><label>€ a bolletta<input inputmode="decimal" autocomplete="off" data-cambia="gir-euro" value="${fmtN(st.euro)}"></label></div>
    <p class="muted">${plur(g.length, "partita", "partite")}, ${v.length} multiple separate</p>${st.versione === "originale" || g.length < minimo() ? "" : `<p class="muted">${consigliate(g) === v.length ? `${v.length} è il numero consigliato` : `Il numero consigliato è ${consigliate(g)}`} per riprendere più spesso la spesa.</p>`}${note.map((t) => `<div class="giallo">${esc(t)}</div>`).join("")}
    ${htmlCassa("girevole", { pezzi: v.length, separate: v.length, resa: c.torna, unita: "a bolletta" })}
    <h3>Quanto è probabile</h3>${barra("Vincere almeno una bolletta", c.almenoUna)}${barra("Riprendere la spesa", c.riprende)}${barra("Incassare 5 volte la spesa", c.cinque)}
    <div class="si-max"><span>In media torna<small>per ogni euro giocato</small></span><b class="${c.torna < 1 ? "neg" : "pos"}">${euro(c.torna)}</b></div>
    <div class="si-max"><span>Vincita di una bolletta</span><b>${euro(Math.min(...v))} – ${euro(Math.max(...v))}</b></div>
    <button type="button" class="primario" data-az="gir-copia">Copia le ${v.length} bollette</button>
    <p class="nota">Le probabilità sono la media fra i calcoli della VM e le quote Bet365 senza margine. ≈ quota stimata (${zero() ? "pari, multigol e multi esiti" : st.versione === "originale" ? "pari" : st.alta === "M" ? "multigol e multi esiti" : "multigol"}): scrivi quella di Sisal nella partita.</p></div>`;
}
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
function htmlComandi() {
  const g = giorni(), giorno = [["", "Tutti"], ...g.map((x) => [x, nomeGiorno(x)])], quante = (zero() ? QUANTE_ZERO : QUANTE).map((n) => [String(n), String(n)]);
  const su = st.versione !== "originale";
  const schedine = ["Schedine", "gir-schedine", [["", pronta() ? `Consigliate (${consigliate(giocate())})` : "Consigliate"], ...schedineDi({ ...st, tipi: tipi() }).map((k) => [String(k), String(k)])], String(tante() ?? "")];
  const mie = zero() ? [["Pronostici a girare", "gir-giri", GIRI.map((k) => [String(k), String(k)]), String(st.giri)]] : su ? [["Quota alta", "gir-alta", ALTE.map((k) => [k, NOMI_ALTE[k]]), st.alta], ["Gol o corner", "gir-gol", GOL.map((k) => [k, NOMI_GOL[k]]), st.gol]] : [];
  const scelta = (az, l, v) => `<select data-cambia="gir-menu" data-a="${az}">${l.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
  if (telefono()) {
    const riassunto = () => [giornoAttivo() ? nomeGiorno(giornoAttivo()) : "Tutti i giorni", st.scelte ? "partite scelte da te" : `${nPartite()} partite`,
      ...(su ? [...(pronta() ? [`${tante() ?? consigliate(giocate())} schedine`] : []), ...(zero() ? [`${st.giri} pronostici a girare`] : []), ...(zero() ? [] : mie).map(([, , l, x]) => { const t = l.find(([k]) => k === x)[1]; return t.length > 1 ? t.toLowerCase() : t; })] : ["12 schedine"])].join(" · ");
    const campo = (t, h) => `<div><span class="et">${t}</span>${h}</div>`;
    return `<div class="intestazione"><h2>Bollette girevoli</h2><span class="conteggio">calcio</span></div>
      <div class="si-var gi-var">${VERSIONI.map((v) => `<button type="button" class="${st.versione === v ? "on" : ""}" aria-pressed="${st.versione === v}" data-az="gir-versione" data-v="${v}"><b>${TITOLI[v][0]}</b></button>`).join("")}</div>
      <details class="rias"${$("cos-girevole")?.querySelector(".rias")?.open ? " open" : ""}><summary><span>${esc(riassunto())}</span><b>Cambia</b></summary><div class="si-com">${g.length > 1 ? campo("Giorno", chips(giorno, giornoAttivo(), "gir-giorno")) : ""}${campo("Partite consigliate", chips(quante, st.scelte ? "" : String(nPartite()), "gir-n"))}${su ? `<label><span class="et">Schedine</span>${scelta(...schedine.slice(1))}</label>` : ""}${mie.map(([t, az, l, x]) => campo(t, chips(l, x, az))).join("")}</div></details>`;
  }
  const menu = (t, az, l, v) => `<label>${t}${scelta(az, l, v)}</label>`;
  return `<div class="si-cm"><div class="si-md" role="group" aria-label="Versione del metodo">${VERSIONI.map((v) => `<button type="button" class="${st.versione === v ? "on" : ""}" aria-pressed="${st.versione === v}" title="${esc(TITOLI[v][1])}" data-az="gir-versione" data-v="${v}">${TITOLI[v][0]}</button>`).join("")}</div>
    ${g.length > 1 ? menu("Giorno", "gir-giorno", giorno, giornoAttivo()) : ""}${menu("Partite", "gir-n", st.scelte ? [["", "a mano"], ...quante] : quante, st.scelte ? "" : String(nPartite()))}${su ? menu(...schedine) : ""}${mie.map(([t, az, l, x]) => menu(t, az, l, x)).join("")}${su ? "" : `<span class="muted">${esc(TITOLI.originale[1].replace(/^./, (x) => x.toUpperCase()))}.</span>`}</div>`;
}

// Le altre partite del giorno, prima le consigliate e poi in ordine di orario: da qui si cambiano o si scelgono da zero.
function htmlAltre(dentro) {
  const q = cerca.trim().toLowerCase(), fuori = delGiorno().filter((x) => !dentro.has(x.m.ref));
  const l = fuori.filter((x) => !q || `${x.m.partita} ${x.m.lega}`.toLowerCase().includes(q)).sort((a, b) => b.consigliata - a.consigliata || a.m.quando.localeCompare(b.m.quando) || a.m.partita.localeCompare(b.m.partita, "it"));
  return l.map(altra).join("") || vuoto(q ? "Nessuna partita con questo nome." : "Nessun'altra partita.");
}
const dentroOra = () => new Set(giocate().map((x) => x.m.ref));

export function renderGirevole(forza = false) {
  const box = $("cos-girevole"), a = document.activeElement;
  if (!box || (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox")) return; // l'utente sta scrivendo
  leggi();
  if (!partite.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna partita di calcio con le quote che servono."); return; }
  const g = giocate(), si = pronta(), c = si ? conti(g) : { lista: [] }, aMano = !!st.scelte, mano = si ? quanteAMano(g, opzioni(g)) : 0, prima = si ? bolletteCalcolate(g, opzioni(g)) : [];
  const poche = !aMano && g.length < nPartite() ? `<div class="giallo">Ci sono solo ${plur(g.length, "partita consigliata", "partite consigliate")}${giornoAttivo() ? " in questo giorno: prova «Tutti» o aggiungine altre" : ": aggiungine altre dall'elenco"}.</div>` : "";
  box.innerHTML = `${htmlComandi()}${poche}<div class="gi-w"><div class="gi-due"><div class="gi-tb"><div class="gi-tt"><b>${aMano ? "Partite scelte da te" : "Partite consigliate"}: ${g.length}</b>
      ${aMano ? '<button type="button" data-az="gir-rifai">Torna alle consigliate</button>' : ""}${zero() ? `<button type="button" data-az="gir-esempio">${tipi().some(Boolean) ? "Svuota le colonne" : "Riempi le colonne per me"}</button>` : ""}${g.length ? `<button type="button" data-az="gir-zero">${zero() ? "Togli tutte le partite" : "Scegli da zero"}</button>` : ""}<button type="button" class="${elenco ? "on" : ""}" aria-expanded="${elenco}" data-az="gir-elenco">Aggiungi partite</button></div>
      ${elenco ? `<div class="gi-altre"><input type="search" class="si-cerca" data-scrivi="gir-cerca" value="${esc(cerca)}" placeholder="Cerca squadra o campionato" aria-label="Cerca una partita da aggiungere"><div id="gir-lista">${htmlAltre(dentroOra())}</div></div>` : ""}
      ${zero() ? htmlTipi() : ""}${g.map((x, k) => riga(x, c.lista.map((b) => b.ids[k]))).join("") || vuoto("Nessuna partita scelta: spuntale nell'elenco.")}</div>
    <div id="gir-tel" class="si-tel">${htmlRiepilogoGirevole()}</div>
    ${!si ? '<div class="gi-bo"><p class="aiuto">Le bollette compaiono qui quando ogni colonna ha il suo tipo di pronostico.</p></div>' : g.length > 1 ? `<div class="gi-bo"><div class="gi-bt"><h3 class="si-alt">Le ${c.lista.length} bollette</h3>${mano ? `<button type="button" data-az="gir-calcolate">Annulla ${plur(mano, "modifica", "modifiche")}</button>` : '<small class="muted">Tocca un pronostico per cambiarlo</small>'}</div><div class="gi-g">${c.lista.map((b, n) => bolletta(g, b, n, prima[n])).join("")}</div></div>` : ""}</div></div>`;
}

// --- azioni ------------------------------------------------------------------------------------
function ridisegna(el = null) {
  salva();
  const box = $("cos-girevole"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `[data-${d.az ? "az" : "cambia"}="${d.az || d.cambia}"]${["k", "n", "v", "a", "ref", "id"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  const su = box.querySelector("#gir-lista")?.scrollTop || 0;
  renderGirevole(true);
  if ($("pan-corpo").dataset.scheda === "sistema") $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  const l = box.querySelector("#gir-lista");
  if (l) l.scrollTop = su;
  if (chi) box.querySelector(chi)?.focus({ preventScroll: true });
}
azioni["gir-versione"] = (d, el) => { st.versione = d.v; ridisegna(el); };
azioni["gir-giorno"] = (d, el) => { st.giorno = d.v; st.scelte = null; ridisegna(el); };
azioni["gir-n"] = (d, el) => { if (!d.v) return; st[zero() ? "nZero" : "n"] = Number(d.v); st.scelte = null; ridisegna(el); };
azioni["gir-schedine"] = (d, el) => { scriviTante(d.v ? Number(d.v) : null); ridisegna(el); };
azioni["gir-giri"] = (d, el) => { st.giri = Number(d.v); ridisegna(el); };
azioni["gir-esempio"] = (d, el) => { st.tipi = tipi().some(Boolean) ? [] : [...ESEMPIO[st.giri]]; ridisegna(el); };
cambi["gir-tipo"] = (d, el) => { st.tipi = tipi().map((t, i) => (i === Number(d.n) ? el.value || null : t)); ridisegna(el); };
azioni["gir-alta"] = (d, el) => { st.alta = d.v; ridisegna(el); };
azioni["gir-gol"] = (d, el) => { st.gol = d.v; ridisegna(el); };
azioni["gir-calcolate"] = (d, el) => {
  const o = opzioni(giocate());
  for (const x of giocate()) for (let b = 0; b < SCHEDINE.at(-1); b++) st.mano = cambiaCasella(st.mano, o, x.m.ref, b, null);
  ridisegna(el);
};
azioni["gir-rifai"] = (d, el) => { st.scelte = null; elenco = false; cerca = ""; ridisegna(el); };
azioni["gir-zero"] = (d, el) => { st.scelte = []; elenco = true; ridisegna(el); };
azioni["gir-elenco"] = (d, el) => { elenco = !elenco; cerca = ""; ridisegna(el); };
scritture["gir-cerca"] = (d, el) => { cerca = el.value; $("gir-lista").innerHTML = htmlAltre(dentroOra()); };
cambi["gir-menu"] = (d, el) => azioni[d.a]({ v: el.value }, el);
cambi["gir-partita"] = (d, el) => {
  const s = giocate().map((x) => x.m.ref);
  if (el.checked && s.length >= MAX) { toast(`Il metodo arriva a ${MAX} partite: togline prima una`); el.checked = false; return; }
  st.scelte = el.checked ? [...s, d.k] : s.filter((ref) => ref !== d.k);
  if (!el.checked) elenco = true; // tolta una partita, serve l'elenco per metterne un'altra
  ridisegna(el);
};
// Dopo una modifica o un invio il numero di schedine non cambia piu' da solo: le bollette devono restare quelle.
const ferma = (o) => { if (o.versione !== "originale") scriviTante(o.schedine); };
cambi["gir-casella"] = (d, el) => {
  const g = giocate(), n = Number(d.n), k = g.findIndex((x) => x.m.ref === d.ref), o = opzioni(g);
  ferma(o);
  if (k >= 0) st.mano = cambiaCasella(st.mano, o, d.ref, n, el.value === bolletteCalcolate(g, o)[n][k] ? null : el.value);
  ridisegna(el);
};
// Una quota appena scritta: si aspetta che il fuoco sia passato alla casella dopo, cosi' con Tab se ne scrivono tante di fila.
const dopo = () => { salva(); setTimeout(() => ridisegna(document.activeElement)); };
cambi["gir-quota"] = (d, el) => {
  const q = num(el.value), { [d.id]: _, ...resto } = st.quote[d.ref] || {};
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  st.quote = { ...st.quote, [d.ref]: q > 1 ? { ...resto, [d.id]: arrotondaQuota(q) } : resto };
  dopo();
};
usaIn.girevole = (v) => { st.euro = v; salva(); };
cambi["gir-euro"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st.euro = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi mettere su ogni bolletta");
  dopo();
};
azioni["gir-invia"] = (d, el) => {
  const prima = firma(giocate(), { ids: giocate().map(() => "") });
  leggi(); // la pagina puo' essere aperta da ore
  const g = giocate(), n = Number(d.n), lista = conti(g).lista, b = lista[n];
  if (g.length < 2 || firma(g, { ids: g.map(() => "") }) !== prima) { toast("Una partita è già iniziata: controlla le bollette aggiornate"); ridisegna(); return; }
  apriBankbet(buildUrl(conConto("girevole", girevoleParams(g.map((x, k) => ({ m: x.m, id: b.ids[k], quota: quota(x, b.ids[k]), stimata: stimata(x, b.ids[k]) })), n + 1, lista.length, st.euro, b.p))), toast);
  ferma(opzioni(g));
  st.inviate = [...new Set([...st.inviate, firma(g, b)])];
  ridisegna(el);
};
azioni["gir-copia"] = async (d) => {
  const g = giocate(), l = conti(g).lista, testi = l.map((b, n) => testoBolletta(g, b, n));
  try { await navigator.clipboard.writeText(d.n === undefined ? testi.join("\n\n") : testi[Number(d.n)]); toast(d.n === undefined ? "Bollette copiate" : "Bolletta copiata"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
