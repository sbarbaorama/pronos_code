// Crea bolletta, scheda «Pareggi»: le partite con la X piu' probabile, giocate a gruppi di 2, 3, 4 o 5. A sinistra le partite e le colonne, a
// destra i conti e l'invio a BankBet, dove diventano una scommessa sola.
import { $, esc, state, load, save, azioni, cambi, scritture, disegna, toast, linkPartita, nomeLega, vuoto, scheletro, telefono, fmtN, fmtQuota, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num, arrotondaQuota } from "../slip.js";
import { MIN_BOLLETTA } from "../girevole.js";
import { buildUrl, pareggiParams } from "../bankbet.js";
import { apriBankbet } from "../apri.js";
import { partiteSistema, MIN_SISTEMA } from "../sistema.js";
import { QUANTI, PER_COLONNA, X_MIN, pX, perX, adattaX, nomeGruppi, contiPareggi, testoPareggi } from "../pareggi.js";
import { pct, euro, barra, pareggiAttivo } from "./sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

const MIN = Math.min(...QUANTI), MAX = Math.max(...QUANTI), SOGLIA = `${Math.round(X_MIN * 100)}%`;
// Quello che si ricorda nel browser. scelte = partite messe a mano, null = quelle consigliate; quote = {partita: quota X di Sisal};
// n = partite, k = partite in ogni colonna, euro = puntata di ogni colonna.
const st = { n: 4, k: 2, giorno: null, scelte: null, quote: {}, euro: 0.5, ...load("pronos.pareggi", {}) };
const salva = () => save("pronos.pareggi", st);
let partite = [], calcolate = -1, cerca = "", elenco = false, tutte = false; // le partite ancora da giocare, dalla X piu' probabile

function leggi() {
  if (calcolate !== state.calcolato) {
    calcolate = state.calcolato;
    const tutte = partiteSistema(state.grezze), vive = new Set(tutte.map((m) => m.ref));
    partite = perX(filtraPerLega(tutte, new Set(state.legheSel)));
    // quote di partite che non ci sono piu' si dimenticano (senza dati non si tocca niente)
    if (vive.size) st.quote = Object.fromEntries(Object.entries(st.quote).filter(([ref]) => vive.has(ref)));
  }
  partite = partite.filter((m) => !iniziata(m.quando));
}
const giorni = () => [...new Set(partite.map((m) => m.giorno))].sort();
// Giorno in uso: quello scelto se c'e' ancora, altrimenti il primo con abbastanza partite adatte, altrimenti il primo.
function giornoAttivo() {
  const g = giorni(), quante = (x) => partite.filter((m) => m.giorno === x && adattaX(m)).length;
  return st.giorno === "" || g.includes(st.giorno) ? st.giorno : g.find((x) => quante(x) >= st.n) ?? g.find((x) => quante(x) >= MIN) ?? g[0] ?? "";
}
const delGiorno = () => { const g = giornoAttivo(); return g ? partite.filter((m) => m.giorno === g) : partite; };
function giocate() {
  if (st.scelte?.length && partite.length && !partite.some((m) => st.scelte.includes(m.ref))) st.scelte = null; // erano di ieri
  const l = st.scelte ? partite.filter((m) => st.scelte.includes(m.ref)) : delGiorno().filter(adattaX).slice(0, st.n);
  return [...l].sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it"));
}
const mia = (m) => st.quote[m.ref] ?? null;
const gambe = () => giocate().map((m) => ({ m, quota: mia(m) ?? m.es.X.q, stimata: !mia(m) }));

// Partite in ogni colonna: mai piu' di quelle giocate.
const perColonna = (n = giocate().length) => Math.min(st.k, Math.max(2, n));

