// Avvio dell'app: lettura dei dati, navigazione, ricerca, impostazioni e smistamento degli eventi.
import { $, esc, ico, load, save, state, repo, nuovoRepo, azioni, cambi, scritture, disegna, warn, toast, chiedi, ICONE, quandoHtml, plur, telefono } from "./ui/base.js";
import { buildSections, nascondiFinite, soloDaGiocare, soloIniziate, inCorso as giocaOra, statoDati, leghePartite, nomeLega } from "./model.js";
import { buildPool, chiaveScelta } from "./builder.js";
import { annota, partite } from "./consenso.js";
import { parseClassifiche, parseClassificheGen, nomiCambiati, aggiungiPosizioni, squadreSenzaPosizione } from "./classifiche.js";
import { abbinaTutte } from "./abbina.js";
import { decoraLeghe, indicePaesi, legaClassifica } from "./bandiere.js";
import { tuttePartite } from "./tutte.js";
import { conMercati, conProbabilitaUniche, conOverUnder, conSegni } from "./mercati.js";
import { sezioneFavorite } from "./favorite.js";
import { sezioneTutte } from "./ui/tutte.js";
import { METEO, sezioneMeteo } from "./ui/meteo.js";
import { FILE_LIVE, leggiLive, conLive } from "./live.js";
import { FILE_NBA } from "./commento.js";
import { leggiRisultati, improntaRisultati } from "./ui/segui.js";
import { caricaLuoghi } from "./meteo.js";
import { caricaSalvate } from "./salvate.js";
import { caricaAlias } from "./alias.js";
import { parseDati } from "./dati.js";
import { elencoLeghe, filtraSezione, filtraPerLega } from "./leghe.js";
import { renderLeghe, renderStriscia } from "./ui/leghe.js";
import { indiceEsiti, fasce, serveCompleto } from "./storico.js";
import "./ui/strategia.js";
import { inPreferiti } from "./preferiti.js";
import { Repo, messaggioErrore } from "./repo.js";
import { FILE_LOGHI, FILE_DIVISE, impostaDivise, impostaLoghi, impostaMiei, leggiMiei } from "./loghi.js";
import "./ui/logo.js";
import { scriviCache, leggiCache, svuotaCache } from "./cache.js";
import { renderPannello, pannello, pannelloAperto, controllaRichieste, richiesteAperte, richiesteNuove, totaleTesto } from "./ui/multipla.js";
import { renderSezione, lista, sezione } from "./ui/sezione.js";
import { SPORT_MENU, sportMenu, menuSport, voceMenu } from "./menu.js";
import { pallone } from "./ui/squadre.js";
import { renderCostruttore, renderRisultati } from "./ui/costruttore.js";
import { renderClassifiche } from "./ui/classifiche.js";
import { renderOggi, renderStorico, renderPartita } from "./ui/pagine.js";
import { renderArchivio } from "./ui/archivio.js";
import { renderLive, seguiLive } from "./ui/live.js";
import { renderMasaniello, annotaMasaniello } from "./ui/masaniello.js";
import { caricaPiani, inAttesa } from "./masaniello.js";
import { FILE_BANKBET } from "./cassa.js";
import { daBankbet } from "./registro.js";
import { FILE_TENNIS, conTennis } from "./tennis.js";
import { scelteTennis, lineeTennis, chiudiPagine, dimenticaTennis, partiteTennis } from "./ui/tennis.js";

const VISTE = { oggi: renderOggi, live: renderLive, sezione: renderSezione, costruttore: renderCostruttore, masaniello: renderMasaniello, classifiche: renderClassifiche, storico: renderStorico, archivio: renderArchivio };
const STRUMENTI = [["oggi", "oggi", "Oggi"], ["live", "live", "Live"], ["costruttore", "crea", "Crea bolletta"], ["masaniello", "masaniello", "Masaniello"], ["classifiche", "classifiche", "Classifiche"], ["storico", "storico", "Storico"], ["archivio", "pronostici", "Archivio"]];
// scorciatoie dell'app installata: ?vista=costruttore
const chiesta = new URLSearchParams(location.search).get("vista");
if (VISTE[chiesta]) { state.vista = chiesta; history.replaceState(null, "", location.pathname); }
if (!VISTE[state.vista] || (state.vista === "archivio" && telefono())) state.vista = "oggi"; // l'Archivio e' solo per schermi larghi

