// Crea bolletta, scheda «Set»: il 3-0 della favorita nelle partite di pallavolo, a gruppi di 2, 3 o 4. Stessa struttura di js/ui/pareggi.js; le quote
// dei set si scrivono a mano, accanto a quella minima da accettare.
import { $, esc, state, load, save, azioni, cambi, scritture, disegna, toast, linkPartita, nomeLega, vuoto, scheletro, telefono, fmtN, fmtQuota, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num, arrotondaQuota } from "../slip.js";
import { MIN_BOLLETTA } from "../girevole.js";
import { buildUrl, setParams } from "../bankbet.js";
import { apriBankbet } from "../apri.js";
import { MIN_SISTEMA } from "../sistema.js";
import { nomeGruppi, contiPareggi } from "../pareggi.js";
import { QUANTI, PER_COLONNA, P_MIN, partiteSet, perSet, adattaSet, quotaMinima, giocata, testoSet } from "../set.js";
import { pct, euro, barra, setAttivo } from "./sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

const MIN = Math.min(...QUANTI), MAX = Math.max(...QUANTI), SOGLIA = `${Math.round(P_MIN * 100)}%`;
// Quello che si ricorda nel browser. scelte = partite messe a mano, null = quelle consigliate; quote = {partita: {tre, uno}}, le quote scritte del 3-0 e del 3-1;
// n = partite, k = partite in ogni colonna, euro = puntata di ogni colonna.
const st = { n: 3, k: 2, giorno: null, scelte: null, quote: {}, euro: 1, ...load("pronos.set", {}) };
const salva = () => save("pronos.set", st);
let partite = [], calcolate = -1, cerca = "", elenco = false, tutte = false; // le partite ancora da giocare, in ordine di scelta

function leggi() {
  if (calcolate !== state.calcolato) {
    calcolate = state.calcolato;
    const tutte = partiteSet(state.grezze.find((s) => s.id === "volley_tutte")), vive = new Set(tutte.map((m) => m.ref));
    partite = perSet(filtraPerLega(tutte, new Set(state.legheSel)));
    // quote di partite che non ci sono piu' si dimenticano (senza dati non si tocca niente)
    if (vive.size) st.quote = Object.fromEntries(Object.entries(st.quote).filter(([ref]) => vive.has(ref)));
  }
  partite = partite.filter((m) => !iniziata(m.quando));
}
const giorni = () => [...new Set(partite.map((m) => m.giorno))].sort();
// Giorno in uso: quello scelto se c'e' ancora, altrimenti il primo con abbastanza partite adatte, altrimenti il primo.
function giornoAttivo() {
  const g = giorni(), quante = (x) => partite.filter((m) => m.giorno === x && adattaSet(m)).length;
  return st.giorno === "" || g.includes(st.giorno) ? st.giorno : g.find((x) => quante(x) >= st.n) ?? g.find((x) => quante(x) >= MIN) ?? g[0] ?? "";
}
const delGiorno = () => { const g = giornoAttivo(); return g ? partite.filter((m) => m.giorno === g) : partite; };
function giocate() {
  if (st.scelte?.length && partite.length && !partite.some((m) => st.scelte.includes(m.ref))) st.scelte = null; // erano di ieri
  const l = st.scelte ? partite.filter((m) => st.scelte.includes(m.ref)) : delGiorno().filter(adattaSet).slice(0, st.n);
  return [...l].sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it"));
}
const mie = (m) => st.quote[m.ref] ?? {};
const gambe = () => giocate().map((m) => giocata(m, mie(m)));
// La scheda della partita c'e' solo se una sezione ha un pronostico su di lei.
const nomePartita = (m) => { const p = state.partiteTutte.find((x) => x.sport === "Pallavolo" && x.partita === m.partita && x.giorno === m.giorno); return p ? linkPartita(p.ref, m.partita) : `<b>${esc(m.partita)}</b>`; };

// Partite in ogni colonna: mai piu' di quelle giocate.
const perColonna = (n = giocate().length) => Math.min(st.k, Math.max(2, n));

// --- pagina ------------------------------------------------------------------------------------
const spunta = (m, dentro) => `<input type="checkbox" data-cambia="set-partita" data-k="${esc(m.ref)}" ${dentro ? "checked" : ""} aria-label="${esc(`Metti fra le partite ${m.partita}`)}">`;
const ora = (m) => `<time title="${esc(nomeGiorno(m.giorno))}">${giornoAttivo() || giorni().length < 2 ? "" : `<small>${m.giorno.slice(8, 10)}/${m.giorno.slice(5, 7)}</small>`}${m.quando.slice(11, 16)}</time>`;
const perc = (p) => `${Math.round(p * 100)}%`;
const casella = (m, quale) => { const x = m[quale], q = mie(m)[quale];
  return `<label class="pa-q"><small>Quota ${x.id}</small><input inputmode="decimal" autocomplete="off" data-cambia="set-quota" data-ref="${esc(m.ref)}" data-k="${quale}" value="${q ? fmtQuota(q) : ""}" placeholder="min ${fmtQuota(quotaMinima(x.p))}" aria-label="${esc(`Quota ${x.id}, minima ${fmtQuota(quotaMinima(x.p))}, ${m.partita}`)}"></label>`; };
