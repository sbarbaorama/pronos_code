// Pannello: multipla in costruzione, bollette salvate e richieste di analisi.
import { $, esc, ico, state, save, load, repo, azioni, cambi, scritture, disegna, warn, toast, chiedi, fmtN, fmtQuota, fmtPct, fmtV, fmtEuro, fmtQuando, clsV, plur, telefono, quandoLive } from "./base.js";
import { vaHtml } from "./segui.js";
import { riepilogo, toggleLeg, num, arrotondaQuota } from "../slip.js";
import { gambaDa } from "../builder.js";
import { contrasta } from "../consenso.js";
import { iniziata, safeHtml } from "../model.js";
import { nomeDefault, nomeBolletta, statoBolletta, stessaBolletta, nuovaBolletta, salvaBolletta, eliminaBolletta, segnaInviata, segnaEsito } from "../salvate.js";
import { conEsiti, serveCompleto } from "../storico.js";
import { buildUrl, slipParams, MAX_GAMBE } from "../bankbet.js";
import { apriBankbet } from "../apri.js";
import { messaggioErrore, etaRichiesta } from "../repo.js";
import { htmlRiepilogo, sistemaAttivo, sistemaPannello, girevoleAttivo, multiAttivo, pareggiAttivo, setAttivo, combinateAttivo } from "./sistema.js";
import { htmlRiepilogoGirevole } from "./girevole.js";
import { htmlRiepilogoMulti } from "./multiesiti.js";
import { htmlRiepilogoPareggi } from "./pareggi.js";
import { htmlRiepilogoSet } from "./set.js";
import { htmlRiepilogoCombinate } from "./combinate.js";
import { htmlPiani } from "./masaniello.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

const SCADENZA = 24 * 3600e3; // dopo un giorno una richiesta senza risposta non si controlla piu'
const ESITI = { won: ["Vinta", "alta"], lost: ["Persa", "bassa"], void: ["Rimborsata", ""] };
const ESITI_M = { won: "Vinto", lost: "Perso", void: "Rimborsato" }; // di un evento o di un pronostico; ESITI e' della bolletta
export const badgeEsito = (e, nomi = ESITI_M) => `<span class="badge ${ESITI[e]?.[1] || ""}">${nomi[e] || "In corso"}</span>`;
const badgeBolletta = (e) => badgeEsito(e, { won: ESITI.won[0], lost: ESITI.lost[0], void: ESITI.void[0] });

export const totaleTesto = () => { const q = riepilogo(state.legs).quota; return q === null ? "n.d." : fmtQuota(q); };

// Una gamba come scelta, per il risultato e per come va.
const comeScelta = (l) => ({ sport: l.sp || "", quando: l.q || "", partita: l.e, mercato: l.m, selezione: l.s });
const quandoGamba = (l) => (iniziata(l.q) ? quandoLive(comeScelta(l)) : esc(fmtQuando(l.q)));

function avvisi(legs, r) {
  const a = [];
  if (r.senzaQuota) a.push(`${r.senzaQuota === 1 ? "Un evento è" : `${r.senzaQuota} eventi sono`} senza quota: scrivila qui o in BankBet.`);
  const inizio = legs.filter((l) => iniziata(l.q));
  if (inizio.length) a.push(`Già iniziate: ${inizio.map((l) => l.e).join(", ")}.`);
  const vuote = legs.filter((l) => !l.s);
  if (vuote.length) a.push(`Senza scelta precisa: ${vuote.map((l) => l.e).join(", ")}. La inserisci in BankBet.`);
  const conRef = (l) => ({ ref: `${l.e}|${String(l.q || "").slice(0, 10)}`, partita: l.e, mercato: l.m, selezione: l.s });
  const contro = [];
  legs.forEach((x, i) => legs.slice(i + 1).forEach((y) => { if (contrasta(conRef(x), conRef(y))) contro.push(`${x.e}: ${x.s} e ${y.s}`); }));
  if (contro.length) a.push(`Scelte che si contraddicono: ${contro.join("; ")}.`);
  else if (r.doppie) a.push("Più scelte sulla stessa partita: sono legate tra loro, quindi la probabilità non si può moltiplicare. Controlla che il bookmaker le accetti insieme.");
  if (legs.length > MAX_GAMBE) a.push(`BankBet legge al massimo ${MAX_GAMBE} eventi: gli altri andrebbero persi.`);
  return a;
}