// --- dati --------------------------------------------------------------------------------------
// Tutto quello che deriva dai dati grezzi: sezioni con le posizioni, scelte, partite, consenso.
function ricalcola() {
  const adesso = new Date(), extra = { basket: state.class2.basket.mappa, volley: state.class2.volley.mappa };
  const vm = conProbabilitaUniche(buildSections(state.feed, state.pron)); // calcio: le stesse probabilita' dappertutto
  // mercati calcolati dall'app (doppia chance, multigol, under, primo tempo, esatto, set, handicap) dai numeri della VM
  const favorite = sezioneFavorite(vm);
  const costruite = [...conSegni(conMercati(vm)), ...(favorite ? [favorite] : [])].map((s) => (s.id === "volley_giocate" ? { ...s, titolo: "Pallavolo: favorite del giorno" } : s));
  // calcio: il campionato con bandiera e sigla del paese, come nelle scelte
  const intere = conOverUnder(decoraLeghe(costruite, indicePaesi(parseClassifiche(costruite.find((s) => s.id === "classifiche")))));
  state.leghe = leghePartite(intere);
  state.intere = intere; // tutto il report, partite finite comprese: la soglia dell'etichetta TOP non cambia con i filtri
  state.grezze = intere.map((s) => nascondiFinite(s, adesso));
  state.class = parseClassifiche(state.grezze.find((s) => s.id === "classifiche"));
  state.class2 = { basket: parseClassificheGen(state.grezze.find((s) => s.id === "classifiche_basket")), volley: parseClassificheGen(state.grezze.find((s) => s.id === "classifiche_volley")) };
  extra.basket = state.class2.basket.mappa; extra.volley = state.class2.volley.mappa;
  // pallavolo: le squadre senza posizione si abbinano da sole quando e' sicuro; gli abbinamenti fatti a mano vincono sempre
  const nomi = nomiCambiati(state.grezze.find((s) => s.id === "classifiche_volley"));
  const mancanti = squadreSenzaPosizione(state.grezze, state.class.mappa, extra, new Map([...nomi, ...state.alias])).filter((x) => x.sport === "volley");
  state.abbAuto = abbinaTutte(mancanti, state.class2.volley.leghe, new Set(state.scartati));
  state.aliasEff = new Map([...nomi, ...state.abbAuto.sicuri, ...state.alias]);
  state.sections = state.grezze.map((s) => (s.id.startsWith("classifiche") ? s : aggiungiPosizioni(s, state.class.mappa, extra, state.aliasEff)));
  state.dati = parseDati(state.grezze.find((s) => s.id === "calcio_dati"));
  state.poolTutto = annota(buildPool(state.sections, state.class.mappa, extra, state.aliasEff, state.dati));
  for (const r of state.poolTutto) r.pref = inPreferiti(state.pref, r);
  state.indice = new Map(state.poolTutto.map((r) => [chiaveScelta(r), r]));
  for (const r of [...lineeTennis(), ...scelteTennis()]) state.indice.set(chiaveScelta(r), r); // per la multipla; nei consigli il tennis, in prova, non entra
  state.partiteTutte = partite(state.poolTutto);
  state.nInCorso = state.partiteTutte.filter((p) => giocaOra(p.quando, adesso)).length;
  // filtro per campionato: sezioni, scelte e partite solo dei campionati scelti (lo Storico e le classifiche no)
  state.elencoLeghe = elencoLeghe(state.sections, state.legheSel);
  const scelti = new Set(state.legheSel);
  state.sections = state.sections.map((s) => filtraSezione(s, scelti));
  state.pool = filtraPerLega(state.poolTutto, scelti);
  state.partite = filtraPerLega(state.partiteTutte, scelti);
  // "Tutte le partite" di ogni sport, prima voce del suo gruppo nel menu
  const cl = { calcio: state.class, basket: state.class2.basket, volley: state.class2.volley, alias: state.aliasEff };
  const tutte = ["calcio", "basket", "volley"].map((sp) => sezioneTutte(sp, tuttePartite(sp, state.sections, state.partite, cl))).filter((x) => x.tutte.length);
  // le partite di oggi gia' iniziate, con le stesse sezioni: servono a vedere come vanno i pronostici
  const gia = intere.map((s) => soloIniziate(s, adesso)).filter((s) => s?.righe.length).map((s) => aggiungiPosizioni(s, state.class.mappa, extra, state.aliasEff));
  const poolGia = annota(buildPool(gia, state.class.mappa, extra, state.aliasEff, state.dati));
  for (const r of poolGia) { r.pref = inPreferiti(state.pref, r); if (!state.indice.has(chiaveScelta(r))) state.indice.set(chiaveScelta(r), r); }
  state.poolGia = filtraPerLega(poolGia, scelti);
  state.partiteGia = filtraPerLega(partite(poolGia), scelti);
  const sezGia = gia.map((s) => filtraSezione(s, scelti));
  state.iniziate = [...["calcio", "basket", "volley"].map((sp) => sezioneTutte(sp, tuttePartite(sp, sezGia, state.partiteGia, cl))).filter((x) => x.tutte.length), ...sezGia];
  const meteo = sezioneMeteo(tutte.find((x) => x.sport === "calcio")?.tutte || []);
  // nelle sezioni le partite iniziate stanno a parte («Già iniziate»); da scelte e partite si tolgono se il filtro e' acceso (scheda e multipla no)
  state.sections = [...tutte, ...(meteo ? [meteo] : []), ...state.sections].map((s) => soloDaGiocare(s, adesso));
  state.nInCorsoViste = state.partite.filter((p) => giocaOra(p.quando, adesso)).length;
  if (state.senzaInCorso) [state.pool, state.partite] = [state.pool, state.partite].map((l) => l.filter((x) => !giocaOra(x.quando, adesso)));
  state.indiceEsiti = tuttiGliEsiti();
  state.fasce = fasce(state.pron);
  state.reg.clear();
  state.calcolato = adesso.getTime();
}