// --- pagina ------------------------------------------------------------------------------------
const spunta = (m, dentro) => `<input type="checkbox" data-cambia="par-partita" data-k="${esc(m.ref)}" ${dentro ? "checked" : ""} aria-label="${esc(`Metti fra i pareggi ${m.partita}`)}">`;
const ora = (m) => `<time title="${esc(nomeGiorno(m.giorno))}">${giornoAttivo() || giorni().length < 2 ? "" : `<small>${m.giorno.slice(8, 10)}/${m.giorno.slice(5, 7)}</small>`}${m.quando.slice(11, 16)}</time>`;
const perc = (p) => `${Math.round(p * 100)}%`;
const riga = (m) => `<div class="pa-r">${spunta(m, true)}${ora(m)}<div class="gi-n">${linkPartita(m.ref, m.partita)}<small>${esc(nomeLega(m.lega))}</small></div>
    <span class="pa-a"><small>1</small>${perc(m.es[1].p)}</span><span class="pa-x${adattaX(m) ? "" : " bassa"}"><small>X</small>${perc(pX(m))}</span><span class="pa-a"><small>2</small>${perc(m.es[2].p)}</span>
    <label class="pa-q"><small>Quota X</small><input inputmode="decimal" autocomplete="off" data-cambia="par-quota" data-ref="${esc(m.ref)}" value="${mia(m) ? fmtQuota(mia(m)) : ""}" placeholder="${fmtQuota(m.es.X.q)}" aria-label="${esc(`Quota X di Sisal, ${m.partita}`)}"></label></div>`;