const cella = (et, v, cls = "") => `<div><span>${et}</span><b class="${cls}">${v}</b></div>`;
function numeri(legs) {
  const r = riepilogo(legs, state.puntata);
  return `<div class="numeri">${cella("Quota", r.quota === null ? "–" : fmtQuota(r.quota), "grande")}${cella("Probabilità", r.prob === null ? "–" : fmtPct(r.prob, r.prob < 10 ? 1 : 0))}
    ${cella("Valore", fmtV(r.valore), clsV(r.valore))}${cella("Vincita", fmtEuro(r.vincita))}</div>
    ${legs.length && r.prob === null && !r.doppie ? '<div class="aiuto">La probabilità compare quando si conosce per tutti gli eventi.</div>' : ""}
    ${avvisi(legs, r).map((t) => `<div class="giallo">${esc(t)}</div>`).join("")}`;
}

const resaDi = (legs) => { const r = riepilogo(legs); return r.quota === null || r.prob === null ? null : (r.prob / 100) * r.quota; };
usaIn.multipla = (v) => { state.puntata = fmtN(v); save("pronos.puntata", state.puntata); };
function htmlMultipla() {
  const { legs } = state;
  if (!legs.length) return '<div class="vuoto">La multipla è vuota.<br>Spunta un pronostico per aggiungerlo.</div>';
  return `<div class="gambe">${legs.map((l, i) => `<div class="gamba ${iniziata(l.q) ? "passata" : ""}"><div class="t"><b>${esc(l.e)}</b>
      <div class="s">${l.s ? `<b class="pick">${esc(l.s)}</b> · ` : ""}${esc(l.m)}</div>
      <div class="s">${[l.q ? quandoGamba(l) : "", l.p ? `prob. ${fmtPct(l.p)}` : "", iniziata(l.q) ? "già iniziata" : ""].filter(Boolean).join(" · ")}</div>${vaHtml(comeScelta(l))}</div>
      <input class="quota-in" inputmode="decimal" data-cambia="quota" data-i="${i}" value="${l.o > 1 ? fmtQuota(l.o) : ""}" placeholder="quota" aria-label="Quota di ${esc(l.e)}">
      <button type="button" class="icona" data-az="togli-gamba" data-i="${i}" aria-label="Togli ${esc(l.e)}">${ico("chiudi")}</button></div>`).join("")}</div>
    <label class="puntata">Puntata <span><input inputmode="decimal" id="puntata" data-scrivi="puntata" value="${esc(state.puntata)}" placeholder="0,00"> €</span></label>
    <div id="numeri">${numeri(legs)}</div>
    <div class="si-ri">${htmlCassa("multipla", { resa: resaDi(legs) })}</div>
    <button type="button" class="primario" data-az="invia">Invia a BankBet</button>
    <div class="riga"><button type="button" data-az="salva">Salva bolletta</button><button type="button" data-az="svuota">Svuota</button></div>
    <div class="si-ri" id="piani-multipla">${htmlPiani(legs)}</div>`;
}