// Esiti dal file completo, se letto, con sopra quelli del file leggero, che puo' essere piu' recente.
// Il calcio di oggi si chiude gia' con i risultati live.
let delCompleto = { doc: null, finite: "", indice: new Map() };
function tuttiGliEsiti() {
  const finite = state.live?.finite || "";
  if (delCompleto.doc !== state.storico || delCompleto.finite !== finite) delCompleto = { doc: state.storico, finite, indice: indiceEsiti(conLive(state.storico, state.live)) };
  return new Map([...delCompleto.indice, ...indiceEsiti(conTennis(conLive(state.pron, state.live), state.tennis, { linee: true }))]);
}

// I loghi cambiano di rado: si rileggono dal repository una volta al giorno, dopo aver mostrato il resto.
let loghiLetti = "", loghiDel = "";
async function caricaLoghi() {
  const oggi = new Date().toDateString(), r = repo();
  if (loghiLetti === oggi || !r.ready) return;
  const usa = (doc) => { loghiDel = doc.aggiornate || ""; impostaLoghi(doc); render(); };
  if (!loghiLetti) { const nota = await leggiCache("loghi"); if (nota?.foglio) usa(nota); }
  loghiLetti = oggi;
  const doc = await r.getJson(FILE_LOGHI).then((x) => x?.data).catch(() => { loghiLetti = "errore"; return null; });
  if (r !== repo() || !doc?.foglio || doc.aggiornate === loghiDel) return;
  usa(doc);
  scriviCache("loghi", doc);
}

// Le divise della NBA, come i loghi: una lettura al giorno, prima la copia nel browser.
let diviseDel = "";
async function caricaDivise() {
  const oggi = new Date().toDateString(), r = repo();
  if (diviseDel === oggi || !r.ready) return;
  const prima = diviseDel, usa = (doc) => { impostaDivise(doc); renderPartita(); };
  diviseDel = oggi;
  if (!prima) { const nota = await leggiCache("divise"); if (nota?.basket) usa(nota); }
  const doc = await r.getJson(FILE_DIVISE).then((x) => x?.data).catch(() => { diviseDel = "errore"; return null; });
  if (r !== repo() || !doc?.basket) return;
  usa(doc);
  scriviCache("divise", doc);
}

// Quelli fatti a mano si rileggono ogni volta: se il file non e' cambiato GitHub risponde senza rimandarlo.
let mieiLetti = null;
async function caricaMiei() {
  const r = repo();
  const usa = (doc) => { const t = JSON.stringify(doc); if (t === mieiLetti) return false; mieiLetti = t; impostaMiei(doc); renderVista(); return true; };
  if (mieiLetti === null) { const nota = await leggiCache("loghi-miei"); if (nota && r === repo()) usa(nota); }
  const doc = await leggiMiei(r).catch(() => null);
  if (doc && r === repo() && usa(doc)) scriviCache("loghi-miei", doc);
}

