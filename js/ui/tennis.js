// Il tennis: partite con le scelte per la multipla, set e game, pagina del match, classifiche e scheda del tennista. Il rendimento sta in
// Archivio e Storico. Sono voci del menu che non vengono da sezioni.json ma dai file della cartella tennis/, scritti dalla VM del tennis.
import { $, esc, ico, repo, state, save, load, azioni, scritture, spunta, inMultipla, reg, fmtN, fmtQuota, fmtPct, quotaOEqua, vuoto, scheletro, plur, toast } from "./base.js";
import * as C from "../tennis/calc.js";
import { scelteDi, lineeDi, daGiocare } from "../tennis.js";
import { riempi, usaIndice } from "../tennis/foto.js";
import { partita, scheda, bandiera, immagine, ritratto, punti, targa, corte, corto, adesso } from "../tennis/pagine.js";
import { torneoDi } from "../tennis/tornei.js";
import { messaggioErrore } from "../repo.js";
import { scriviCache, leggiCache } from "../cache.js";

// pila: le pagine aperte sopra la sezione, l'ultima e' quella che si vede: {t: "partita", id} o {t: "tennista", tour, nome}
const t = { elenco: null, schede: {}, errori: {}, pila: [], cerca: "", colonna: null, scheda: "confronto", periodo: null, conta: null, sup: "T", ...load("pronos.tennis", { tour: "", circuito: "ATP", classifica: "uff", ordine: "ora" }) };
const RICORDA = ["tour", "circuito", "classifica", "ordine"];
const PARTITE = "tennis_partite", TENNISTI = "tennis_tennisti", TOTALI = { tennis_set: "set", tennis_game: "game" };
export const eTennis = (id) => String(id).startsWith("tennis_");
export const partiteTennis = () => daGiocare(state.tennis);
export const scelteTennis = () => partiteTennis().flatMap(scelteDi);
export const lineeTennis = () => partiteTennis().flatMap((p) => ["set", "game"].flatMap((che) => ["o", "u"].flatMap((l) => lineeDi(p, che, l))));
// Le voci del menu, solo se la VM pubblica il tennis. conta = il numero accanto al nome.
export function sezioniTennis() {
  if (!state.tennis) return [];
  const righe = partiteTennis(), voce = (id, titolo, r, conta) => ({ id, sport: "tennis", titolo, colonne: [], righe: r, conta });
  const con = (che) => righe.filter((p) => p.tot?.[che]?.length);
  return [voce(PARTITE, "Partite", righe, righe.length), ...Object.entries(TOTALI).map(([id, che]) => voce(id, `Over / under ${che}`, con(che), con(che).length)), voce(TENNISTI, "Tennisti e classifiche", [], "")];
}
export const chiudiPagine = () => { t.pila = []; };

const chip = (c, v, testo, on) => `<button type="button" class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-az="tn" data-c="${c}" data-v="${esc(v)}">${testo}</button>`;
const scelte = (nome, c, voci) => `<div class="chips giorni" role="group" aria-label="${nome}">${voci.map(([v, x]) => chip(c, v, x, t[c] === v)).join("")}</div>`;
const volto = (p, g) => ritratto(p.tour, g).replace('class="ritratto"', `class="volto ${esc(p.sup)}"`);
const volti = (p, grandi = "") => `<span class="volti ${grandi}">${volto(p, p.gioca)}${volto(p, p.contro)}</span>`;
const apri = (p, testo) => `<button type="button" class="lk" data-az="tn-partita" data-id="${esc(p.id)}">${testo}</button>`;
const ICO = { vince: "tennis", set: "set", game: "somma" }, NOME = { vince: "Chi vince", set: "Totale set", game: "Totale game" };
const testoScelta = (r) => (r.che === "vince" ? C.cognome(r.selezione) : r.selezione.replace(".", ","));
const ore = (ts) => new Date(ts * 1000).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

// ------------------------------------------------ partite