function htmlSalvate() {
  if (!state.salvate.length) return '<div class="vuoto">Nessuna bolletta salvata.<br>Componi la multipla e premi «Salva bolletta».</div>';
  const tutte = conEsiti(state.salvate, state.indiceEsiti).reverse().map((b) => ({ ...b, stato: statoBolletta(b) }));
  const cerco = !state.storico && !state.storicoErrore && serveCompleto(state.salvate, state.indiceEsiti);
  return STATI_SALVATE.map(([stato, titolo]) => {
    const l = tutte.filter((b) => b.stato === stato);
    return l.length ? `<h3 class="salv-gr">${titolo} (${l.length})</h3>${stato === "daSegnare" && cerco ? '<p class="aiuto">Cerco gli esiti nello storico…</p>' : ""}${l.map(htmlSalvata).join("")}` : "";
  }).join("");
}
const STATI_SALVATE = [["aperta", "Da giocare o in corso"], ["daSegnare", "Esito da segnare"], ["chiusa", "Chiuse"]];
// Il pulsante principale segue lo stato: inviare finche' non e' iniziata, segnare l'esito quando e' finita, niente se e' chiusa.
function htmlSalvata(b) {
  const partite = b.gambe.filter((g, i) => !b.esiti[i] && iniziata(g.q)).length;
  return `<div class="salvata"><div class="riga"><b>${esc(nomeBolletta(b))}</b>${b.esito || (b.stato === "aperta" && partite) ? badgeBolletta(b.esito) : ""}</div>
    <div class="s">${plur(b.gambe.length, "evento", "eventi")} · quota ${b.quota ? fmtQuota(b.quota) : "da inserire"}${b.puntata ? ` · ${fmtEuro(b.puntata)}` : ""} · salvata ${esc(fmtQuando(b.creata))}</div>
    ${b.inviata ? `<div class="s pos">Inviata ${esc(fmtQuando(b.inviata))}</div>` : ""}${b.stato === "aperta" && !b.inviata && partite ? `<div class="giallo">${plur(partite, "evento già iniziato", "eventi già iniziati")}</div>` : ""}
    <details data-g="salv-${esc(b.id)}"><summary>Eventi ed esiti</summary>${b.gambe.map((g, i) => `<div class="gamba"><div class="t"><b>${esc(g.e)}</b><div class="s">${g.s ? `${esc(g.s)} · ` : ""}${esc(g.m)} · ${g.o > 1 ? fmtQuota(g.o) : "n.d."}${g.q ? ` · ${quandoGamba(g)}` : ""}</div>${b.esito || b.esiti[i] ? "" : vaHtml(comeScelta(g))}</div>
      <select data-cambia="esito" data-id="${esc(b.id)}" data-i="${i}" aria-label="Esito di ${esc(g.e)}">${[["", `Automatico${!g.x && b.esiti[i] ? `: ${ESITI_M[b.esiti[i]]?.toLowerCase()}` : ""}`], ["won", "Vinto"], ["lost", "Perso"], ["void", "Rimborsato"]].map(([v, t]) => `<option value="${v}"${(g.x || "") === v ? " selected" : ""}>${t}</option>`).join("")}</select></div>`).join("")}</details>
    <div class="azioni">${b.stato === "aperta" ? `<button type="button" class="piccolo ${b.inviata || partite ? "" : "primario"}" data-az="salvata-invia" data-id="${esc(b.id)}">${b.inviata ? "Rinvia" : "Invia a BankBet"}</button>` : b.stato === "daSegnare" ? `<button type="button" class="piccolo primario" data-az="salvata-esito" data-id="${esc(b.id)}">Segna l'esito</button>` : ""}
    <button type="button" class="piccolo" data-az="salvata-apri" data-id="${esc(b.id)}">Riapri</button>
    <button type="button" class="piccolo" data-az="salvata-elimina" data-id="${esc(b.id)}">Elimina</button></div></div>`;
}

const statoRich = (r) => (r.stato && r.stato !== "in_attesa" ? r.stato : etaRichiesta(r.id) > SCADENZA ? "scaduta" : "in_attesa");
const NOMI_STATO = { pronta: "pronta", errore: "errore", scaduta: "senza risposta", in_attesa: "in attesa" };
export const richiesteAperte = () => state.requests.filter((r) => statoRich(r) === "in_attesa");
export const richiesteNuove = () => state.requests.filter((r) => r.nuova).length;

function htmlRichieste() {
  const sport = [["calcio", "Calcio"], ["basket", "Basket"], ["volley", "Pallavolo"]];
  return `<form class="rich-form" id="rich-form"><input id="r-testo" placeholder="Squadra, per esempio Real Madrid" aria-label="Squadra o partita" maxlength="80">
    <div class="riga"><select id="r-sport" aria-label="Sport">${sport.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select><button class="primario">Richiedi analisi</button></div>
    <div class="aiuto">La VM controlla le richieste ogni due minuti. Ti avviso quando la risposta è pronta.</div></form>
    ${state.requests.slice(0, 12).map((r) => { const st = statoRich(r); return `<div class="rich"><div class="riga"><span><i class="punto ${st}"></i>${esc(r.testo)} <small>${esc(r.sport)}</small></span><small>${NOMI_STATO[st] || esc(st)}</small></div>
      ${r.risposta ? `<details data-g="rich-${esc(r.id)}"${r.nuova ? " open" : ""}><summary>${st === "pronta" ? "Vedi pronostico" : "Dettaglio"}</summary><pre class="risposta">${safeHtml(r.risposta)}</pre></details>` : ""}</div>`; }).join("")}`;
}

// Su schermo largo la colonna si apre da sola quando ha qualcosa da mostrare (un evento nella multipla, il riepilogo di
// Sistema, Girevole o Multi esiti) e resta chiusa se e' vuota. "voluto": aperta con un clic anche se vuota. "chiuso": chiusa con un clic
// mentre era piena; vale finche' non si comincia una multipla nuova.
let voluto = false, chiuso = load("pronos.pannelloChiuso", false), nPrima = state.legs.length;
const pieno = () => state.legs.length > 0 || sistemaAttivo() || girevoleAttivo() || multiAttivo() || pareggiAttivo() || setAttivo() || combinateAttivo();
const segnaChiuso = (v) => { if (chiuso !== v) { chiuso = v; save("pronos.pannelloChiuso", v); } };
function colonna() {
  if (!nPrima && state.legs.length) segnaChiuso(false);
  nPrima = state.legs.length;
  document.body.classList.toggle("senza-pannello", !(voluto || (pieno() && !chiuso)));
}

// Finestra ridotta: il pannello non ha una colonna sua e resta chiuso, quindi una barra in basso dice cosa c'e' nella
// multipla e la apre. Sul telefono c'e' gia' la voce Multipla nella barra di navigazione (css).
function barraMultipla() {
  const { legs } = state, b = $("barra-multipla");
  b.hidden = !legs.length;
  document.body.classList.toggle("con-barra", legs.length > 0);
  b.innerHTML = legs.length ? `<div class="bm-t"><b>Multipla: ${plur(legs.length, "evento", "eventi")} · quota ${totaleTesto()}</b><span class="tronca">${esc(legs.map((l) => (l.s ? `${l.e} (${l.s})` : l.e)).reverse().join(", "))}</span></div>
    <button type="button" class="primario" data-az="apri-pannello" data-v="multipla">Apri multipla</button>` : "";
}

export function renderPannello() {
  sistemaPannello();
  colonna();
  barraMultipla();
  save("pronos.multipla", state.legs);
  const n = state.legs.length, nuove = richiesteNuove();
  $("n-top").textContent = n;
  $("q-top").textContent = n ? totaleTesto() : "";
  $("pan-tabs").innerHTML = [["multipla", "Multipla", n], ...(sistemaAttivo() ? [["sistema", "Sistema", 0]] : girevoleAttivo() ? [["sistema", "Girevole", 0]] : multiAttivo() ? [["sistema", "Multi esiti", 0]] : pareggiAttivo() ? [["sistema", "Pareggi", 0]] : setAttivo() ? [["sistema", "Set", 0]] : combinateAttivo() ? [["sistema", "Favorite", 0]] : []), ["salvate", "Salvate", state.salvate.length], ["richieste", "Analisi", nuove]]
    .map(([k, t, c]) => `<button type="button" role="tab" aria-selected="${state.scheda === k}" class="${state.scheda === k ? "on" : ""}" data-az="scheda" data-v="${k}">${t}${c ? ` <span class="pill">${c}</span>` : ""}</button>`).join("");
  const box = $("pan-corpo");
  // non si tocca quello che l'utente sta scrivendo
  if (box.dataset.scheda === state.scheda && box.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox" && !box.dataset.forza) return;
  box.dataset.scheda = state.scheda;
  delete box.dataset.forza;
  const testo = $("r-testo")?.value || "", sport = $("r-sport")?.value;
  const aperti = new Map([...box.querySelectorAll("details[data-g]")].map((d) => [d.dataset.g, d.open]));
  box.innerHTML = { multipla: htmlMultipla, sistema: girevoleAttivo() ? htmlRiepilogoGirevole : multiAttivo() ? htmlRiepilogoMulti : pareggiAttivo() ? htmlRiepilogoPareggi : setAttivo() ? htmlRiepilogoSet : combinateAttivo() ? htmlRiepilogoCombinate : htmlRiepilogo, salvate: htmlSalvate, richieste: htmlRichieste }[state.scheda]();
  box.querySelectorAll("details[data-g]").forEach((d) => { if (aperti.has(d.dataset.g)) d.open = aperti.get(d.dataset.g); });
  if ($("r-testo")) { $("r-testo").value = testo; if (sport) $("r-sport").value = sport; }
}

const largo = () => matchMedia("(min-width:1200px)").matches;
// Su schermo largo il pannello e' una colonna fissa (si puo' chiudere), altrimenti scorre sopra la pagina.
export function pannello(apri, scheda = null) {
  if (scheda) state.scheda = scheda;
  document.body.classList.remove("lato-aperto");
  if (largo()) { voluto = apri; segnaChiuso(!apri && pieno()); } else document.body.classList.toggle("pannello-aperto", apri);
  if (apri && state.scheda === "richieste") { state.requests.forEach((r) => { delete r.nuova; }); save("pronos.richieste", state.requests); }
  disegna.multipla();
  disegna.nav?.();
}
export const pannelloAperto = () => (largo() ? !document.body.classList.contains("senza-pannello") : document.body.classList.contains("pannello-aperto"));

azioni.pannello = () => pannello(!pannelloAperto());
azioni["apri-pannello"] = (d) => pannello(true, d.v);
azioni["chiudi-pannello"] = () => pannello(false);
azioni.scheda = (d) => pannello(true, d.v);
azioni["togli-gamba"] = (d) => {
  const prima = state.legs, i = Number(d.i);
  state.legs = state.legs.filter((_, k) => k !== i);
  disegna.tutto();
  toast("Evento tolto", "Annulla", () => { state.legs = prima; disegna.tutto(); });
};
azioni.svuota = () => {
  const prima = state.legs;
  state.legs = [];
  disegna.tutto();
  toast("Multipla svuotata", "Annulla", () => { state.legs = prima; disegna.tutto(); });
};
azioni.invia = async () => {
  const { legs } = state;
  if (!legs.length) return;
  const passate = legs.filter((l) => iniziata(l.q)).length;
  if (passate && !(await chiedi({ titolo: "Ci sono eventi già iniziati", testo: `${plur(passate, "evento è già iniziato", "eventi sono già iniziati")}. Inviare lo stesso?`, ok: "Invia lo stesso" }))) return;
  if (legs.length > MAX_GAMBE && !(await chiedi({ titolo: "Troppi eventi", testo: `BankBet terrà solo i primi ${MAX_GAMBE} eventi su ${legs.length}.`, ok: "Invia lo stesso" }))) return;
  apriBankbet(buildUrl(conConto("multipla", slipParams(legs, new Date(), state.puntata))), toast);
  // se la multipla e' gia' salvata, la si segna come inviata
  const b = stessaBolletta(state.salvate, legs);
  if (b && !b.inviata) await scrivi(() => segnaInviata(repo(), b.id), `«${nomeBolletta(b)}» segnata come inviata`, "Aperta in BankBet, ma non segnata come inviata");
};

// Esegue una scrittura su GitHub mostrando l'esito; torna false se non riesce.
async function scrivi(fn, fatto, errore) {
  try { state.salvate = await fn(); warn(""); if (fatto) toast(fatto); $("pan-corpo").dataset.forza = "1"; disegna.multipla(); if (state.vista === "storico") disegna.vista(); return true; }
  catch (e) { warn(`${errore}: ${messaggioErrore(e)}`); return false; }
}
azioni.salva = async () => {
  const gambe = state.legs;
  if (!gambe.length) return;
  const nome = await chiedi({ titolo: "Salva bolletta", campo: nomeDefault(gambe), ok: "Salva" });
  if (nome === null) return;
  const b = nuovaBolletta(gambe, nome, new Date(), undefined, state.puntata);
  await scrivi(() => salvaBolletta(repo(), b), "Bolletta salvata", "Bolletta non salvata");
};
const trova = (id) => state.salvate.find((x) => x.id === id);
azioni["salvata-invia"] = async (d) => {
  const b = trova(d.id);
  if (!b) return;
  apriBankbet(buildUrl({ ...slipParams(b.gambe, new Date(), b.puntata), ...(b.gambe.length > 1 ? { ev: nomeBolletta(b) } : {}) }), toast);
  await scrivi(() => segnaInviata(repo(), d.id), "", "Aperta in BankBet, ma non segnata come inviata");
};
// Apre gli eventi e mette il fuoco sul primo senza esito.
azioni["salvata-esito"] = (d) => {
  const det = $("pan-corpo").querySelector(`details[data-g="${CSS.escape(`salv-${d.id}`)}"]`);
  if (!det) return;
  det.open = true;
  const b = conEsiti(state.salvate, state.indiceEsiti).find((x) => x.id === d.id), i = b ? b.esiti.findIndex((e) => !e) : 0;
  (det.querySelectorAll("select")[Math.max(i, 0)])?.focus();
};
azioni["salvata-apri"] = (d) => {
  const b = trova(d.id), prima = state.legs;
  if (!b) return;
  state.legs = b.gambe.map(({ x, ...g }) => g);
  if (b.puntata) { state.puntata = fmtN(b.puntata); save("pronos.puntata", state.puntata); }
  state.scheda = "multipla";
  disegna.tutto();
  if (prima.length) toast("Multipla sostituita", "Annulla", () => { state.legs = prima; disegna.tutto(); });
};
azioni["salvata-elimina"] = async (d) => {
  const b = trova(d.id);
  if (b && await chiedi({ titolo: "Elimina bolletta", testo: `Eliminare «${nomeBolletta(b)}»? Non si può annullare.`, ok: "Elimina", pericolo: true })) await scrivi(() => eliminaBolletta(repo(), d.id), "Bolletta eliminata", "Bolletta non eliminata");
};
cambi.esito = (d, el) => scrivi(() => segnaEsito(repo(), d.id, Number(d.i), el.value), "Esito aggiornato", "Esito non salvato");
cambi.gamba = (d) => {
  const r = state.reg.get(d.k) || state.indice.get(d.k); // dopo un ricalcolo senza ridisegno reg e' vuoto
  if (!r) return;
  const prima = state.legs.length;
  state.legs = toggleLeg(state.legs, gambaDa(r));
  // aggiunta con il pannello su Salvate o Analisi: si torna alla multipla, cosi' la scelta si vede subito
  const aggiunta = state.legs.length > prima;
  if (aggiunta) state.scheda = "multipla";
  disegna.tutto();
  if (aggiunta && telefono()) toast(`Aggiunta alla multipla: ${r.partita}`, "Apri", () => pannello(true, "multipla"));
};
cambi.quota = (d, el) => {
  const o = num(el.value);
  state.legs = state.legs.map((l, i) => (i === Number(d.i) ? { ...l, o: o > 1 ? arrotondaQuota(o) : 0 } : l));
  if (el.value.trim() && !(o > 1)) toast("La quota deve essere un numero maggiore di 1");
  save("pronos.multipla", state.legs);
  el.value = o > 1 ? fmtQuota(o) : "";
  $("numeri").innerHTML = numeri(state.legs);
  $("q-top").textContent = totaleTesto();
  disegna.nav(); // sul telefono la quota totale e' anche nella barra in basso
  barraMultipla();
  $("piani-multipla").innerHTML = htmlPiani(state.legs);
};
// Le partite di un'altra scheda (Favorite, Set) nella multipla, per metterle in un Masaniello o in un ciclo.
disegna.versoMultipla = (legs) => {
  const prima = state.legs;
  state.legs = legs;
  pannello(true, "multipla");
  disegna.tutto();
  $("piani-multipla")?.scrollIntoView({ block: "nearest" });
  if (prima.length) toast("Multipla sostituita", "Annulla", () => { state.legs = prima; disegna.tutto(); });
};
scritture.puntata = (d, el) => { state.puntata = el.value; save("pronos.puntata", el.value); $("numeri").innerHTML = numeri(state.legs); };

// --- richieste ---------------------------------------------------------------------------------
export async function inviaRichiesta(sport, testo) {
  if (!testo.trim()) return;
  try {
    const req = await repo().newRequest(sport, testo);
    state.requests = [req, ...state.requests].slice(0, 30);
    save("pronos.richieste", state.requests);
    toast(`Analisi richiesta: ${req.testo}`);
    disegna.multipla();
  } catch (e) { warn(`Richiesta non inviata: ${messaggioErrore(e)}`); }
}
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "rich-form") return;
  e.preventDefault();
  const t = $("r-testo").value, s = $("r-sport").value;
  $("r-testo").value = "";
  $("pan-corpo").dataset.forza = "1";
  await inviaRichiesta(s, t);
});

export async function controllaRichieste() {
  if (!repo().ready) return;
  let cambiata = false;
  for (const q of richiesteAperte()) {
    try {
      const a = await repo().getRequest(q.id);
      if (!a || a.stato === "in_attesa") continue;
      Object.assign(q, { stato: a.stato, risposta: a.risposta, nuova: true });
      cambiata = true;
      toast(`Analisi ${a.stato === "pronta" ? "pronta" : "non riuscita"}: ${q.testo}`, "Apri", () => pannello(true, "richieste"));
      if (document.hidden && globalThis.Notification?.permission === "granted") new Notification("Pronostici", { body: `Analisi pronta: ${q.testo}`, icon: "icons/icon-192.png" });
    } catch { /* si riprova al giro dopo */ }
  }
  if (cambiata) { save("pronos.richieste", state.requests); disegna.multipla(); disegna.nav?.(); }
}