let ultimi = {}, inCorso = false, ultimaLettura = 0, vistoDa = "";
// Un risultato nuovo non ridisegna la pagina sotto le dita di chi sta scrivendo in un campo.
const scrivendo = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "") && document.activeElement.type !== "checkbox";
async function refresh(aMano = false) {
  if (inCorso) return;
  const r = repo();
  if (!r.ready) {
    state.caricamento = false;
    warn("Apri Impostazioni e inserisci utente, repository e token del repository privato.");
    render();
    return;
  }
  inCorso = true;
  document.body.classList.add("caricando");
  let cambiato = false, liveNuovo = false, nbaNuova = false;
  try {
    const [f, p, s, a, l, lv, piani, cassa, nba, tennis] = await Promise.all([r.getJson("sezioni.json"), r.getPronostici(),
      caricaSalvate(r).catch(() => state.salvate), caricaAlias(r).catch(() => state.alias), caricaLuoghi(r).catch(() => state.luoghi), r.getJson(FILE_LIVE).catch(() => ultimi.lv), caricaPiani(r).catch(() => state.masaniello),
      r.getJson(FILE_BANKBET).then((x) => x?.data || null).catch(() => state.cassa), r.getJson(FILE_NBA).catch(() => ultimi.nba), r.getJson(FILE_TENNIS).then((x) => x?.data || null).catch(() => state.tennis)]);
    if (r !== repo()) return; // le impostazioni sono cambiate nel frattempo
    const m = daBankbet(piani, cassa); // i risultati dei piani veri li tiene BankBet
    cambiato = f !== ultimi.f || p !== ultimi.p || JSON.stringify(s) !== JSON.stringify(state.salvate) || a.size !== state.alias.size || JSON.stringify([...l]) !== JSON.stringify([...state.luoghi]) || JSON.stringify(m) !== JSON.stringify(state.masaniello) || cassa !== state.cassa || tennis !== state.tennis || state.offline || state.caricamento;
    liveNuovo = lv !== ultimi.lv;
    nbaNuova = nba !== ultimi.nba;
    ultimi = { f, p, lv, nba };
    state.nba = nba?.data || null;
    Object.assign(state, { feed: f?.data || null, pron: p?.data || null, salvate: s, alias: a, luoghi: l, masaniello: m, cassa, tennis, offline: false });
    ultimaLettura = Date.now();
    warn(f ? "" : "sezioni.json non c'è: la VM lo pubblica dopo i report del mattino. Se manca sempre, controlla utente, repository e ramo in Impostazioni.");
    if (cambiato) scriviCache("ultimo", { feed: state.feed, pron: state.pron, salvate: s, alias: Object.fromEntries(a), luoghi: Object.fromEntries(l) });
    if (cambiato) { scriviCache("masaniello", m); scriviCache("cassa", cassa); scriviCache("tennis", tennis); }
    if (aMano) toast(cambiato ? "Dati aggiornati" : "Nessuna novità dalla VM");
  } catch (e) {
    cambiato ||= state.caricamento || !state.offline;
    state.offline = true;
    warn(`${messaggioErrore(e)}${state.feed ? " Intanto vedi gli ultimi dati salvati." : ""}`);
  } finally {
    inCorso = false;
    state.caricamento = false;
    document.body.classList.remove("caricando");
  }
  // anche senza novita' le partite che iniziano vanno segnate "in corso" e quelle finite tolte
  const prima = `${state.pool.length}|${state.nInCorso}`;
  // un risultato nuovo ridisegna solo dove si vede: Crea bolletta e gli altri strumenti restano fermi
  const live = leggiLive(ultimi.lv?.data), fermi = state.live?.vecchio !== live.vecchio || state.live?.per.size !== live.per.size;
  state.live = live;
  state.liveDoc = ultimi.lv?.data || null;
  ricalcola();
  if ((liveNuovo || fermi) && ["oggi", "sezione", "archivio", "masaniello"].includes(state.vista)) cambiato = true;
  if (cambiato || `${state.pool.length}|${state.nInCorso}` !== prima) render(); else { renderNav(); if (nbaNuova) renderPartita(); }
  annotaMasaniello();
  caricaLoghi();
  caricaDivise();
  caricaMiei();
  await leggiRisultati();
  const impronta = improntaRisultati();
  if (impronta === vistoDa || scrivendo()) return;
  vistoDa = impronta;
  if (["oggi", "sezione", "masaniello"].includes(state.vista)) renderVista();
  renderPannello();
  renderPartita();
}

// Il file completo (diversi MB: tutte le scelte dei mercati calcolati) si legge solo quando serve: nello Storico, e in
// Salvate se manca l'esito di una gamba finita. L'ultima copia resta nel browser; se il file non e' cambiato non si riscarica.
let leggendo = false, provato = 0;
async function caricaStorico(forza = false) {
  const r = repo();
  if (leggendo || !r.ready || (!forza && Date.now() - provato < 30000)) return;
  leggendo = true; provato = Date.now();
  const mostra = (doc) => {
    if (r !== repo() || !doc || doc === state.storico) return;
    state.storico = doc;
    state.indiceEsiti = tuttiGliEsiti();
    ridisegna();
  };
  const ridisegna = () => { if (["storico", "archivio", "masaniello"].includes(state.vista)) renderVista(); renderPannello(); annotaMasaniello(); };
  try {
    if (!state.storico) mostra(await leggiCache("storico"));
    const p = await r.getJson("pronostici.json");
    if (r !== repo()) return;
    state.storicoErrore = p ? "" : "pronostici.json non c'è ancora: lo pubblica la VM.";
    const nuovo = p && p.data !== state.storico && p.data.generato !== state.storico?.generato;
    if (nuovo) { mostra(p.data); scriviCache("storico", p.data); }
  } catch (e) {
    if (r !== repo()) return;
    state.storicoErrore = messaggioErrore(e);
  } finally {
    leggendo = false;
  }
  if (!state.storico) ridisegna();
}
const serveStorico = () => ["storico", "archivio"].includes(state.vista)
  || (state.scheda === "salvate" && pannelloAperto() && serveCompleto(state.salvate, state.indiceEsiti))
  || (state.vista === "masaniello" && serveCompleto(inAttesa(state.masaniello), state.indiceEsiti));
azioni["storico-riprova"] = () => { state.storicoErrore = ""; renderVista(); caricaStorico(true); };