const altra = (m) => `<label class="gi-al">${spunta(m, false)}${ora(m)}<span class="tronca"><b>${esc(m.partita)}</b> <small>${esc(nomeLega(m.lega))}</small></span><span class="${adattaX(m) ? "" : "muted"}">X ${perc(pX(m))} · ${fmtQuota(m.es.X.q)}</span></label>`;
function htmlAltre() {
  const q = cerca.trim().toLowerCase(), dentro = new Set(giocate().map((m) => m.ref));
  const l = delGiorno().filter((m) => !dentro.has(m.ref) && (!q || `${m.partita} ${m.lega}`.toLowerCase().includes(q)));
  return l.map(altra).join("") || vuoto(q ? "Nessuna partita con questo nome." : "Nessun'altra partita.");
}
const POCHE = 6; // colonne mostrate prima di «Mostra tutte»
function htmlColonne() {
  const g = gambe(), k = perColonna(g.length), l = contiPareggi(g, st.euro, k).colonne;
  if (!l.length) return "";
  const una = (c, n) => { const q = c.reduce((a, i) => a * g[i].quota, 1), p = c.reduce((a, i) => a * pX(g[i].m), 1);
    return `<div class="pa-c"><span class="pa-n">${n + 1}</span><span class="pa-d">${c.map((i) => `<span>${esc(g[i].m.partita)}</span>`).join("")}</span><span class="pa-v"><b>${euro(q * st.euro)}</b><small>quota ${fmtQuota(q)} · ${pct(p)}</small></span></div>`; };
  return `<div class="gi-tb pa-co"><div class="gi-tt"><b>Le colonne: ${l.length}</b>${l.length > POCHE ? `<button type="button" aria-expanded="${tutte}" data-az="par-tutte">${tutte ? "Mostra meno" : "Mostra tutte"}</button>` : ""}</div>${(tutte ? l : l.slice(0, POCHE)).map(una).join("")}</div>`;
}
export function htmlRiepilogoPareggi() {
  leggi();
  const g = gambe(), k = perColonna(g.length), c = contiPareggi(g, st.euro, k), sola = c.colonne.length === 1, min = sola ? MIN_BOLLETTA : MIN_SISTEMA;
  if (g.length < 2) return '<div class="si-ri"><h3>I tuoi pareggi</h3><p class="muted">Scegli almeno due partite.</p></div>';
  const con = (x) => { const r = c.con[x]; return r && `<div class="si-max"><span>Con ${x} pareggi<small>probabilità ${pct(r.p)}</small></span><b>${euro(r.min) === euro(r.max) ? euro(r.min) : `${euro(r.min)} – ${euro(r.max)}`}</b></div>`; };
  return `<div class="si-ri"><h3>I tuoi pareggi</h3><div class="si-sp"><div><small>Spesa</small><b>${euro(c.spesa)}</b></div><label>€ a colonna<input inputmode="decimal" autocomplete="off" data-cambia="par-euro" value="${fmtN(st.euro)}"></label></div>
    <p class="muted">${plur(g.length, "partita", "partite")}, ${plur(c.colonne.length, "colonna", "colonne")} da ${k} X</p>${c.spesa < min - 1e-9 ? `<div class="giallo">Sotto il minimo di Sisal, ${euro(min)}: metti almeno ${fmtN(Math.ceil((min / c.colonne.length) * 100 - 1e-9) / 100)} € a colonna.</div>` : ""}
    ${htmlCassa("pareggi", { pezzi: c.colonne.length, sistema: !sola, resa: c.torna, unita: "a colonna" })}
    <h3>Quanto è probabile</h3>${barra(sola ? "Vincere" : "Vincere almeno una colonna", c.vincere)}${barra("Riprendere la spesa", c.riprendere)}
    ${[k, k + 1, k + 2].map(con).filter(Boolean).join("")}
    <div class="si-max"><span>In media torna<small>per ogni euro, con le nostre probabilità</small></span><b class="${c.torna < 1 ? "neg" : "pos"}">${euro(c.torna)}</b></div>
    ${c.tornaBook === null ? "" : `<div class="si-max"><span>Secondo Bet365<small>per ogni euro, con le probabilità delle sue quote</small></span><b class="${c.tornaBook < 1 ? "neg" : "pos"}">${euro(c.tornaBook)}</b></div>`}
    <button type="button" class="primario" data-az="par-invia">Invia a BankBet</button><button type="button" data-az="par-copia">Copia le partite</button>
    <p class="nota">${k === 2 ? "Con un solo pareggio" : `Con meno di ${k} pareggi`} non si vince niente. Le quote sono di Bet365: scrivi quella di Sisal accanto alla partita.</p></div>`;
}
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
function htmlComandi() {
  const g = giorni(), quante = QUANTI.map((n) => [String(n), String(n)]), n = st.scelte ? "" : String(st.n), tot = giocate().length, k = perColonna(tot);
  const voci = [...(g.length > 1 ? [["Giorno", "par-giorno", [["", "Tutti"], ...g.map((x) => [x, nomeGiorno(x)])], giornoAttivo()]] : []), ["Partite", "par-n", telefono() || !st.scelte ? quante : [["", "a mano"], ...quante], n],
    ["Per colonna", "par-k", PER_COLONNA.filter((x) => x <= Math.max(2, tot)).map((x) => [String(x), String(x)]), String(k)]];
  const aiuto = `Le partite con la X più probabile, almeno al ${SOGLIA}, ${k >= tot ? `tutte in una colonna: servono ${k} pareggi su ${k}` : `giocate in ${k === 2 ? "tutte le" : "tutti i"} ${nomeGruppi(k)}: servono almeno ${k} pareggi`} per vincere.`;
  if (!telefono()) return `<div class="si-cm">${voci.map(([t, az, l, v]) => `<label>${t}<select data-cambia="par-menu" data-a="${az}">${l.map(([k, nome]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(nome)}</option>`).join("")}</select></label>`).join("")}<span class="muted">${aiuto}</span></div>`;
  const riassunto = [giornoAttivo() ? nomeGiorno(giornoAttivo()) : "Tutti i giorni", st.scelte ? "partite scelte da te" : `${st.n} partite`, `${k} per colonna`].join(" · ");
  return `<div class="intestazione"><h2>Pareggi</h2><span class="conteggio">calcio</span></div><details class="rias"${$("cos-pareggi")?.querySelector(".rias")?.open ? " open" : ""}><summary><span>${esc(riassunto)}</span><b>Cambia</b></summary><div class="si-com">${voci.map(([t, az, l, v]) => `<div><span class="et">${t}</span>${chips(l, v, az)}</div>`).join("")}</div></details>
    <p class="aiuto">${aiuto}</p>`;
}
function avviso(g) {
  if (st.scelte || g.length >= st.n) return "";
  const dove = giornoAttivo() ? "in questo giorno" : "nei prossimi giorni", quante = g.length ? `Solo ${plur(g.length, "partita ha", "partite hanno")}` : "Nessuna partita ha";
  return `<div class="giallo">${quante} la X almeno al ${SOGLIA} ${dove}${g.length < MIN ? ": meglio non giocare i pareggi" : ""}.</div>`;
}
export function renderPareggi(forza = false) {
  const box = $("cos-pareggi"), a = document.activeElement;
  if (!box || (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox")) return; // l'utente sta scrivendo
  leggi();
  if (!partite.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna partita di calcio con le quote che servono."); return; }
  const g = giocate(), aMano = !!st.scelte;
  box.innerHTML = `${htmlComandi()}${avviso(g)}<div class="gi-w"><div class="gi-due"><div class="gi-tb"><div class="gi-tt"><b>${aMano ? "Partite scelte da te" : "Partite consigliate"}: ${g.length}</b>
      ${aMano ? '<button type="button" data-az="par-rifai">Torna alle partite consigliate</button>' : ""}<button type="button" class="${elenco ? "on" : ""}" aria-expanded="${elenco}" data-az="par-elenco">Aggiungi partite</button></div>
      ${elenco ? `<div class="gi-altre"><input type="search" class="si-cerca" data-scrivi="par-cerca" value="${esc(cerca)}" placeholder="Cerca squadra o campionato" aria-label="Cerca una partita da aggiungere"><div id="par-lista" class="gi-lista">${htmlAltre()}</div></div>` : ""}
      ${g.map(riga).join("") || vuoto("Nessuna partita scelta: spuntale nell'elenco.")}</div><div class="si-tel">${htmlRiepilogoPareggi()}</div><div class="gi-bo">${htmlColonne()}</div></div></div>`;
}

// --- azioni ------------------------------------------------------------------------------------
function ridisegna(el = null) {
  salva();
  const box = $("cos-pareggi"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `[data-${d.az ? "az" : "cambia"}="${d.az || d.cambia}"]${["k", "n", "v", "a", "ref"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  const su = $("par-lista")?.scrollTop || 0;
  renderPareggi(true);
  if ($("pan-corpo").dataset.scheda === "sistema" && pareggiAttivo()) $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  if ($("par-lista")) $("par-lista").scrollTop = su;
  if (chi) box.querySelector(chi)?.focus({ preventScroll: true });
}
cambi["par-menu"] = (d, el) => azioni[d.a]({ v: el.value }, el);
azioni["par-giorno"] = (d, el) => { st.giorno = d.v; st.scelte = null; ridisegna(el); };
azioni["par-n"] = (d, el) => { if (!d.v) return; st.n = Number(d.v); st.scelte = null; ridisegna(el); };
azioni["par-k"] = (d, el) => { st.k = Number(d.v); tutte = false; ridisegna(el); };
azioni["par-tutte"] = (d, el) => { tutte = !tutte; ridisegna(el); };
azioni["par-rifai"] = (d, el) => { st.scelte = null; elenco = false; cerca = ""; ridisegna(el); };
azioni["par-elenco"] = (d, el) => { elenco = !elenco; cerca = ""; ridisegna(el); };
scritture["par-cerca"] = (d, el) => { cerca = el.value; $("par-lista").innerHTML = htmlAltre(); };
cambi["par-partita"] = (d, el) => {
  const s = giocate().map((m) => m.ref);
  if (el.checked && s.length >= MAX) { toast(`Si arriva a ${MAX} partite: togline prima una`); el.checked = false; return; }
  st.scelte = el.checked ? [...s, d.k] : s.filter((ref) => ref !== d.k);
  if (!el.checked) elenco = true; // tolta una partita, serve l'elenco per metterne un'altra
  ridisegna(el);
};
// Si aspetta che il fuoco sia passato alla casella dopo, cosi' con Tab si scrivono tante quote di fila.
const dopo = () => { salva(); setTimeout(() => ridisegna(document.activeElement)); };
cambi["par-quota"] = (d, el) => {
  const q = num(el.value), { [d.ref]: _, ...resto } = st.quote;
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  st.quote = q > 1 ? { ...resto, [d.ref]: arrotondaQuota(q) } : resto;
  dopo();
};
usaIn.pareggi = (v) => { st.euro = v; salva(); };
cambi["par-euro"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st.euro = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi giocare");
  dopo();
};
azioni["par-invia"] = (d, el) => {
  const prima = giocate().map((m) => m.ref).join();
  leggi(); // la pagina puo' essere aperta da ore
  const g = gambe();
  if (g.length < 2 || g.map((x) => x.m.ref).join() !== prima) { toast("Una partita è già iniziata: controlla le colonne aggiornate"); ridisegna(el); return; }
  const k = perColonna(g.length);
  apriBankbet(buildUrl(conConto("pareggi", pareggiParams(g, st.euro, contiPareggi(g, st.euro, k).vincere, k))), toast);
};
azioni["par-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoPareggi(gambe(), perColonna())); toast("Partite copiate"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