function riga(m) {
  const g = giocata(m, mie(m)), cella = (quale) => `<span class="${g.quale === quale ? "pa-x" : "pa-a"}"><small>${m[quale].id}</small>${perc(m[quale].p)}</span>`;
  return `<div class="pa-r se-r">${spunta(m, true)}${ora(m)}<div class="gi-n">${nomePartita(m)}<small>${esc(nomeLega(m.lega))}</small><small>Favorita ${esc(m.fav)}${m.q ? `, ${fmtQuota(m.q)}` : ", quota non disponibile"}</small>${g.conviene ? (g.quale === "uno" ? `<small class="se-no">Si gioca il ${g.id}: la sua quota conviene di più</small>` : "") : `<small class="se-no">${fmtQuota(g.quota)} è sotto la quota minima, ${fmtQuota(quotaMinima(g.p))}</small>`}</div>
    ${cella("tre")}${casella(m, "tre")}${cella("uno")}${casella(m, "uno")}</div>`;
}
const altra = (m) => `<label class="gi-al">${spunta(m, false)}${ora(m)}<span class="tronca"><b>${esc(m.partita)}</b> <small>${esc(nomeLega(m.lega))}</small></span><span class="${adattaSet(m) ? "" : "muted"}">${m.tre.id} ${perc(m.tre.p)} · fav. ${m.q ? fmtQuota(m.q) : "–"}</span></label>`;
function htmlAltre() {
  const q = cerca.trim().toLowerCase(), dentro = new Set(giocate().map((m) => m.ref));
  const l = delGiorno().filter((m) => !dentro.has(m.ref) && (!q || `${m.partita} ${m.lega}`.toLowerCase().includes(q)));
  return l.map(altra).join("") || vuoto(q ? "Nessuna partita con questo nome." : "Nessun'altra partita.");
}
const POCHE = 6; // colonne mostrate prima di «Mostra tutte»
function htmlColonne() {
  const g = gambe(), k = perColonna(g.length), l = contiPareggi(g, st.euro, k).colonne;
  if (!l.length) return "";
  const una = (c, n) => { const q = c.reduce((a, i) => a * g[i].quota, 1), p = c.reduce((a, i) => a * g[i].p, 1);
    return `<div class="pa-c"><span class="pa-n">${n + 1}</span><span class="pa-d">${c.map((i) => `<span>${esc(g[i].m.partita)} <b>${g[i].id}</b></span>`).join("")}</span><span class="pa-v"><b>${euro(q * st.euro)}</b><small>quota ${fmtQuota(q)} · ${pct(p)}</small></span></div>`; };
  return `<div class="gi-tb pa-co"><div class="gi-tt"><b>Le colonne: ${l.length}</b>${l.length > POCHE ? `<button type="button" aria-expanded="${tutte}" data-az="set-tutte">${tutte ? "Mostra meno" : "Mostra tutte"}</button>` : ""}</div>${(tutte ? l : l.slice(0, POCHE)).map(una).join("")}</div>`;
}
export function htmlRiepilogoSet() {
  leggi();
  const g = gambe(), k = perColonna(g.length), c = contiPareggi(g, st.euro, k), sola = c.colonne.length === 1, min = sola ? MIN_BOLLETTA : MIN_SISTEMA, mancano = g.filter((x) => x.stimata).length;
  if (g.length < 2) return '<div class="si-ri"><h3>I tuoi set</h3><p class="muted">Scegli almeno due partite.</p></div>';
  const con = (x) => { const r = c.con[x]; return r && `<div class="si-max"><span>Con ${x} risultati giusti<small>probabilità ${pct(r.p)}</small></span><b>${euro(r.min) === euro(r.max) ? euro(r.min) : `${euro(r.min)} – ${euro(r.max)}`}</b></div>`; };
  return `<div class="si-ri"><h3>I tuoi set</h3><div class="si-sp"><div><small>Spesa</small><b>${euro(c.spesa)}</b></div><label>€ a colonna<input inputmode="decimal" autocomplete="off" data-cambia="set-euro" value="${fmtN(st.euro)}"></label></div>
    <p class="muted">${plur(g.length, "partita", "partite")}, ${plur(c.colonne.length, "colonna", "colonne")} da ${k} risultati</p>${c.spesa < min - 1e-9 ? `<div class="giallo">Sotto il minimo di Sisal, ${euro(min)}: metti almeno ${fmtN(Math.ceil((min / c.colonne.length) * 100 - 1e-9) / 100)} € a colonna.</div>` : ""}
    ${mancano ? `<div class="giallo">${mancano === 1 ? "Manca la quota di 1 partita" : `Mancano le quote di ${mancano} partite`}: gli incassi sono calcolati con la quota minima.</div>` : ""}
    ${htmlCassa("set", { pezzi: c.colonne.length, sistema: !sola, resa: mancano ? null : c.torna, unita: "a colonna" })}
    <h3>Quanto è probabile</h3>${barra(sola ? "Vincere" : "Vincere almeno una colonna", c.vincere)}${barra("Riprendere la spesa", c.riprendere)}
    ${[k, k + 1, k + 2].map(con).filter(Boolean).join("")}
    ${mancano ? "" : `<div class="si-max"><span>In media torna<small>per ogni euro, con le nostre probabilità</small></span><b class="${c.torna < 1 ? "neg" : "pos"}">${euro(c.torna)}</b></div>`}
    <button type="button" class="primario" data-az="set-invia">Invia a BankBet</button>${sola ? '<button type="button" data-az="set-piano">In un Masaniello o ciclo</button>' : ""}<button type="button" data-az="set-copia">Copia le partite</button>
    <p class="nota">Con meno di ${k} risultati giusti non si vince niente. Sotto la quota minima la giocata, in media, perde.</p></div>`;
}
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
function htmlComandi() {
  const g = giorni(), quante = QUANTI.map((n) => [String(n), String(n)]), n = st.scelte ? "" : String(st.n), tot = giocate().length, k = perColonna(tot);
  const voci = [...(g.length > 1 ? [["Giorno", "set-giorno", [["", "Tutti"], ...g.map((x) => [x, nomeGiorno(x)])], giornoAttivo()]] : []), ["Partite", "set-n", telefono() || !st.scelte ? quante : [["", "a mano"], ...quante], n],
    ["Per colonna", "set-k", PER_COLONNA.filter((x) => x <= Math.max(2, tot)).map((x) => [String(x), String(x)]), String(k)]];
  const aiuto = `Il 3-0 della favorita (0-3 se gioca fuori), almeno al ${SOGLIA}, ${k >= tot ? "tutti in una colonna: devono uscire tutti" : `in ${k === 2 ? "tutte le" : "tutti i"} ${nomeGruppi(k)}: ne servono almeno ${k}`}. Scrivi la quota del bookmaker: sotto la minima non conviene.`;
  if (!telefono()) return `<div class="si-cm">${voci.map(([t, az, l, v]) => `<label>${t}<select data-cambia="set-menu" data-a="${az}">${l.map(([k, nome]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(nome)}</option>`).join("")}</select></label>`).join("")}<span class="muted">${aiuto}</span></div>`;
  const riassunto = [giornoAttivo() ? nomeGiorno(giornoAttivo()) : "Tutti i giorni", st.scelte ? "partite scelte da te" : `${st.n} partite`, `${k} per colonna`].join(" · ");
  return `<div class="intestazione"><h2>Set</h2><span class="conteggio">pallavolo</span></div><details class="rias"${$("cos-set")?.querySelector(".rias")?.open ? " open" : ""}><summary><span>${esc(riassunto)}</span><b>Cambia</b></summary><div class="si-com">${voci.map(([t, az, l, v]) => `<div><span class="et">${t}</span>${chips(l, v, az)}</div>`).join("")}</div></details>
    <p class="aiuto">${aiuto}</p>`;
}
function avviso(g) {
  if (st.scelte || g.length >= st.n) return "";
  const dove = giornoAttivo() ? "in questo giorno" : "nei prossimi giorni", quante = g.length ? `Solo ${plur(g.length, "partita ha", "partite hanno")}` : "Nessuna partita ha";
  return `<div class="giallo">${quante} il 3-0 almeno al ${SOGLIA} e la favorita fino a 1,30 ${dove}${g.length < MIN ? ": meglio non giocare" : ""}.</div>`;
}
export function renderSet(forza = false) {
  const box = $("cos-set"), a = document.activeElement;
  if (!box || (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox")) return; // l'utente sta scrivendo
  leggi();
  if (!partite.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna partita di pallavolo ancora da giocare."); return; }
  const g = giocate(), aMano = !!st.scelte;
  box.innerHTML = `${htmlComandi()}${avviso(g)}<div class="gi-w"><div class="gi-due"><div class="gi-tb"><div class="gi-tt"><b>${aMano ? "Partite scelte da te" : "Partite consigliate"}: ${g.length}</b>
      ${aMano ? '<button type="button" data-az="set-rifai">Torna alle partite consigliate</button>' : ""}<button type="button" class="${elenco ? "on" : ""}" aria-expanded="${elenco}" data-az="set-elenco">Aggiungi partite</button></div>
      ${elenco ? `<div class="gi-altre"><input type="search" class="si-cerca" data-scrivi="set-cerca" value="${esc(cerca)}" placeholder="Cerca squadra o campionato" aria-label="Cerca una partita da aggiungere"><div id="set-lista" class="gi-lista">${htmlAltre()}</div></div>` : ""}
      ${g.map(riga).join("") || vuoto("Nessuna partita scelta: spuntale nell'elenco.")}</div><div class="si-tel">${htmlRiepilogoSet()}</div><div class="gi-bo">${htmlColonne()}</div></div></div>`;
}

// --- azioni ------------------------------------------------------------------------------------
function ridisegna(el = null) {
  salva();
  const box = $("cos-set"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `[data-${d.az ? "az" : "cambia"}="${d.az || d.cambia}"]${["k", "n", "v", "a", "ref"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  const su = $("set-lista")?.scrollTop || 0;
  renderSet(true);
  if ($("pan-corpo").dataset.scheda === "sistema" && setAttivo()) $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  if ($("set-lista")) $("set-lista").scrollTop = su;
  if (chi) box.querySelector(chi)?.focus({ preventScroll: true });
}
cambi["set-menu"] = (d, el) => azioni[d.a]({ v: el.value }, el);
azioni["set-giorno"] = (d, el) => { st.giorno = d.v; st.scelte = null; ridisegna(el); };
azioni["set-n"] = (d, el) => { if (!d.v) return; st.n = Number(d.v); st.scelte = null; ridisegna(el); };
azioni["set-k"] = (d, el) => { st.k = Number(d.v); tutte = false; ridisegna(el); };
azioni["set-tutte"] = (d, el) => { tutte = !tutte; ridisegna(el); };
azioni["set-rifai"] = (d, el) => { st.scelte = null; elenco = false; cerca = ""; ridisegna(el); };
azioni["set-elenco"] = (d, el) => { elenco = !elenco; cerca = ""; ridisegna(el); };
scritture["set-cerca"] = (d, el) => { cerca = el.value; $("set-lista").innerHTML = htmlAltre(); };
cambi["set-partita"] = (d, el) => {
  const s = giocate().map((m) => m.ref);
  if (el.checked && s.length >= MAX) { toast(`Si arriva a ${MAX} partite: togline prima una`); el.checked = false; return; }
  st.scelte = el.checked ? [...s, d.k] : s.filter((ref) => ref !== d.k);
  if (!el.checked) elenco = true; // tolta una partita, serve l'elenco per metterne un'altra
  ridisegna(el);
};
// Si aspetta che il fuoco sia passato alla casella dopo, cosi' con Tab si scrivono tante quote di fila.
const dopo = () => { salva(); setTimeout(() => ridisegna(document.activeElement)); };
cambi["set-quota"] = (d, el) => {
  const q = num(el.value), { [d.ref]: vecchie = {}, ...resto } = st.quote, { [d.k]: _, ...altre } = vecchie;
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  const nuove = q > 1 ? { ...altre, [d.k]: arrotondaQuota(q) } : altre;
  st.quote = Object.keys(nuove).length ? { ...resto, [d.ref]: nuove } : resto;
  dopo();
};
usaIn.set = (v) => { st.euro = v; salva(); };
cambi["set-euro"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st.euro = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi giocare");
  dopo();
};
azioni["set-invia"] = (d, el) => {
  const prima = giocate().map((m) => m.ref).join();
  leggi(); // la pagina puo' essere aperta da ore
  const g = gambe();
  if (g.length < 2 || g.map((x) => x.m.ref).join() !== prima) { toast("Una partita è già iniziata: controlla le colonne aggiornate"); ridisegna(el); return; }
  const k = perColonna(g.length);
  apriBankbet(buildUrl(conConto("set", setParams(g, st.euro, contiPareggi(g, st.euro, k).vincere, k))), toast);
};
// Solo quando i risultati stanno tutti in una colonna: un Masaniello o un ciclo giocano una bolletta, non un sistema.
azioni["set-piano"] = () => { leggi(); disegna.versoMultipla(gambe().map(({ m, id, quota, stimata }) => ({ e: m.partita, m: "Risultato esatto", s: id, o: stimata ? 0 : quota, q: m.quando, sp: "Pallavolo", l: m.lega }))); };
azioni["set-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoSet(gambe(), perColonna())); toast("Partite copiate"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