// --- disegno -----------------------------------------------------------------------------------
function renderNav() {
  const st = statoDati(state.feed), nuove = richiesteNuove();
  const giorno = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const ora = (st.testo || "").match(/\d{1,2}[:.]\d{2}/);
  const breve = new Date().toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "") + (ora ? ` · ${ora[0]}` : "");
  $("stato").innerHTML = `${st.vecchio || state.offline ? ico("attenzione") : ""}<b>${esc(giorno.replace(/^./, (c) => c.toUpperCase()))}</b><span>${esc(state.offline && state.feed ? `${st.testo} (senza rete)` : st.testo)}</span><i class="breve">${esc(breve)}</i>`;
  $("stato").className = `stato ${st.vecchio || state.offline ? "vecchio" : ""}`;
  document.title = `${nuove ? `(${nuove}) ` : ""}Pronostici`;
  const attiva = state.vista === "sezione" ? sezione()?.id : null;
  const strumenti = STRUMENTI.map(([k, i, t]) => `<button type="button" class="${state.vista === k ? "on" : ""}" data-az="vista" data-v="${k}" ${state.vista === k ? 'aria-current="page"' : ""}>${ico(i)}${t}</button>`).join("");
  // sul tablet in verticale la colonna delle sezioni sparisce: si entra dai Pronostici e si sceglie dal menu a tendina
  const pron = `<button type="button" class="solo-tab ${state.vista === "sezione" ? "on" : ""}" data-az="vista" data-v="sezione" ${state.vista === "sezione" ? 'aria-current="page"' : ""}>${ico("pronostici")}Pronostici</button>`;
  $("rubriche").innerHTML = strumenti.replace(/(<\/button>)/, `$1${pron}`);
  // colonna di sinistra: uno sport alla volta, scelto dai quattro palloni; stretta, restano solo i palloni
  const corrente = sezione(), sezioni = lista(), sportOn = corrente ? sportMenu(corrente) : "calcio";
  const sport = SPORT_MENU.filter(([k]) => sezioni.some((s) => sportMenu(s) === k));
  const palloni = (px, ruolo) => sport.map(([k, t]) => `<button type="button"${ruolo ? ` role="tab" aria-selected="${k === sportOn}"` : ` aria-pressed="${k === sportOn}"`} class="${k === sportOn ? "on" : ""}" data-az="sport-tel" data-v="${k}">${pallone(k, px)}<span>${t}</span></button>`).join("");
  const sigla = (v) => `<span class="sigla">${v.sigla.startsWith("i:") ? ico(v.sigla.slice(2)) : esc(v.sigla)}</span>`;
  const voce = (cls, on) => (v) => `<button type="button" class="${cls} ${on === v.id ? "on" : ""}" data-az="sezione" data-v="${esc(v.id)}" ${on === v.id ? 'aria-current="page"' : ""}>${sigla(v)}<span class="nome">${esc(v.nome)}</span><span class="n">${v.n}</span></button>`;
  const { gruppi, vuote } = menuSport(sezioni, sportOn, corrente?.id);
  const senza = vuote.length ? `<p class="vuote">Senza pronostici: ${vuote.map((v) => `<button type="button" class="lk" data-az="sezione" data-v="${esc(v.id)}">${esc(v.nome)}</button>`).join(", ")}</p>` : "";
  document.body.classList.toggle("menu-stretto", state.menuStretto);
  const giu = $("lato").scrollTop;
  $("lato").innerHTML = `<div class="gruppo strumenti">${STRUMENTI.map(([k, i, t]) => `<button type="button" class="voce ${state.vista === k ? "on" : ""}" data-az="vista" data-v="${k}" ${state.vista === k ? 'aria-current="page"' : ""}><span>${ico(i)} ${t}</span></button>`).join("")}</div>
    <div class="palloni" role="group" aria-label="Sport">${palloni(40)}</div>
    ${gruppi.map((g) => `<div class="gruppo"><h4>${esc(g.nome)}</h4>${g.voci.map(voce("voce", attiva)).join("")}</div>`).join("")}${senza}
    ${sport.length ? `<button type="button" class="stringi" data-az="menu-stretto" aria-pressed="${state.menuStretto}" title="${state.menuStretto ? "Mostra il menù" : "Riduci il menù"}">${ico("giu")}<span>${state.menuStretto ? "Mostra" : "Riduci il menù"}</span></button>` : ""}`;
  $("lato").scrollTop = giu;
  // sul telefono e sul tablet in verticale: prima lo sport (quattro schede), poi la sezione di quello sport, a gruppi
  $("sport-tel").innerHTML = palloni(28, true);
  // la sezione attiva in una barra; toccandola sale il foglio con le sezioni dello sport, a gruppi
  const vc = corrente && voceMenu(corrente), nomeSport = SPORT_MENU.find(([k]) => k === sportOn)?.[1] || "";
  $("sez-tel-barra").innerHTML = vc ? `${sigla(vc)}<span class="sb-testo"><small>${esc(vc.gruppo)}</small><b>${esc(vc.nome)}</b></span><span class="sb-n">${vc.n}</span>${ico("giu")}` : "";
  $("sez-tel-barra").setAttribute("aria-label", vc ? `Sezione: ${vc.nome}, ${vc.n} pronostici. Cambia sezione` : "Scegli la sezione");
  $("sez-tel-barra").hidden = sezioni.filter((s) => sportMenu(s) === sportOn).length < 2;
  $("sz-titolo").innerHTML = `${pallone(sportOn, 26)} ${esc(nomeSport)}<small>scegli la sezione</small>`;
  $("sz-corpo").innerHTML = gruppi.map((g) => `<section class="sz-gruppo"><h3>${esc(g.nome)}</h3><ul>${g.voci.map((v) => `<li>${voce("sz-voce", corrente?.id)(v)}</li>`).join("")}</ul></section>`).join("") + senza;
  $("sez-tel-box").hidden = state.vista !== "sezione" || !lista().length;
  renderStriscia();
  const n = state.legs.length, aperto = document.body.classList.contains("pannello-aperto");
  $("basso").innerHTML = [["vista", "oggi", "oggi", "Oggi"], ["vista", "sezione", "pronostici", "Pronostici"], ["vista", "costruttore", "crea", "Crea"], ["pannello", "", "multipla", n ? `${n} · ${totaleTesto()}` : "Multipla"], ["menu", "", "altro", "Altro"]]
    .map(([az, v, i, t]) => { const on = az === "pannello" ? aperto : az === "menu" ? !aperto && ["live", "masaniello", "classifiche", "storico", "archivio"].includes(state.vista) : !aperto && state.vista === v; return `<button type="button" class="${on ? "on" : ""}" data-az="${az}" data-v="${v}" aria-label="${az === "pannello" ? `Multipla, ${plur(n, "evento", "eventi")}` : t}">${ico(i)}<span>${esc(t)}</span>${az === "pannello" && nuove ? '<b class="punto-n"></b>' : ""}</button>`; }).join("");
}