const sospesi = () => `<p class="avviso-t"><b>Pronostici sospesi.</b> Le ultime quote sono del ${ore(state.tennis.quote_ts)}. Tornano da soli quando la VM ricomincia a raccogliere.</p>`;
const vecchie = () => adesso() - state.tennis.quote_ts > C.VECCHIE;

function copertina(p) {
  const r = scelteDi(p)[0], dentro = inMultipla(r);
  return `<section class="copertina" aria-label="Il più probabile"><img src="img/scena-tennis.webp" alt=""><div>${volti(p, "gr")}<h3>${esc(p.gioca.nome)} <i>contro</i> ${esc(p.contro.nome)}</h3><p>${targa(p.torneo, p.tour, p.sup)} ${corto(p.inizio)}</p>
    <dl><div><dt>Vincente</dt><dd>${esc(C.cognome(p.gioca.nome))}</dd></div><div><dt>Probabilità</dt><dd>${fmtPct(r.prob)}</dd></div><div><dt>Quota</dt><dd>${fmtQuota(r.quota)}</dd></div></dl>
    <div class="azioni"><button type="button" class="primario" data-az="copertina" data-k="${reg(r)}" aria-pressed="${dentro}">${dentro ? "Togli dalla multipla" : "Aggiungi alla multipla"}</button><button type="button" data-az="tn-partita" data-id="${esc(p.id)}">Apri la partita</button></div></div></section>`;
}
function tornei(lista) {
  const per = new Map();
  for (const p of lista) { const x = torneoDi(p.torneo, p.tour), k = x.nome, y = per.get(k) ?? { ...x, sup: p.sup, tour: new Map(), n: 0 }; y.n++; y.tour.set(p.tour, x.cat); per.set(k, y); }
  return `<div class="tornei">${[...per.values()].map((x) => `<div class="torneo"><span class="campo-t ${esc(x.sup)}">${corte()}${x.logo ? immagine(x.logo) : ""}<b>${x.cat || [...x.tour.keys()][0]}</b></span><span><strong>${esc(x.nome)}</strong><small>${[...x.tour].map(([c, cat]) => (/^\d+$/.test(cat) ? `${c} ${cat}` : c)).join(" e ")}, ${{ Hard: "cemento", Clay: "terra", Grass: "erba" }[x.sup] ?? ""}</small><small>${bandiera(x.paese)}${plur(x.n, "pronostico", "pronostici")}</small></span></div>`).join("")}</div>`;
}
function renderPartite() {
  const doc = state.tennis, q = state.q.trim().toLowerCase(), tutte = daGiocare(doc, new Date(), t.tour), lista = C.ordina(tutte, t.ordine).filter((p) => q.length < 2 || `${p.gioca.nome} ${p.contro.nome} ${p.torneo}`.toLowerCase().includes(q));
  const testa = `<div class="intestazione"><h2>Tennis</h2><span class="conteggio">quote del ${ore(doc.quote_ts)}</span><span class="grow"></span>${scelte("Circuito", "tour", [["", "Tutti"], ["ATP", "ATP"], ["WTA", "WTA"]])}${scelte("Ordine", "ordine", [["ora", "Per orario"], ["prob", "Più probabili"]])}</div>`;
  if (!tutte.length) return `${testa}${vecchie() ? sospesi() : vuoto(`Nessun favorito${t.tour ? ` ${t.tour}` : ""} in programma. Un pronostico esce nelle ${doc.ore} ore prima della partita, se il modello dà al favorito almeno il ${C.perc(doc.soglia)}.`)}`;
  const cella = (r) => (r ? `<label>${spunta(r)}<span><b>${esc(testoScelta(r))}</b><small>${fmtPct(r.prob)}, ${quotaOEqua(r)}</small></span></label>` : "–");
  const conScelte = lista.map((p) => { const s = scelteDi(p); return [p, ["vince", "set", "game"].map((k) => s.find((r) => r.che === k))]; });
  return `${testa}${copertina(C.ordina(tutte, "prob")[0])}${tornei(tutte)}
    <section class="blocco"><div class="blocco-testa"><h3>Le partite</h3><span class="conteggio">${lista.length}</span></div><p class="aiuto">Spunta quello che vuoi mettere nella multipla. Per set e game la quota del bookmaker non arriva: con ≈ c'è la quota giusta calcolata, quella vera la scrivi nella multipla. Canale in prova: sono favoriti, non giocate di valore.</p>
    ${lista.length ? `<div class="tabella-box auto t-largo-tab"><table class="griglia"><thead><tr><th>Ora</th><th>Partita</th><th>Ultime 5</th><th>Chi vince</th><th>Set</th><th>Game</th></tr></thead><tbody>${conScelte.map(([p, s]) => `<tr><td class="date">${corto(p.inizio)}</td><td class="due"><div class="pt">${volti(p)}<div class="pt-t">${apri(p, `${esc(p.gioca.nome)} - ${esc(p.contro.nome)}`)}<small>${targa(p.torneo, p.tour, p.sup)}</small></div></div></td><td class="t-u5">${punti(p.gioca.ultime.slice(0, 5))}${punti(p.contro.ultime.slice(0, 5))}</td>${s.map((r) => `<td class="ou">${cella(r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="t-tel">${conScelte.map(([p, s]) => `<article class="pc-t"><div class="t-capo">${volti(p)}<div>${apri(p, `${esc(C.cognome(p.gioca.nome))} - ${esc(C.cognome(p.contro.nome))}`)}<small>${targa(p.torneo, p.tour, p.sup)} ${corto(p.inizio)}</small></div><b>${C.perc(p.p)}</b></div><div class="tre">${s.map((r, i) => (r ? `<label>${spunta(r)}<small>${["Vincente", "Set", "Game"][i]}</small><b>${esc(testoScelta(r).replace(/ (set|game)$/, ""))}</b><small>${fmtPct(r.prob)}, ${quotaOEqua(r)}</small></label>` : "<span></span>")).join("")}</div></article>`).join("")}</div>` : vuoto("Nessuna partita trovata.")}</section>`;
}

// Over e under su set o game: il consiglio del modello e tutte le linee vicine, ognuna con la sua spunta.
function renderTotali(che) {
  const doc = state.tennis, q = state.q.trim().toLowerCase(), scelta = (p) => scelteDi(p).find((r) => r.che === che);
  const tutte = daGiocare(doc, new Date(), t.tour).filter((p) => p.tot?.[che]?.length), lista = C.ordina(tutte, "ora").filter((p) => q.length < 2 || `${p.gioca.nome} ${p.contro.nome} ${p.torneo}`.toLowerCase().includes(q));
  if (t.ordine === "prob") lista.sort((a, b) => (scelta(b)?.prob ?? 0) - (scelta(a)?.prob ?? 0));
  const testa = `<div class="intestazione"><h2>Over / under ${che}</h2><span class="conteggio">quote del ${ore(doc.quote_ts)}</span><span class="grow"></span>${scelte("Circuito", "tour", [["", "Tutti"], ["ATP", "ATP"], ["WTA", "WTA"]])}${scelte("Ordine", "ordine", [["ora", "Per orario"], ["prob", "Più probabili"]])}</div>`;
  if (!tutte.length) return testa + (vecchie() ? sospesi() : vuoto("Nessuna partita in programma con queste linee."));
  // una colonna per linea, over sopra e under sotto; nei set una riga sola. Sul telefono una riga per linea
  const casella = (r, c) => { const su = c?.selezione === r.selezione; return `<label class="linea ${C.tinta(r.prob / 100)}${su ? " scelta" : ""}" style="--h:${Math.round(r.prob)}%">${che === "set" ? `<small>${esc(testoScelta(r))}</small>` : ""}<span>${spunta(r)}<b>${fmtPct(r.prob)}</b></span><small>≈${fmtQuota(100 / r.prob)}</small>${su ? '<em>consigliato</em>' : ""}</label>`; };
  const griglia = (p, c) => { const o = lineeDi(p, che, "o"), u = lineeDi(p, che, "u");
    return che === "set" ? `<div class="linee-t">${o.map((r, i) => casella(r, c) + casella(u[i], c)).join("")}</div>`
      : `<div class="matrice" style="--n:${o.length}"><i></i><i>Over</i><i>Under</i>${o.map((r, i) => `<strong>${C.decimale(r.linea)}</strong>${casella(r, c)}${casella(u[i], c)}`).join("")}</div>`; };
  const consiglio = (r) => `<p class="consiglio">${r ? `<small>Il modello consiglia</small><b>${esc(testoScelta(r))}</b><small>${fmtPct(r.prob)}</small>` : "<small>Il consiglio esce al prossimo giro della VM.</small>"}</p>`;
  return `${testa}<p class="aiuto">Spunta la linea che vuoi mettere nella multipla. La quota del bookmaker non arriva: con ≈ c'è la quota giusta calcolata, quella vera la scrivi nella multipla.</p>
    <div class="totali ${che}">${lista.map((p) => { const c = scelta(p); return `<article><div class="pt">${volti(p)}<div class="pt-t">${apri(p, `${esc(p.gioca.nome)} - ${esc(p.contro.nome)}`)}<small>${targa(p.torneo, p.tour, p.sup)} ${corto(p.inizio)}</small></div></div>${che === "game" ? consiglio(c) : ""}${griglia(p, c)}</article>`; }).join("") || vuoto("Nessuna partita trovata.")}</div>`;
}

const dietro = () => { const u = t.pila.at(-2); return u ? (u.t === "partita" ? "Partita" : u.nome) : { [TENNISTI]: "Tennisti", tennis_set: "Over / under set", tennis_game: "Over / under game" }[state.sec] ?? "Partite"; };
function paginaPartita(id) {
  const lista = C.ordina(daGiocare(state.tennis), t.ordine), i = lista.findIndex((p) => p.id === id), p = lista[i];
  const passo = (x, s, nome) => `<button type="button" class="icona" ${x ? `data-az="tn-partita" data-accanto="1" data-id="${esc(x.id)}"` : "disabled"} aria-label="${nome}">${s}</button>`;
  const schede = p ? `<div class="scelte3">${scelteDi(p).map((r) => `<label class="sc3"><span class="ic">${ico(ICO[r.che])}</span><span><small>${NOME[r.che]}</small><b>${esc(testoScelta(r))}</b><small>${fmtPct(r.prob)}, quota ${quotaOEqua(r)}</small></span>${spunta(r)}</label>`).join("")}</div>` : "";
  return `<div class="t-barra"><button type="button" data-az="tn-indietro">‹ ${esc(dietro())}</button>${p ? `<span class="grow"></span>${passo(lista[i - 1], "‹", "Partita precedente")}<span>${i + 1} di ${lista.length}</span>${passo(lista[i + 1], "›", "Partita successiva")}` : ""}</div>${p ? partita(p, t.scheda, state.tennis.anno, schede) : vecchie() ? sospesi() : vuoto("Questo pronostico non è più valido: la partita è iniziata o è stata spostata.")}`;
}

// ------------------------------------------------ tennisti

const manca = (k) => (t.errori[k] ? vuoto(esc(t.errori[k])) : scheletro(8));
const ufficiale = () => t.classifica === "uff" && Boolean(t.elenco.ufficiale?.[t.circuito]);
function righeTennisti() {
  const uff = ufficiale(), num = (x) => x ?? "–";
  const cella = (g, k) => { const [v, p] = g.vp?.[k] ?? g.anno?.[k] ?? [0, 0]; return `<td><span class="cella ${v + p ? k : "zero"}" title="${v}-${p}">${v + p ? C.perc(v / (v + p)) : "–"}</span></td>`; };
  return C.graduatoria(t.elenco[t.circuito], t.classifica, t.colonna).filter((g) => C.corrisponde(g.nome, t.cerca)).map((g) => { const r = g.vp?.T;
    return `<tr><td class="t-pos${uff ? "" : " altra"}">${num(g.uff ?? g.pos)}</td><td class="t-pos${uff ? " altra" : ""}">${num(g.mod)}</td><th scope="row">${g.id || g.forza ? `<button type="button" class="lk" data-az="tn-tennista" data-t="${t.circuito}" data-n="${esc(g.nome)}">${esc(g.nome)}</button>` : esc(g.nome)}<small>${bandiera(g.naz)}${uff ? (g.punti ? `${C.migliaia(g.punti)} punti` : "") : `forza ${C.migliaia(g.forza)}`}</small></th><td class="pc">${num(g.eta)}</td><td class="pc">${r ? `${r[0]}-${r[1]}` : "–"}</td>${["Hard", "Clay", "Grass"].map((k) => cella(g, k)).join("")}<td class="pc">${g.tit ?? "–"}</td><td class="pc">${punti(g.ultime.slice(0, 5))}</td></tr>`; }).join("") || '<tr><td colspan="10">Nessun tennista con questo nome.</td></tr>';
}
const TRIO = { ATP: ["A0E2", "S0AG", "D643"], WTA: ["216347", "214544", "221103"] };       // Alcaraz, Sinner, Djokovic; Swiatek, Sabalenka, Gauff
function renderTennisti() {
  const logo = (x) => `<button type="button" data-az="tn" data-c="circuito" data-v="${x}" aria-pressed="${x === t.circuito}" aria-label="${x}"><span class="logo-t">${immagine(`loghi/${x.toLowerCase()}.svg`)}<b>${x}</b></span></button>`;
  const banda = `<header class="banda"><div class="trio" aria-hidden="true">${TRIO[t.circuito].map((id) => `<span>${immagine(`foto/${t.circuito}-${id}.webp`)}</span>`).join("")}</div><h2>Tennisti</h2><div class="tour" role="group" aria-label="Circuito">${logo("ATP")}${logo("WTA")}</div></header>`;
  if (!t.elenco) return banda + manca("elenco");
  const e = t.elenco, data = e.ufficiale?.[t.circuito], anno = e.anno;
  const quale = ufficiale() ? `Classifica ufficiale ${t.circuito} del ${data.split("-").reverse().join("/")}.` : "La forza sale battendo avversari forti e scende perdendo con i deboli.";
  const oltre = ufficiale() && e[t.circuito].some((g) => g.f) ? (t.circuito === "ATP" ? " Dal 151° posto i numeri contano anche i Challenger e l'ordine è stimato dall'ultima posizione nota di ognuno." : " Dal 151° posto i numeri contano anche i tornei WTA 125 e ITF.") : "";
  const testa = (k, x, lungo) => `<th scope="col"${t.colonna === k ? ' aria-sort="descending"' : ""}><button type="button" class="th" data-az="tn" data-c="colonna" data-v="${k}" aria-label="Ordina per vittorie su ${lungo}">${x}</button></th>`;
  return `${banda}<div class="t-filtri">${data ? scelte("Classifica", "classifica", [["uff", "Ufficiale"], ["mod", "Modello"]]) : ""}<input id="tn-cerca" type="search" autocomplete="off" data-scrivi="tn-cerca" value="${esc(t.cerca)}" placeholder="Cerca un tennista" aria-label="Cerca un tennista"></div>
    <p class="aiuto">${quale} In percentuale le vittorie ${anno ? `del ${anno}` : "dell'ultimo anno"}; un tocco su una superficie ordina per quella.${oltre}</p>
    <table class="graduatoria"><thead><tr><th scope="col">Uff.</th><th scope="col">Mod.</th><th scope="col">Tennista</th><th scope="col" class="pc">Età</th><th scope="col" class="pc">${anno ?? "Anno"}</th>${testa("Hard", "Cem.", "cemento")}${testa("Clay", "Terra", "terra")}${testa("Grass", "Erba", "erba")}<th scope="col" class="pc">Titoli</th><th scope="col" class="pc">Ultime 5</th></tr></thead><tbody id="tn-righe">${righeTennisti()}</tbody></table>`;
}
const trova = (tour, nome) => t.elenco?.[tour] && C.graduatoria(t.elenco[tour], "uff").concat(C.graduatoria(t.elenco[tour], "mod"), t.elenco[tour]).find((x) => x.nome === nome);
function paginaTennista({ tour, nome }) {
  const torna = `<div class="t-barra"><button type="button" data-az="tn-indietro">‹ ${esc(dietro())}</button></div>`, g = trova(tour, nome);
  if (!g) return torna + (t.elenco ? vuoto(`${esc(nome)} non è tra i tennisti seguiti.`) : manca("elenco"));
  const f = t.schede[tour], mio = g.f ? t.schede[`${tour}_${g.f}`] : f, d = mio?.g[g.id] ?? null;
  return torna + scheda(g, tour, { d, conta: C.conta(d, t.conta), tutti: f?.g, anni: mio?.anni ?? [], anno: t.elenco.anno, periodo: t.periodo ?? "12", sup: t.sup, errore: mio ? null : t.errori.schede,
    prossima: daGiocare(state.tennis).find((p) => p.tour === tour && [p.gioca.scheda, p.contro.scheda].includes(nome)) });
}

// ------------------------------------------------ rendimento (in Archivio e in Storico)

const euro = (x) => `${x < 0 ? "−" : x > 0 ? "+" : ""}${fmtN(Math.abs(x))} €`, resa = (x) => `${x < 0 ? "−" : "+"}${fmtN(Math.abs(x) * 100, 1)}%`;
export function bloccoRendimento() {
  const a = state.tennis?.archivio?.tutto;
  if (!a) return "";
  const { vince: v } = a, dal = new Date(state.tennis.archivio.dal * 1000).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
  const riquadro = (k) => { const r = a[k]; return `<div><h4>${ico(ICO[k])}${NOME[k]}</h4><b>${r.n ? C.perc(r.vinti / r.n) : "–"}</b><small>${r.n ? `${r.vinti} su ${r.n}, previsti ${C.perc(r.attesi)}` : "nessuno concluso, per ora"}</small>${r.n ? `<div class="barra-r"><i style="width:${(100 * r.vinti) / r.n}%"></i><u style="left:${r.attesi * 100}%"></u></div>` : ""}</div>`; };
  const x = state.tennis.totali_passato, pa = state.tennis.rendimento?.passato;
  const prova = ["ATP", "WTA"].map((c) => `<tr><th scope="row">${c}</th><td>${pa?.[c]?.n ? `${C.perc(pa[c].vinti / pa[c].n)}, previsti ${C.perc(pa[c].attesi)}, resa ${resa(pa[c].resa)}` : "–"}</td>${["set", "game"].map((k) => { const r = x?.[c]?.[k]; return `<td>${r ? `${C.perc(r.vinti / r.n)}, previsti ${C.perc(r.attesi)}` : "–"}</td>`; }).join("")}</tr>`).join("");
  return `<section class="blocco tn"><div class="blocco-testa"><h3>Rendimento del tennis</h3>${v.n ? `<span class="conteggio">dal ${dal}</span>` : ""}</div>
    <div class="rend"><div class="tot"><h4>In tutto</h4><b>${v.n ? euro(v.utile) : "–"}</b><small>${v.n ? `1 € su ogni vincente alla quota vista: ${plur(v.n, "pronostico", "pronostici")}, resa ${resa(v.utile / v.n)}` : "il conto parte con il primo pronostico concluso"}</small></div>${["vince", "set", "game"].map(riquadro).join("")}</div>
    <p class="aiuto">La barra è quanti ne sono usciti, il segno rosso quanti ne prevedeva il modello. Su set e game non c'è un conto in euro, perché la quota del bookmaker non arriva.${v.n && v.n < 300 ? " Sono ancora pochi: il risultato dipende molto dalla fortuna." : ""}</p>
    ${pa || x ? `<details class="prova"><summary>La prova sul passato</summary><div class="tabella-box auto"><table class="griglia t-prova"><thead><tr><th></th><th>Chi vince</th><th>Set</th><th>Game</th></tr></thead><tbody>${prova}</tbody></table></div><p class="aiuto">Le stesse regole sulle partite già giocate. Chi vince: 2023-2026 con le quote bet365, e in quegli anni si perdeva. Set e game: 2018-2026, senza quote da confrontare.</p></details>` : ""}</section>`;
}
// ------------------------------------------------ pagina e dati

export function renderTennis() {
  const box = $("v-sezione"), su = t.pila.at(-1), cerca = document.activeElement?.id === "tn-cerca" ? document.activeElement.selectionStart : null;
  box.innerHTML = `<div class="tn">${su ? (su.t === "partita" ? paginaPartita(su.id) : paginaTennista(su)) : state.sec === TENNISTI ? renderTennisti() : TOTALI[state.sec] ? renderTotali(TOTALI[state.sec]) : renderPartite()}</div>`;
  riempi(box, repo());
  if (cerca !== null) { const i = $("tn-cerca"); i?.focus({ preventScroll: true }); i?.setSelectionRange(cerca, cerca); }
  caricaIndice();
  if (su?.t === "tennista" || (!su && state.sec === TENNISTI)) caricaTennisti(su);
}
const ridisegna = () => { if (state.vista === "sezione" && eTennis(state.sec)) renderTennis(); };

// Chi ha una foto: si legge una volta a ogni apertura.
let indiceDi = null;
async function caricaIndice() {
  const r = repo();
  if (indiceDi === r || !r.ready) return;
  indiceDi = r;
  const usa = (d) => { usaIndice(d); ridisegna(); }, nota = await leggiCache("tennis-foto");
  if (nota && r === repo()) usa(nota);
  const d = await r.getJson("tennis/foto/indice.json").catch(() => { indiceDi = null; return null; });
  if (!d || r !== repo() || JSON.stringify(d.data) === JSON.stringify(nota)) return;
  scriviCache("tennis-foto", d.data);
  usa(d.data);
}
// L'elenco e le schede pesano: si leggono solo quando servono; se non sono cambiati GitHub non li rimanda.
const letti = new Map();
async function leggi(file, chiave, metti, ogni = 120000) {
  const r = repo();
  if (!r.ready || Date.now() - (letti.get(file) ?? 0) < ogni) return;
  letti.set(file, Date.now());
  try {
    const f = await r.getJson(`tennis/${file}`);
    if (r !== repo()) return;
    if (!f) throw new Error("La VM del tennis non ha ancora pubblicato questi dati.");
    const errore = t.errori[chiave];
    delete t.errori[chiave];
    if (metti(f.data) || errore) ridisegna();
  } catch (e) { letti.delete(file); if (t.errori[chiave] !== messaggioErrore(e)) { t.errori[chiave] = messaggioErrore(e); ridisegna(); } }
}
async function caricaTennisti(su) {
  if (!t.elenco) { const nota = await leggiCache("tennis-elenco"); if (nota && !t.elenco) { t.elenco = nota; ridisegna(); } }
  const scheda = (k) => leggi(`schede_${k.toLowerCase()}.json`, "schede", (d) => (d === t.schede[k] ? false : ((t.schede[k] = d), true)));
  await Promise.all([leggi("tennisti.json", "elenco", (d) => { if (d === t.elenco) return false; t.elenco = d; scriviCache("tennis-elenco", d); return true; }), su && scheda(su.tour)]);
  // chi e' oltre i primi 150 ha la scheda in un file a parte
  const parte = su && t.elenco?.[su.tour]?.find((g) => g.nome === su.nome)?.f;
  if (parte) await scheda(`${su.tour}_${parte}`);
}
// Con un altro repository si riparte da capo.
export function dimenticaTennis() { Object.assign(t, { elenco: null, schede: {}, errori: {}, pila: [] }); letti.clear(); indiceDi = null; usaIndice(null); }

function vai(pagina, accanto = false) {
  if (accanto) t.pila.pop(); else { const u = t.pila.at(-1); if (u) u.y = scrollY; else t.y = scrollY; }
  t.pila.push(pagina);
  renderTennis();
  scrollTo(0, 0);
}
azioni["tn-partita"] = (d) => { if (partiteTennis().some((p) => p.id === d.id)) { t.scheda = d.accanto ? t.scheda : "confronto"; vai({ t: "partita", id: d.id }, Boolean(d.accanto)); } else toast("Questo pronostico non è più valido: la partita è iniziata."); };
azioni["tn-tennista"] = (d) => { Object.assign(t, { sup: "T", periodo: null, conta: null }); vai({ t: "tennista", tour: d.t, nome: d.n }); };
azioni["tn-indietro"] = () => { t.pila.pop(); renderTennis(); scrollTo(0, t.pila.at(-1)?.y ?? t.y ?? 0); };
// Il grafico della classifica: la posizione del mese sotto il mouse, sotto il dito o scelto con le frecce.
function leggiStoria(el, mese) {
  const punti = JSON.parse(el.dataset.punti), i = Math.max(0, Math.min(punti.length - 1, mese - punti[0][0])), [m, v, nota] = punti[i], filo = el.querySelector(".st-filo"), punto = el.querySelector(".st-punto"), e = el.querySelector(".st-etichetta");
  const x = (100 * (m + .5)) / el.dataset.mesi, quando = new Date(Date.UTC(Number(el.dataset.inizio), m, 15)).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  filo.style.left = punto.style.left = e.style.left = `${x}%`;
  punto.style.top = `${(100 * (v - 1)) / (el.dataset.fondo - 1)}%`;
  e.innerHTML = `<b>${v}°</b> ${quando}${nota ? "" : "<small>nessuna partita, resta la posizione di prima</small>"}`;
  e.classList.toggle("sx", x > 50);
  filo.hidden = punto.hidden = e.hidden = false;
  el.setAttribute("aria-valuenow", m); el.setAttribute("aria-valuetext", `${v}°, ${quando}`);
}
const nascondiStoria = (el) => el.querySelectorAll(".st-area > :not(svg)").forEach((x) => { x.hidden = true; });
function sulGrafico(e) {
  const el = e.target.closest?.(".storia");
  if (!el) return;
  const r = el.querySelector(".st-area").getBoundingClientRect();
  leggiStoria(el, Math.floor(((e.clientX - r.left) / r.width) * el.dataset.mesi));
}
$("v-sezione").addEventListener("pointermove", sulGrafico);
$("v-sezione").addEventListener("pointerdown", sulGrafico);
$("v-sezione").addEventListener("pointerout", (e) => { const el = e.target.closest?.(".storia"); if (el && e.pointerType === "mouse" && !el.contains(e.relatedTarget)) nascondiStoria(el); });
$("v-sezione").addEventListener("focusout", (e) => { if (e.target.matches?.(".storia")) nascondiStoria(e.target); });
$("v-sezione").addEventListener("keydown", (e) => {
  const passo = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -12, PageUp: 12, Home: -9999, End: 9999 }[e.key];
  if (!passo || !e.target.matches(".storia")) return;
  e.preventDefault();
  leggiStoria(e.target, Number(e.target.getAttribute("aria-valuenow")) + passo);
});
azioni.tn = (d) => {
  t[d.c] = d.c === "colonna" && t.colonna === d.v ? null : d.v;
  if (d.c === "classifica" || d.c === "circuito") t.colonna = null;
  if (RICORDA.includes(d.c)) save("pronos.tennis", Object.fromEntries(RICORDA.map((k) => [k, t[k]])));
  renderTennis();
  document.querySelector(`.tn [data-c="${d.c}"][data-v="${CSS.escape(d.v)}"]`)?.focus({ preventScroll: true });
};
scritture["tn-cerca"] = (d, el) => { t.cerca = el.value.trim(); $("tn-righe").innerHTML = righeTennisti(); };