function mostraVista() {
  for (const k of Object.keys(VISTE)) $(`v-${k}`).hidden = k !== state.vista;
}
function renderVista() {
  mostraVista();
  VISTE[state.vista]();
  seguiLive();
}

// Ridisegna tutto senza perdere il fuoco da tastiera sulla casella o sul pulsante usato.
function render() {
  const a = document.activeElement, d = a?.dataset;
  const chi = d?.k && d.cambia ? `[data-cambia="${d.cambia}"][data-k="${CSS.escape(d.k)}"]` : null;
  const dove = a?.closest("dialog, main, aside");
  renderNav();
  // in Crea bolletta, se cambia solo la multipla, i filtri restano fermi
  if (state.vista === "costruttore" && $("cos-ris") && state.calcolato === render.calcolato) { mostraVista(); renderRisultati(); } else renderVista();
  render.calcolato = state.calcolato;
  renderPannello();
  renderPartita();
  if (serveStorico()) caricaStorico();
  if (chi) (dove?.isConnected ? dove : document).querySelector(chi)?.focus({ preventScroll: true });
}
Object.assign(disegna, { tutto: render, multipla: () => { renderPannello(); if (serveStorico()) caricaStorico(); }, vista: renderVista, nav: renderNav, ricalcola: () => { ricalcola(); render(); } });

function vai(v) {
  state.vista = v;
  save("pronos.vista", v);
  document.body.classList.remove("pannello-aperto", "lato-aperto");
  render();
  scrollTo(0, 0);
}
azioni.vista = (d) => vai(d.v);
azioni.sezione = (d) => {
  if ($("dlg-sez").open) $("dlg-sez").close();
  chiudiPagine();
  state.sec = d.v; save("pronos.sezione", d.v);
  const s = lista().find((x) => x.id === d.v);
  if (s) { state.secSport = { ...state.secSport, [sportMenu(s)]: s.id }; save("pronos.secSport", state.secSport); }
  vai("sezione");
};
azioni["vai-meteo"] = () => { $("dlg-partita").close(); azioni.sezione({ v: METEO }); };
// scheda di uno sport sul telefono: l'ultima sezione aperta di quello sport, altrimenti la prima con pronostici
azioni["sport-tel"] = (d) => {
  const ss = lista().filter((s) => sportMenu(s) === d.v), u = ss.find((s) => s.id === state.secSport?.[d.v]);
  const s = u || ss.find((x) => x.righe.length) || ss[0];
  if (s) azioni.sezione({ v: s.id });
};
azioni["menu-stretto"] = () => { state.menuStretto = !state.menuStretto; save("pronos.menuStretto", state.menuStretto); render(); };
azioni.menu = () => { document.body.classList.remove("pannello-aperto"); document.body.classList.toggle("lato-aperto"); renderNav(); };
azioni["chiudi-veli"] = () => { document.body.classList.remove("lato-aperto", "pannello-aperto"); renderNav(); };
azioni["sez-apri"] = () => { $("dlg-sez").showModal(); $("dlg-sez").querySelector(".sz-voce.on")?.scrollIntoView({ block: "center" }); };
$("dlg-sez").addEventListener("click", (e) => { if (e.target === $("dlg-sez")) $("dlg-sez").close(); });
azioni["in-corso"] = () => { state.senzaInCorso = !state.senzaInCorso; save("pronos.senzaInCorso", state.senzaInCorso); state.proposte = null; disegna.ricalcola(); };
azioni.aggiorna = () => refresh(true);

// --- ricerca globale ---------------------------------------------------------------------------
function renderRicerca() {
  const q = state.q.trim().toLowerCase(), box = $("risultati");
  if (q.length < 2) { box.hidden = true; return; }
  const p = state.partite.filter((x) => `${x.partita} ${x.lega}`.toLowerCase().includes(q)).slice(0, 8);
  const squadre = [...state.class.leghe.flatMap((l) => l.righe.map((r) => ({ t: r.squadra, l, pos: r.pos, sport: "calcio" }))),
    ...["basket", "volley"].flatMap((s) => state.class2[s].leghe.flatMap((l) => l.righe.map((r) => ({ t: r[l.colonne.indexOf("Squadra")], l, pos: r[l.colonne.indexOf("Pos")], sport: s }))))]
    .filter((x) => String(x.t).toLowerCase().includes(q)).slice(0, 5);
  const te = partiteTennis().filter((x) => `${x.gioca.nome} ${x.contro.nome} ${x.torneo}`.toLowerCase().includes(q)).slice(0, 5);
  box.innerHTML = (te.length ? `<h4>Tennis</h4>${te.map((x) => `<button type="button" role="option" data-az="cerca-tennis" data-id="${esc(x.id)}"><span>${ICONE.tennis} <b>${esc(x.gioca.nome)} - ${esc(x.contro.nome)}</b></span><small>${esc(x.torneo)}</small></button>`).join("")}` : "") + (p.length ? `<h4>Partite</h4>${p.map((x) => `<button type="button" role="option" data-az="cerca-partita" data-ref="${esc(x.ref)}"><span>${ICONE[x.sport] || ""} <b>${esc(x.partita)}</b></span><small>${quandoHtml(x.quando)} · ${esc(nomeLega(x.lega))} · ${plur(x.scelte.length, "pronostico", "pronostici")}</small></button>`).join("")}` : "")
    + (squadre.length ? `<h4>Classifiche</h4>${squadre.map((x) => `<button type="button" role="option" data-az="cerca-squadra" data-s="${x.sport}" data-id="${esc(x.l.id)}"><span>${ICONE[x.sport]} <b>${esc(x.t)}</b></span><small>${esc(x.pos)}ª in ${esc(legaClassifica(x.l))}</small></button>`).join("")}` : "")
    || '<div class="vuoto">Nessun risultato.</div>';
  box.hidden = false;
}
const pulisciCerca = () => { state.q = ""; $("cerca").value = ""; $("risultati").hidden = true; };
azioni["cerca-partita"] = (d) => { pulisciCerca(); azioni.partita(d); if (state.vista !== "costruttore") renderVista(); };
azioni["cerca-tennis"] = (d) => { pulisciCerca(); azioni.sezione({ v: "tennis_partite" }); azioni["tn-partita"](d); };
azioni["cerca-squadra"] = (d) => {
  pulisciCerca();
  state.cl.sport = d.s;
  state.cl[d.s === "calcio" ? "lega" : `cl_${d.s}`] = d.id;
  vai("classifiche");
};
$("cerca").addEventListener("input", (e) => {
  state.q = e.target.value;
  if (["sezione", "classifiche"].includes(state.vista)) renderVista();
  renderRicerca();
});
$("cerca").addEventListener("focus", renderRicerca);
$("cerca").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("risultati").querySelector("button")?.click();
  if (e.key === "ArrowDown") { e.preventDefault(); $("risultati").querySelector("button")?.focus(); }
  if (e.key === "Escape") { pulisciCerca(); renderVista(); }
});

// --- impostazioni e tema -----------------------------------------------------------------------
const dlg = $("dlg"), form = $("form-imp"), CAMPI = ["owner", "repo", "branch", "token"];
const leggiForm = () => { const c = Object.fromEntries(CAMPI.map((k) => [k, form.elements[k].value.trim()])); c.branch ||= "main"; return c; };
azioni.impostazioni = () => {
  for (const k of CAMPI) form.elements[k].value = state.cfg[k] || "";
  $("imp-esito").textContent = "";
  $("tema").value = load("pronos.tema", "auto");
  $("notifiche").hidden = !globalThis.Notification || Notification.permission === "granted";
  dlg.showModal();
};
azioni.verifica = async () => {
  const r = new Repo(leggiForm());
  const di = (t) => { $("imp-esito").textContent = t; };
  if (!r.ready) { di("Compila utente, repository e token."); return; }
  di("Controllo in corso…");
  try { di((await r.getText("sezioni.json")) ? "Connessione riuscita." : "Il repository risponde, ma sezioni.json non c'è (o il nome del repository è sbagliato)."); } catch (e) { di(messaggioErrore(e)); }
};
azioni["mostra-token"] = (d, el) => { const t = form.elements.token, v = t.type === "password"; t.type = v ? "text" : "password"; el.textContent = v ? "Nascondi" : "Mostra"; };
azioni.notifiche = async () => { const p = await Notification.requestPermission(); $("notifiche").hidden = p === "granted"; toast(p === "granted" ? "Notifiche attive" : "Notifiche non attivate"); };
azioni.dimentica = async () => {
  dlg.close();
  if (!(await chiedi({ titolo: "Cancella i dati da questo browser", testo: "Toglie token, multipla, filtri, preferiti e dati salvati qui. Bollette e abbinamenti nel repository restano.", ok: "Cancella", pericolo: true }))) return;
  for (const k of Object.keys(localStorage)) if (k.startsWith("pronos.")) localStorage.removeItem(k);
  await svuotaCache();
  location.reload();
};
cambi.tema = (d, el) => {
  save("pronos.tema", el.value);
  if (el.value === "auto") delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = el.value;
};
form.addEventListener("submit", async (e) => {
  if (e.submitter?.value !== "ok") return;
  const nuovo = leggiForm();
  if (nuovo.owner !== state.cfg.owner || nuovo.repo !== state.cfg.repo || nuovo.branch !== state.cfg.branch) {
    await svuotaCache();
    Object.assign(state, { feed: null, pron: null, storico: null, storicoErrore: "", salvate: [], masaniello: [], cassa: null, alias: new Map(), luoghi: new Map() });
    provato = 0;
    loghiLetti = loghiDel = "";
    impostaLoghi(null);
    impostaMiei(null);
    mieiLetti = null;
  }
  state.cfg = nuovo;
  save("pronos.cfg", nuovo);
  nuovoRepo();
  state.tennis = null;
  dimenticaTennis();
  ultimi = {};
  inCorso = false;
  state.caricamento = true;
  ricalcola();
  render();
  refresh();
});

// --- eventi ------------------------------------------------------------------------------------
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-az]");
  if (el) azioni[el.dataset.az]?.(el.dataset, el);
  for (const d of document.querySelectorAll("details.pop[open]")) if (!d.contains(e.target) && e.target.isConnected) d.open = false;
  if (!e.target.closest(".cerca-box")) $("risultati").hidden = true;
});
document.addEventListener("change", (e) => { const d = e.target.dataset; if (d?.cambia) cambi[d.cambia]?.(d, e.target); });
document.addEventListener("input", (e) => { const d = e.target.dataset; if (d?.scrivi) scritture[d.scrivi]?.(d, e.target); });
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector("dialog[open]")) { e.preventDefault(); $("cerca").focus(); }
  if (e.key === "Escape" && !document.querySelector("dialog[open]")) azioni["chiudi-veli"]();
});
// un clic fuori chiude la scheda della partita e il report
for (const id of ["dlg-partita", "dlg-classifica", "dlg-report"]) $(id).addEventListener("click", (e) => { if (e.target === $(id)) $(id).close(); });
$("dlg-report").addEventListener("close", () => { $("rep-frame").srcdoc = ""; });
matchMedia("(max-width:700px)").addEventListener("change", () => { invitoCerca(); render.calcolato = null; render(); }); // anche Crea bolletta cambia forma, non solo i risultati
matchMedia("(min-width:1200px)").addEventListener("change", () => { document.body.classList.remove("pannello-aperto"); render(); });

// Con la pagina nascosta non si legge niente (tranne le richieste aperte, piu' di rado).
let giro = 0;
setInterval(() => { if (!document.hidden) refresh(); }, 60000);
setInterval(() => { giro++; if (richiesteAperte().length && (!document.hidden || giro % 3 === 0)) controllaRichieste(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultimaLettura > 60000) { refresh(); controllaRichieste(); } });
addEventListener("online", () => refresh());

const invitoCerca = () => { $("cerca").placeholder = telefono() ? "Cerca" : "Cerca squadra o campionato"; };
invitoCerca();
ricalcola();
render();
const nota = repo().ready ? await leggiCache("ultimo") : null;
if (nota?.feed && !state.feed) {
  Object.assign(state, { feed: nota.feed, pron: nota.pron, salvate: nota.salvate || [], alias: new Map(Object.entries(nota.alias || {})), luoghi: new Map(Object.entries(nota.luoghi || {})), masaniello: await leggiCache("masaniello") || [], cassa: await leggiCache("cassa") || null, tennis: await leggiCache("tennis") || null });
  ricalcola();
  render();
}
refresh().then(controllaRichieste);

// --- app installabile --------------------------------------------------------------------------
let installa = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installa = e; $("installa").hidden = false; });
addEventListener("appinstalled", () => { installa = null; $("installa").hidden = true; toast("App installata"); });
azioni.installa = async () => {
  const e = installa;
  if (!e) return;
  installa = null;
  $("installa").hidden = true;
  dlg.close();
  await e.prompt();
};
if ("serviceWorker" in navigator) {
  const prima = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (prima) toast("C'è una nuova versione dell'app", "Aggiorna", () => location.reload()); });
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
