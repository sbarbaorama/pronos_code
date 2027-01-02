// Pagina Oggi, Storico e scheda della partita.
import { $, esc, ico, reg, inMultipla, state, save, load, azioni, cambi, disegna, scarica, cardScelta, tabellaConsigli, nomeLega, segni, spunta, linkPartita, vuoto, scheletro, fmtN, fmtQuota, fmtPct, fmtV, fmtEuro, fmtQuando, quandoHtml, quandoLive, clsV, plur, ICONE, quotaOEqua, chipInCorso, bolliniHtml, fiducia, telefono, colonneFisse } from "./base.js";
import { statoDati, formatCell, nomeGiorno, legaDi } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { csvExcel, FONTI_SENZA_STORICO } from "../builder.js";
import { posMercato } from "../tipi.js";
import { elenchi, esportaOggi, conBollino, GIORNI } from "../oggi.js";
import { BOLLINI, ORDINI, passa } from "../strategia.js";
import { ordinaLive } from "../live.js";
import { daSeguireOggi } from "./live.js";
import { barra, attiva } from "./strategia.js";
import { vivaDi, liveHtml, vaHtml, contoHtml } from "./segui.js";
import { isoGiorno } from "../model.js";
import { METRICHE } from "../dati.js";
import { loghi, logoSquadra, divisaNba, nomeConLogo, rigaClassifica, formaHtml, pallone } from "./squadre.js";
import { SPORT_MENU } from "../menu.js";
import { scelteTennis, eTennis, bloccoRendimento } from "./tennis.js";
import { conTennis } from "../tennis.js";
import { SPORT as CODICI } from "../alias.js";
import { dellaVm } from "../tutte.js";
import { commento, trovaForma, conPresenze } from "../commento.js";
import { statistiche, profilo } from "../statistiche.js";
import { CORNER_SQUADRE } from "../mercati.js";
import { rendimento, fasce, ultimi, conEsiti, riepilogoMie, simula, PERIODI, perMercato, perTipo } from "../storico.js";
import { commuta, ha, inPreferiti } from "../preferiti.js";
state.bollino = load("pronos.bollino", "");
state.giornoOggi = load("pronos.giorno", "oggi");
import { lista, righeDellaPartita } from "./sezione.js";
import { datiTutte } from "./tutte.js";
import { legaClassifica } from "../bandiere.js";
import { badgeEsito, inviaRichiesta } from "./multipla.js";

// --- Oggi --------------------------------------------------------------------------------------
const blocco = (titolo, nota, corpo, cls = "", scelta = "") => `<section class="blocco ${cls}"><div class="blocco-testa"><h3>${titolo}</h3>${scelta}</div>${nota ? `<p class="aiuto">${nota}</p>` : ""}${corpo}</section>`;

const elenchiOggi = () => elenchi({ pool: state.pool, partite: state.partite, pref: state.pref, strategia: attiva(), giorno: state.giornoOggi });

// Quante voci mostra ogni elenco di Oggi (0 = tutte); si sceglie dal menu dell'elenco e resta salvato.
const QUANTE = { live: 10, consigli: 10, andati: 10, inCorso: 8, prossime: 8, preferiti: 6, contro: 5 };
const SCELTE_N = [5, 10, 20, 50, 0];
const quante = (k) => state.oggiN?.[k] ?? QUANTE[k];
const taglia = (k, l) => (quante(k) ? l.slice(0, quante(k)) : l);
// Menu "5 di 23 ▾" accanto al titolo; nessun menu se le voci sono poche.
const menuN = (k, totale) => (totale <= Math.min(5, QUANTE[k]) ? `<span class="conteggio">${totale}</span>` : `<label class="menu-n"><span class="sr">Quante voci mostrare</span>
  <select data-cambia="oggi-n" data-k="${k}">${[...new Set([QUANTE[k], ...SCELTE_N])].sort((a, b) => (a || 1e9) - (b || 1e9)).filter((n) => n === 0 || n < totale || n === quante(k))
    .map((n) => `<option value="${n}"${n === quante(k) ? " selected" : ""}>${n ? `${Math.min(n, totale)} di ${totale}` : `Tutte (${totale})`}</option>`).join("")}</select></label>`);

// Risultati del calcio (live.json), con i campionati scelti nel filtro.
function risultatiLive() {
  const scelti = new Set(state.legheSel);
  return filtraPerLega(ordinaLive(state.live).map((p) => ({ ...p, lega: legaDi(state.leghe, { quando: p.quando, evento: p.partita }) })), scelti);
}
const notaLive = () => `Calcio, aggiornati alle ${esc(state.live.ora)}.${state.live.vecchio ? " Alcuni sono fermi: accanto c'è l'ora dell'ultimo dato." : ""}`;
const refDi = (p) => [...state.partiteTutte, ...state.partiteGia].find((x) => x.sport === "Calcio" && x.partita === p.partita && x.giorno === p.quando.slice(0, 10))?.ref;
const rigaLive = (p) => { const ref = refDi(p), viva = vivaDi({ ...p, sport: "calcio" }); return `<li>${loghi({ ...p, sport: "calcio" })}<span>${ref ? linkPartita(ref, p.partita) : `<b class="live-nome">${esc(p.partita)}</b>`}<small>${esc(p.quando.slice(11, 16))}${p.lega ? ` · ${esc(nomeLega(p.lega))}` : ""}</small></span>${viva ? liveHtml(viva) : ""}</li>`; };

// In grande la prima scelta della classifica dei consigli.
function copertina(r) {
  if (!r) return "";
  const sport = CODICI[String(r.sport).toLowerCase()] || "calcio", dentro = inMultipla(r), [c, o] = r.partita.split(" - ");
  return `<section class="copertina" aria-label="Il primo consiglio"><img src="img/scena-${sport}.webp" alt=""><div>${loghi(r)}
    <h3>${o ? `${esc(c)} <i>contro</i> ${esc(o)}` : esc(r.partita)}</h3><p>${esc(nomeLega(r.lega))} · ${quandoLive(r)}</p>
    <dl><div><dt>${esc(r.mercato)}</dt><dd>${esc(r.selezione)}</dd></div><div><dt>Probabilità</dt><dd>${fmtPct(r.prob)}</dd></div><div><dt>Quota</dt><dd>${quotaOEqua(r)}</dd></div></dl>
    <div class="azioni"><button type="button" class="primario" data-az="copertina" data-k="${reg(r)}" aria-pressed="${dentro}">${dentro ? "Togli dalla multipla" : "Aggiungi alla multipla"}</button>${r.ref ? `<button type="button" data-az="partita" data-ref="${esc(r.ref)}">Apri la partita</button>` : ""}</div></div></section>`;
}
azioni.copertina = (d) => cambi.gamba(d);
// Gli altri sport con partite in programma: un tocco porta alle loro sezioni.
function altriSport(tranne, consigli) {
  const voci = SPORT_MENU.map(([k, nome]) => ({ k, nome, t: state.sections.find((s) => s.id === `tutte_${k}`)?.tutte || (k === "tennis" ? scelteTennis().filter((r) => r.che === "vince") : []) })).filter((x) => x.k !== tranne && x.t.length);
  return !voci.length ? "" : `<section class="blocco"><div class="blocco-testa"><h3>Negli altri sport</h3></div><div class="altri-sport">${voci.map(({ k, nome, t }) => {
    const n = consigli.filter((r) => CODICI[String(r.sport).toLowerCase()] === k).length;
    return `<button type="button" data-az="sport-tel" data-v="${k}"><img src="img/scena-${k}.webp" alt=""><span><b>${nome}</b>${plur(t.length, "partita", "partite")}${n ? `, ${plur(n, "consiglio", "consigli")}` : ""}<small>${esc(t[0].partita)}, ${quandoLive({ ...t[0], sport: k })}</small></span></button>`; }).join("")}</div></section>`;
}

export function renderOggi() {
  const box = $("v-oggi");
  if (!state.feed) {
    box.innerHTML = state.caricamento ? scheletro(8) : vuoto(state.cfg.token ? "Nessun dato dalla VM." : 'Per iniziare collega il repository in <button type="button" class="lk" data-az="impostazioni">Impostazioni</button>.');
    return;
  }
  const st = statoDati(state.feed), { pool } = state, s = attiva();
  const { consigli: tutti, contro, preferiti: pref, prossime, inCorso: iniziate } = elenchiOggi();
  // calcio: i risultati della VM, anche con «Senza in corso» acceso; in «In corso» restano le partite senza risultato
  const risultati = state.giornoOggi === "domani" ? [] : risultatiLive(), live = iniziate.filter((p) => !vivaDi(p)), inCorso = iniziate.filter((p) => (vivaDi(p)?.fase ?? "gioco") === "gioco");
  const iniziati = state.giornoOggi === "domani" ? [] : elenchi({ pool: state.poolGia, partite: [], pref: state.pref, strategia: s }).consigli;
  const seguite = daSeguireOggi();
  if (state.bollino && !BOLLINI[state.bollino]) state.bollino = "";
  const scelti = conBollino(tutti, state.bollino), cons = taglia("consigli", scelti);
  const nb = (k) => conBollino(tutti, k).length;
  const filtri = `<div class="chips filtri-bollini" role="group" aria-label="Mostra solo">${[["", "Tutti", tutti.length], ...Object.entries(BOLLINI).map(([k, t]) => [k, t, nb(k)])]
    .map(([k, t, n]) => `<button type="button" class="chip ${state.bollino === k ? "on" : ""}${n || state.bollino === k ? "" : " zero"}" aria-pressed="${state.bollino === k}" data-az="bollino" data-k="${k}">${esc(t)} <small>${n}</small></button>`).join("")}</div>`;
  const riga = (p) => `<li>${loghi(p)}<span><b>${esc(fmtQuando(p.quando).slice(-5))}</b> ${linkPartita(p.ref, p.partita)}<small>${nomeGiorno(p.giorno)} · ${esc(nomeLega(p.lega))}</small></span>${(() => { const r = dellaVm(p.scelte) || p.scelte[0]; return `<span class="pick">${esc(r.selezione)} <small>${fmtPct(r.prob)}</small></span>`; })()}</li>`;
  const elenco = (l) => `<ul class="elenco">${l.map(riga).join("")}</ul>`;
  const conta = lista().filter((x) => x.righe.length && !eTennis(x.id)); // il tennis non entra nelle scelte
  const oggiNome = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  if (!(state.giornoOggi in GIORNI)) state.giornoOggi = "";
  const giorni = `<div class="chips giorni" role="group" aria-label="Partite di">${Object.entries(GIORNI)
    .map(([k, t]) => `<button type="button" class="chip ${state.giornoOggi === k ? "on" : ""}" aria-pressed="${state.giornoOggi === k}" data-az="giorno-oggi" data-k="${k}">${esc(t).replace(" i giorni", '<span class="lungo"> i giorni</span>')}</button>`).join("")}</div>`;
  box.innerHTML = `<div class="intestazione"><h2>Oggi</h2><span class="conteggio">${esc(oggiNome)}</span><span class="grow"></span>${giorni}${chipInCorso(state.giornoOggi === "domani" ? 0 : state.nInCorsoViste)}
      <button type="button" class="no-tel" data-az="oggi-csv" title="Scarica tutti gli elenchi di Oggi, anche le voci oltre il numero mostrato">Esporta CSV</button></div>
    ${copertina(tutti[0])}
    <p class="sommario ${st.vecchio ? "allerta" : ""}"><span><b>${prossime.length}</b> partite da giocare</span>${inCorso.length ? `<span><b>${inCorso.length}</b> in corso</span>` : ""}${risultati.length ? `<button type="button" class="lk" data-az="vai-risultati">Risultati di oggi (${risultati.length})</button>` : ""}<span><b>${tutti.length}</b> consigli</span><span><b>${contro.length}</b> in contrasto</span>${seguite ? `<button type="button" class="lk" data-az="vista" data-v="live">Le tue partite in diretta (${seguite})</button>` : ""}
      <span class="sommario-dati">${st.vecchio ? `${ico("attenzione")} ${esc(st.testo)} · ` : ""}${plur(pool.length, "scelta", "scelte")} da ${plur(conta.length, "sezione", "sezioni")}</span></p>
    ${barra()}
    <div class="oggi-griglia"><div>${blocco("La classifica dei consigli", `Una scelta per partita, in ordine di ${ORDINI[s.ordine].toLowerCase()}. I bollini dicono perché è lì, «Storico» come è andato il modello in quella fascia (sul telefono, toccando la partita). Sono stime dei modelli.`,
      `${filtri}${cons.length ? `${tabellaConsigli(cons)}<div class="schede oggi-schede">${cons.map((r, i) => cardScelta(r, "", true, i + 1)).join("")}</div>` : vuoto(tutti.length ? "Nessun consiglio con questo bollino." : 'Nessuna scelta rispetta la strategia. <button type="button" class="lk" data-az="strat-apri">Cambia i criteri</button>')}`, "consigli", menuN("consigli", scelti.length))}${iniziati.length ? blocco("Come vanno i consigli di oggi", "I consigli sulle partite già iniziate, con il risultato. «Per ora» vuol dire se finisse adesso.", `${contoHtml(iniziati)}${tabellaConsigli(taglia("andati", iniziati))}<div class="schede oggi-schede">${taglia("andati", iniziati).map((r) => cardScelta(r)).join("")}</div>`, "andati", menuN("andati", iniziati.length)) : ""}${altriSport(tutti[0] ? CODICI[String(tutti[0].sport).toLowerCase()] : "", tutti)}</div>
    <div class="oggi-lato">${risultati.length ? blocco("Risultati di oggi", notaLive(), `<ul class="elenco el-live">${taglia("live", risultati).map(rigaLive).join("")}</ul>`, "calcio", menuN("live", risultati.length)) : ""}
      ${live.length ? blocco("In corso", "Restano qui per 2 ore dall'inizio.", elenco(taglia("inCorso", live)), "", menuN("inCorso", live.length)) : ""}
      ${blocco("Il tabellino di oggi", "", prossime.length ? elenco(taglia("prossime", prossime)) : vuoto(state.giornoOggi === "domani" ? "Nessuna partita domani nei dati della VM." : "Nessuna partita ancora da giocare."), "", menuN("prossime", prossime.length))}
      ${pref.length ? blocco("I tuoi preferiti", "", elenco(taglia("preferiti", pref)), "", menuN("preferiti", pref.length)) : ""}
      ${contro.length ? blocco("Scelte che si contraddicono", "Sulla stessa partita due scelte, entrambe date almeno al 50%, non possono vincere insieme.", `<ul class="elenco">${taglia("contro", contro).map((p) => `<li><span>${linkPartita(p.ref, p.partita)}<small>${quandoHtml(p.quando)}</small></span><span class="contr-t">${esc([...new Set(p.scelte.filter((r) => r.contrasti.length).map((r) => r.selezione))].join(" / "))}</span></li>`).join("")}</ul>`, "", menuN("contro", contro.length)) : ""}</div></div>`;
}

azioni["oggi-csv"] = () => {
  const { colonne, righe } = esportaOggi(elenchiOggi(), attiva().nome);
  scarica(`oggi_${isoGiorno(new Date())}.csv`, csvExcel(colonne, righe), "text/csv;charset=utf-8");
};
azioni["vai-risultati"] = () => document.querySelector(".el-live")?.closest("section").scrollIntoView({ block: "center" });
azioni["giorno-oggi"] = (d) => { state.giornoOggi = d.k || ""; save("pronos.giorno", state.giornoOggi); renderOggi(); };
azioni.bollino = (d) => { state.bollino = state.bollino === d.k ? "" : d.k; save("pronos.bollino", state.bollino); renderOggi(); };
cambi["oggi-n"] = (d, el) => { state.oggiN = { ...state.oggiN, [d.k]: Number(el.value) }; save("pronos.oggi", state.oggiN); renderOggi(); };

// --- scheda della partita -----------------------------------------------------------------------
let aperta = null;
// Classifica completa in un popup sopra la scheda: chiudendolo si torna alla partita.
let legheAperte = [];
// Larghezze fisse: tutta la tabella, forma compresa, sta nel popup. Sul telefono la forma va sotto il nome.
const LARGHE_CLA = { Pos: 38, Squadra: null, "Set V": 46, "Set P": 46, Casa: 46, Fuori: 46, PF: 50, PS: 50, Diff: 46, "% V": 46, Gol: 54, Forma: 128 };
function tabellaLega({ lega, sport }, evidenzia) {
  const tel = telefono();
  const calcio = sport === "calcio";
  // i punti subito dopo il nome, cosi' sul telefono si vedono senza scorrere
  const cols = calcio ? ["Pos", "Squadra", "Pt", "G", "V", "N", "P", "Gol", "Diff", "Forma"]
    : ["Pos", "Squadra", ...lega.colonne.filter((c) => c === "Pt"), ...lega.colonne.filter((c) => !["Pos", "Squadra", "Pt"].includes(c))];
  if (tel) cols.splice(cols.indexOf("Forma"), 1);
  const cella = (r, c) => {
    if (calcio) return { Pos: r.pos, Squadra: r.squadra, G: r.g, V: r.v, N: r.n, P: r.p, Gol: `${r.gf}:${r.gs}`, Diff: r.gf - r.gs > 0 ? `+${r.gf - r.gs}` : r.gf - r.gs, Pt: r.pt, Forma: r.forma }[c];
    return r[lega.colonne.indexOf(c)];
  };
  const num = (c) => !["Squadra", "Forma", "Casa", "Fuori"].includes(c);
  const td = (r, c) => {
    const v = cella(r, c) ?? "";
    if (c === "Forma") return `<td>${formaHtml(v)}</td>`;
    if (c === "Pos") return `<td class="num"><b class="pos-n">${esc(v)}</b></td>`;
    if (c === "Squadra") return `<td class="sq">${nomeConLogo(sport, v, lega.lega)}${tel ? `<span class="cl-ftel">${formaHtml(cella(r, "Forma"))}</span>` : ""}</td>`;
    return `<td class="${num(c) ? "num" : ""}${c === "Pt" ? " pt" : ""}">${v === "" ? "–" : esc(v)}</td>`;
  };
  return `<div class="tabella-box"><table class="griglia cla-tab">${colonneFisse(cols.map((c) => (c in LARGHE_CLA ? LARGHE_CLA[c] : 34)))}<thead><tr>${cols.map((c) => `<th class="${num(c) ? "num" : ""}">${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${lega.righe.map((r) => `<tr class="${evidenzia.includes(r) ? "evid" : ""}">${cols.map((c) => td(r, c)).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function apriClassifica(i) {
  const g = legheAperte[i];
  if (!g) return;
  const dl = $("dlg-classifica");
  $("cla-corpo").innerHTML = `<div class="s">Classifica</div><h3 id="cla-titolo">${esc(legaClassifica(g.lega))}${g.lega.paese ? ` <small>${esc(g.lega.paese)}</small>` : ""}</h3>
    <p class="aiuto">In evidenza ${esc(g.squadre.join(" e "))}. Chiudi per tornare alla partita.</p>${tabellaLega(g, g.righe)}`;
  if (!dl.open) dl.showModal();
  $("cla-corpo").scrollTop = 0;
  dl.querySelector("tr.evid")?.scrollIntoView({ block: "center" });
}
azioni["partita-classifica"] = (d) => apriClassifica(Number(d.i));

// Come e' andato negli ultimi 30 giorni il mercato di una scelta calcolata dall'app (progetto "mercati" della VM).
function storicoMercato(r) {
  const x = perMercato(state.pron, "30").find((m) => m.mercato.toLowerCase() === String(r.mercato).toLowerCase());
  if (!x?.chiusi) return '<div class="fiducia">Storico: esiti in arrivo dopo le prime partite</div>';
  const basso = x.chiusi >= 20 && x.pct < x.previsti - 5;
  return `<div class="fiducia ${basso ? "neg" : ""}" title="Scelte di questo mercato chiuse negli ultimi 30 giorni: previsto ${fmtN(x.previsti, 1)}%, centrati ${fmtN(x.pct, 1)}%">Storico ${esc(x.mercato)}: centrati ${fmtPct(x.pct)} su ${x.chiusi} (previsti ${fmtPct(x.previsti)})${x.chiusi < 20 ? " · pochi dati" : basso ? " · sotto il previsto" : ""}</div>`;
}

const SPORT_TUTTE = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo" };

// La partita aperta: quella del pool o, se non ha pronostici, la riga di "Tutte le partite".
function partitaAperta() {
  const p = state.partiteTutte.find((x) => x.ref === aperta) || state.partiteGia.find((x) => x.ref === aperta);
  if (p) return p;
  const t = datiTutte(aperta);
  return t && { ref: aperta, partita: t.r.partita, lega: t.r.lega, sport: SPORT_TUTTE[t.sport], quando: t.r.quando, giorno: t.r.giorno, scelte: [] };
}

// NBA: tutta la squadra, prima del commento, con i dati delle cartoline Telegram: medie della stagione e punti nelle ultime 5, colorati da
// 2 punti di scarto dalla media. Chi gioca, chi e' in dubbio e chi e' fuori lo ricontrolla la VM ogni 10 minuti (giocatori_nba.json).
const RUOLI = { Q: "Quintetto", P: "Panchina", F: "Fuori" }, SCARTO_U5 = 2;
function tabellaGiocatori(squadra, l) {
  const n = (v) => (v === null ? "–" : fmtN(v, 1)), breve = (x) => x.replace(/^(\p{L})\S* (?=\S)/u, "$1. ");
  const u5 = (g) => { const d = g.u5 === null ? 0 : Math.round(10 * (g.u5 - g.punti)) / 10, su = d >= SCARTO_U5, giu = d <= -SCARTO_U5; return `<td class="${su ? "pos" : giu ? "neg" : ""}">${su ? '<i aria-hidden="true">▲</i>' : giu ? '<i aria-hidden="true">▼</i>' : ""}${n(g.u5)}</td>`; };
  const riga = (g) => `<tr><th scope="row" title="${esc(g.nome)}">${esc(breve(g.nome))}${g.ruolo !== "F" && g.stato ? " <small>in dubbio</small>" : ""}</th><td>${n(g.punti)}</td><td>${n(g.rimbalzi)}</td><td>${n(g.assist)}</td>${u5(g)}</tr>`;
  return `<table class="stat gioc"><caption>${divisaNba(squadra)}<span>${esc(squadra)}</span></caption><thead><tr><th><span class="sr">Giocatore</span></th><th scope="col">Punti</th><th scope="col">Rimb.</th><th scope="col">Assist</th><th scope="col">Ult. 5</th></tr></thead>
    ${Object.entries(RUOLI).map(([k, t]) => [k, t, l.filter((g) => g.ruolo === k)]).filter((x) => x[2].length).map(([k, t, g]) => `<tbody class="g-${k}"><tr class="g-tit"><th colspan="5" scope="rowgroup">${t}</th></tr>${g.map(riga).join("")}</tbody>`).join("")}</table>`;
}
function giocatoriHtml(p) {
  if (CODICI[String(p.sport).toLowerCase()] !== "basket") return "";
  const [casa, osp] = p.partita.split(" - ").map((x) => x.trim()), f = trovaForma(state.nba, "basket", p.quando, casa, osp);
  const lati = [[casa, f?.casa.giocatori], [osp, f?.osp.giocatori]].filter(([, l]) => l?.length);
  return !lati.length ? "" : `<h4>I giocatori</h4><div class="giocatori">${lati.map(([s, l]) => tabellaGiocatori(s, l)).join("")}</div>
    <p class="aiuto"><b>Presenze controllate ${esc(fmtQuando(state.nba.aggiornato))}.</b> La VM le ricontrolla ogni 10 minuti fino all'inizio della partita. Medie a partita di questa stagione. «Ult. 5» sono i punti nelle ultime 5 partite giocate: ▲ almeno 2 sopra la media, ▼ almeno 2 sotto. Il quintetto è quello più usato nelle ultime 5 fra chi è disponibile, non quello ufficiale.</p>`;
}

// Il commento e il consiglio, sotto il meteo.
function commentoHtml(p, tt) {
  const sport = CODICI[String(p.sport).toLowerCase()], [casa, osp] = p.partita.split(" - ").map((x) => x.trim()), r = tt?.r;
  const c = commento({ sport, partita: p.partita, cl: { c: rigaClassifica(p, casa), o: osp ? rigaClassifica(p, osp) : null }, v: r?.v, scarto: r?.extra?.["Scarto previsto"], meteo: r?.meteo,
    forma: conPresenze(trovaForma(state.feed?.sezioni?.forma, sport, p.quando, casa, osp), sport === "basket" ? trovaForma(state.nba, sport, p.quando, casa, osp) : null), scelte: p.scelte.length ? p.scelte : [(r?.vinc || r?.pron)?.scelta].filter(Boolean), strategia: attiva() });
  if (!c) return "";
  const k = c.consiglio, dati = (s) => `${fmtPct(s.prob)}, quota ${quotaOEqua(s)}`;
  const voce = (et, x, cls = "") => `<label class="cm-voce ${cls}">${spunta(x.scelta)}<span><span class="et">${et}</span><b class="pick">${esc(x.nome)}</b> <span class="cm-q">${dati(x.scelta)}</span>${x.nota ? `<small>${esc(x.nota)}${x.tipo === "strategia" ? ` Rispetta la tua strategia «${esc(attiva().nome)}».` : ""}</small>` : ""}</span></label>`;
  return `<h4>Il commento</h4><div class="commento">${!k ? "" : k.tipo === "debole" ? `<p class="cm-no"><b>Nessun consiglio:</b> la scelta più probabile, ${esc(k.nome)}, arriva solo al ${fmtPct(k.scelta.prob)}.</p>` : voce("Consiglio", k, "primo")}${c.rischiosa ? voce("Più rischioso", c.rischiosa) : ""}
    ${c.gruppi.map((g) => `<p><b class="cm-tit">${esc(g.titolo)}</b>${esc(g.frasi.join(" "))}</p>`).join("")}${c.misure ? `<p class="aiuto">${esc(c.misure)}</p>` : ""}</div>`;
}

// Il grafico del profilo: due poligoni su 8 raggi, dal centro (ultima del campionato) al bordo (prima); il cerchio tratteggiato e' la meta'.
// Cerchi pieni = casa, rombi = ospite: si distinguono anche senza i colori. Nello stesso punto il rombo e' piu' grande e spunta da sotto.
function profiloHtml(righe, casa, osp, totale) {
  const X = 190, Y = 158, R = 98, punto = (i, q) => { const a = (Math.PI / 4) * i - Math.PI / 2, d = (R * q) / 100; return [X + d * Math.cos(a), Y + d * Math.sin(a)]; };
  const n = (v) => v.toFixed(1), giro = (f) => righe.map((r, i) => punto(i, f(r)).map(n).join(",")).join(" ");
  const segno = (k, x, y, m) => (k === "casa" ? `<circle cx="${n(x)}" cy="${n(y)}" r="${m}"/>` : `<path d="M${n(x)} ${n(y - m - 1)}l${m + 1} ${m + 1}l-${m + 1} ${m + 1}l-${m + 1} -${m + 1}z"/>`);
  const serie = (k, p, nome) => `<g class="pf-${k}"><polygon points="${giro((r) => r[p])}"/>${righe.map((r, i) => `<g class="pf-p"><title>${esc(`${nome}, ${r.voce.toLowerCase()}: ${r[k]}. ${r[p] === 100 ? "Il migliore del campionato" : r[p] === 0 ? "Il peggiore del campionato" : `Posizione nel campionato: ${r[p]} su 100`}`)}</title><circle class="pf-tocco" cx="${n(punto(i, r[p])[0])}" cy="${n(punto(i, r[p])[1])}" r="11"/>${segno(k, ...punto(i, r[p]), k === "osp" && r.pCasa === r.pOsp ? 7 : 4)}</g>`).join("")}</g>`;
  const etichetta = (r, i) => {
    const [x, y] = punto(i, 114), lato = [0, 4].includes(i) ? "middle" : i < 4 ? "start" : "end", dy = i === 0 ? -14 : i === 4 ? 10 : -2;
    return `<text x="${n(x)}" y="${n(y + dy)}" text-anchor="${lato}">${r.voce}<tspan class="pf-v" x="${n(x)}" dy="15"><tspan class="pf-t1">●</tspan> ${r.casa}  <tspan class="pf-t2">◆</tspan> ${r.osp}</tspan></text>`;
  };
  return `<figure class="profilo"><figcaption><b class="pf-tit">${totale ? "Tutte le partite" : "In casa e fuori"}</b><span><i class="pf-t1">●</i> <b>${esc(casa)}</b>${totale ? "" : " in casa"}</span><span><i class="pf-t2">◆</i> <b>${esc(osp)}</b>${totale ? "" : " fuori"}</span></figcaption>
    <svg viewBox="0 0 380 316" role="img" aria-label="${esc(`Profilo delle due squadre ${totale ? "in tutte le partite" : "in casa e fuori"} rispetto al campionato. I valori: ${righe.map((r) => `${r.voce} ${r.casa} e ${r.osp}`).join("; ")}`)}">
      ${[25, 75, 100].map((q) => `<polygon class="pf-rete" points="${giro(() => q)}"/>`).join("")}${righe.map((r, i) => `<line class="pf-rete" x1="${X}" y1="${Y}" x2="${n(punto(i, 100)[0])}" y2="${n(punto(i, 100)[1])}"/>`).join("")}
      <circle class="pf-meta" cx="${X}" cy="${Y}" r="${R / 2}"/>${serie("osp", "pOsp", osp)}${serie("casa", "pCasa", casa)}${righe.map(etichetta).join("")}</svg></figure>`;
}

// Le statistiche della stagione (calcio), dopo il commento. I corner vengono dalla sezione Corner, se ha la partita con gli stessi nomi.
const notaProfilo = (nuovo) => `<p class="aiuto">Più la punta è verso l'esterno, meglio sta la squadra nel suo campionato; il cerchio tratteggiato è la metà. ${nuovo ? "Due valori uguali stanno sullo stesso punto. " : ""}Attacco e difesa: gol fatti e subiti a partita. Ultime 8: punti a partita nelle ultime 8 (nel primo grafico in casa, o fuori).</p>`;
function statisticheHtml(p) {
  if (CODICI[String(p.sport).toLowerCase()] !== "calcio") return "";
  const [casa, osp] = p.partita.split(" - ").map((x) => x.trim()), z = state.feed?.sezioni?.calcio_corner, c = z?.colonne || [], di = (r, k) => String(r[c.indexOf(k)] ?? "");
  const r = (z?.righe || []).find((x) => di(x, "home") === casa && di(x, "away") === osp && di(x, "date").slice(0, 10) === String(p.quando).slice(0, 10)), v = r ? CORNER_SQUADRE.map((k) => di(r, k)) : [];
  const f = trovaForma(state.feed?.sezioni?.forma, "calcio", p.quando, casa, osp), pr = profilo(f), tot = profilo(f, true);
  const s = statistiche(f, v.length && v.every(Boolean) ? { casa: v.slice(0, 2), osp: v.slice(2) } : null);
  if (!s) return "";
  return `<h4>Statistiche</h4>${pr || tot ? `<div class="profili">${pr ? profiloHtml(pr, casa, osp, false) : ""}${tot ? profiloHtml(tot, casa, osp, true) : ""}</div>${notaProfilo(tot)}` : ""}<table class="stat"><thead><tr><th></th><th scope="col">${esc(casa)}<small>in casa, ${s.casa} partite</small></th><th scope="col">${esc(osp)}<small>fuori, ${s.osp} partite</small></th><th scope="col">Media<small>campionato</small></th></tr></thead>
    <tbody>${s.righe.map((x) => `<tr><th scope="row">${esc(x.voce)}</th><td>${x.casa}</td><td>${x.osp}</td><td class="muted">${x.lega || "–"}</td></tr>`).join("")}</tbody></table>
    <p class="aiuto">Partite di campionato di questa stagione. Dove la media ha due numeri, il primo è di chi gioca in casa. I punti nelle ultime 8 e i corner (ultime 15) contano le partite in casa e fuori. Non cambiano i pronostici.</p>`;
}

export function renderPartita() {
  const d = $("dlg-partita");
  if (!aperta) return;
  const p = partitaAperta();
  if (!p) { $("par-corpo").innerHTML = vuoto("Questa partita non è più tra i pronostici."); return; }
  const [casa, osp] = p.partita.split(" - ").map((x) => x.trim()), r0 = p.scelte[0], tt = datiTutte(p.ref);
  const stella = (tipo, v) => { const on = ha(state.pref, tipo, v); return `<button type="button" class="stella ${on ? "on" : ""}" data-az="preferito" data-t="${tipo}" data-v="${esc(v)}" aria-pressed="${on}" aria-label="${esc(`Preferito: ${v}`)}">${ico("stella")}</button>`; };
  const sq = (t) => {
    const c = rigaClassifica(p, t), f = formatCell("Form", c?.forma || "").text;
    // una riga per ogni dato: nome, posizione, casa/fuori, ultime 5 (niente si accavalla anche con nomi lunghi o testo grande)
    return `<div class="squadra-box"><h4>${logoSquadra(p.sport, t, p.lega)}<span>${esc(t)}</span> ${stella("squadre", t)}</h4>${c ? `<div class="sq-pos"><b class="pos-n ${c.pos <= 4 ? "alta" : ""}">${c.pos}ª</b> <span>${esc(c.testo)}</span></div>${c.casa ? `<div class="s">Casa ${esc(c.casa)} · Fuori ${esc(c.fuori)}</div>` : ""}${f ? `<div class="sq-forma"><span class="s">Ultime ${f.length}</span><span class="forma-box">${[...f].map((x) => `<span class="f f-${x}">${x}</span>`).join("")}</span></div>` : ""}` : '<div class="s">Classifica non disponibile</div>'}</div>`;
  };
  // le classifiche delle due squadre (una sola se giocano nello stesso campionato)
  legheAperte = [];
  for (const [t, c] of [[casa, rigaClassifica(p, casa)], [osp, osp ? rigaClassifica(p, osp) : null]]) {
    if (!c) continue;
    const g = legheAperte.find((x) => x.lega === c.lega);
    if (g) { g.righe.push(c.riga); g.squadre.push(t); } else legheAperte.push({ lega: c.lega, sport: c.sport, righe: [c.riga], squadre: [t] });
  }
  const bottoniCl = legheAperte.length ? `<div class="riga cla-apri">${legheAperte.map((g, i) => `<button type="button" data-az="partita-classifica" data-i="${i}">${ico("classifiche")} Classifica${legheAperte.length > 1 ? ` ${esc(legaClassifica(g.lega))}` : ""}</button>`).join("")}</div>` : "";
  const met = r0 ? METRICHE.filter((x) => r0[`m_${x.k}`] !== null && r0[`m_${x.k}`] !== undefined) : [];
  const numeri = tt?.numeri || (met.length ? `<div class="numeri">${met.map((x) => `<div title="${esc(x.titolo)}"><span>${esc(x.etichetta)}</span><b>${fmtN(r0[`m_${x.k}`], x.dec)}</b></div>`).join("")}</div>` : "");
  // i pronostici raggruppati per mercato; ogni scelta con fonti, bollini e come e' andato il modello in quella fascia
  const gruppi = new Map();
  for (const r of p.scelte) gruppi.set(r.mercato || "Altro", [...(gruppi.get(r.mercato || "Altro") || []), r]);
  const ordinati = [...gruppi.entries()].sort((a, b) => posMercato(a[0]) - posMercato(b[0]));
  const scelta = (r) => `<article class="sc"><label class="sc-chk">${spunta(r)}</label><div class="sc-c"><div class="sc-s"><span><b class="pick">${esc(r.selezione)}</b>${segni(r)}${vaHtml(r)}</span><span class="sc-n"><b>${fmtPct(r.prob)}</b><span class="q">${quotaOEqua(r)}</span>${r.valore !== null && r.valore !== undefined ? `<span class="${clsV(r.valore)}" title="Valore">${fmtV(r.valore)}</span>` : ""}</span></div>
      <div class="s">${esc(r.fonti.join(" · "))}${r.equa ? ` · quota equa ${fmtQuota(r.equa)}` : ""}${r.contrasti?.length ? ` · <span class="contr-t">in contrasto con ${esc(r.contrasti.join(", "))}</span>` : ""}</div>${bolliniHtml(r)}${r.fonti.every((f) => FONTI_SENZA_STORICO.has(f)) ? storicoMercato(r) : fiducia(r)}</div></article>`;
  const mercati = ordinati.map(([m, l]) => `<section class="mercato"><h5>${esc(m)} <small>${l.length}</small></h5><div class="schede">${l.map(scelta).join("")}</div></section>`).join("");
  const dati = righeDellaPartita(p.ref);
  $("par-corpo").innerHTML = `<div class="s">${ICONE[p.sport] || ""} ${quandoLive(p)} · ${esc(nomeLega(p.lega))} ${stella("leghe", p.lega)}</div><h3 id="par-titolo">${esc(p.partita)}</h3>
    <div class="squadre">${sq(casa)}${osp ? sq(osp) : ""}</div>${bottoniCl}
    ${tt?.meteo ? `<h4>Meteo previsto</h4>${tt.meteo}` : ""}
    ${giocatoriHtml(p)}
    ${commentoHtml(p, tt)}
    ${statisticheHtml(p)}
    ${numeri ? `<h4>I numeri del modello</h4>${numeri}` : ""}
    ${tt?.pron ? `<h4>Il pronostico di «Tutte le partite»</h4><div class="par-tutte">${tt.pron}</div>` : ""}
    <h4>Mercati <small>${plur(p.scelte.length, "scelta", "scelte")}</small></h4>${mercati || vuoto("Nessun pronostico delle sezioni su questa partita.")}
    ${dati.length ? `<h4>I dati delle sezioni</h4>${dati.map((x) => `<details class="altro"><summary>${esc(x.titolo)}</summary>${x.html}</details>`).join("")}` : ""}
    <button type="button" data-az="partita-analisi">Chiedi una nuova analisi alla VM</button>`;
  if (!d.open) { d.showModal(); $("par-corpo").scrollTop = 0; }
}
azioni.partita = (d) => { aperta = d.ref; renderPartita(); };
azioni["partita-analisi"] = () => {
  const p = partitaAperta();
  if (p) inviaRichiesta({ Basket: "basket", Pallavolo: "volley" }[p.sport] || "calcio", p.partita.split(" - ")[0]);
};
azioni.preferito = (d) => {
  state.pref = commuta(state.pref, d.t, d.v);
  save("pronos.preferiti", state.pref);
  for (const r of state.poolTutto) r.pref = inPreferiti(state.pref, r);
  disegna.tutto();
};
$("dlg-partita").addEventListener("close", () => { aperta = null; if ($("dlg-classifica").open) $("dlg-classifica").close(); });

// --- Storico -----------------------------------------------------------------------------------
export function renderStorico() {
  const box = $("v-storico");
  const doc = state.storico;
  if (!doc) {
    box.innerHTML = `<div class="intestazione"><h2>Storico</h2></div>${!state.cfg.token ? vuoto('Per iniziare collega il repository in <button type="button" class="lk" data-az="impostazioni">Impostazioni</button>.')
      : state.storicoErrore ? vuoto(`Lo storico non si è caricato. ${esc(state.storicoErrore)} <button type="button" class="lk" data-az="storico-riprova">Riprova</button>`)
        : `<p class="aiuto" role="status">Carico lo storico completo…</p>${scheletro()}`}`;
    return;
  }
  // il tennis ha il suo file, con sei mesi; le fasce e gli ultimi guardano un mese come per gli altri. Nella strategia non c'e', perche' e' in prova
  const col = conTennis(doc, state.tennis), mese = conTennis(doc, state.tennis, { da: isoGiorno(new Date(Date.now() - 30 * 864e5)) });
  const righe = rendimento(doc, state.periodo), f = fasce(mese), mie = conEsiti(state.salvate, state.indiceEsiti), m = riepilogoMie(mie), u = ultimi(mese);
  const poco = (n) => (n < 20 ? ' <small title="Pochi pronostici: il dato è poco affidabile">pochi dati</small>' : "");
  box.innerHTML = `<div class="intestazione"><h2>Storico</h2><div class="chips">${PERIODI.map(([k, t]) => `<button type="button" class="chip ${state.periodo === k ? "on" : ""}" data-az="periodo" data-v="${k}">${t}</button>`).join("")}</div></div>
    ${(() => { const s = attiva(), x = simula(doc, (r) => passa(r, s)); return `<section class="blocco evidenza"><h3>Con la strategia «${esc(s.nome)}»</h3>
      <p class="aiuto">Come sarebbe andata sui pronostici singoli già chiusi pubblicati dalla VM (circa gli ultimi 30 giorni), puntando 1 unità su ciascuno.${s.consensoMin > 1 ? " L'accordo tra sezioni nello storico non c'è: questo criterio non è applicato." : ""} Non garantisce i risultati futuri.</p>
      ${x.chiusi ? `<div class="riquadri"><div class="riquadro"><span>Pronostici</span><b>${x.pronostici}</b><small>${plur(x.chiusi, "chiuso", "chiusi")}${x.chiusi < 20 ? " · pochi dati" : ""}</small></div><div class="riquadro"><span>Centrati</span><b>${fmtPct(x.pct, 1)}</b><small>${x.centrati} su ${x.chiusi}</small></div><div class="riquadro"><span>Utile</span><b class="${clsV(x.utile)}">${x.utile >= 0 ? "+" : ""}${fmtN(x.utile)}</b><small>unità</small></div><div class="riquadro"><span>ROI</span><b class="${clsV(x.roi)}">${fmtV(x.roi)}</b></div></div>` : vuoto("Nessun pronostico chiuso rispetta questi criteri.")}
      <button type="button" class="lk" data-az="vista" data-v="oggi">Cambia strategia in Oggi</button></section>`; })()}
    ${pannelloTipi(poco, col)}
    ${bloccoRendimento()}
    <section class="blocco"><h3>Rendimento dei pronostici</h3><p class="aiuto">Calcolato dalla VM puntando 1 unità su ogni pronostico con quota. I risultati passati non garantiscono quelli futuri.</p>
    ${righe.length ? `<div class="tabella-box auto"><table class="griglia rendimento"><thead><tr><th>Progetto</th><th class="num">Chiusi</th><th class="num">Centrati</th><th class="num">Previsti</th><th class="num" title="In unità: 1 unità puntata su ogni pronostico">Utile</th><th class="num">ROI</th></tr></thead><tbody>${righe.map((r) => `<tr><td class="forte">${esc(r.nome)}${poco(r.chiusi)}</td><td class="num">${r.chiusi}</td><td class="num${r.pct !== null ? " barra" : ""}" style="--b:${r.pct ?? 0}%">${fmtPct(r.pct, 1)}</td><td class="num">${fmtPct(r.previsti, 1)}</td><td class="num ${clsV(r.profitto)}">${r.profitto === null ? "–" : `${r.profitto >= 0 ? "+" : ""}${fmtN(r.profitto)}`}</td><td class="num ${clsV(r.roi)}">${fmtV(r.roi)}</td></tr>`).join("")}</tbody></table></div>` : vuoto("Nessun rendimento per questo periodo.")}</section>
    <section class="blocco"><h3>Probabilità prevista e reale</h3><p class="aiuto">Pronostici singoli dei modelli della VM chiusi negli ultimi 30 giorni. Se «reale» è molto sotto «prevista», il modello è troppo ottimista in quella fascia.</p>
    ${f.length ? `<div class="tabella-box auto"><table class="griglia"><thead><tr><th>Fascia</th><th class="num">Pronostici</th><th class="num">Prevista</th><th class="num">Reale</th><th class="num">Differenza</th></tr></thead><tbody>${f.map((x) => { const diff = Math.round((x.reale - x.previsto) * 10) / 10; return `<tr><td class="forte">${x.da}–${x.a}%${poco(x.n)}</td><td class="num">${x.n}</td><td class="num">${fmtPct(x.previsto, 1)}</td><td class="num barra" style="--b:${x.reale}%">${fmtPct(x.reale, 1)}</td><td class="num ${clsV(diff)}">${diff >= 0 ? "+" : ""}${fmtN(diff, 1)} punti</td></tr>`; }).join("")}</tbody></table></div>` : vuoto("Nessun pronostico chiuso con probabilità.")}</section>
    <section class="blocco"><h3>Le mie bollette</h3><p class="aiuto">Conta tutte le bollette salvate, inviate o no a BankBet. L'esito è automatico quando la VM chiude lo stesso pronostico; altrimenti lo segni in <button type="button" class="lk" data-az="apri-pannello" data-v="salvate">Salvate</button>. Utile e ROI contano solo le bollette con puntata.</p>
    <div class="riquadri"><div class="riquadro"><span>Salvate</span><b>${m.salvate}</b><small>${plur(m.aperte, "aperta", "aperte")} · ${plur(m.inviate, "inviata", "inviate")} a BankBet</small></div><div class="riquadro"><span>Vinte</span><b>${m.vinte}</b><small>su ${m.chiuse} chiuse · ${plur(m.perse, "persa", "perse")}</small></div><div class="riquadro"><span>Utile</span><b class="${m.giocato ? clsV(m.utile) : ""}">${m.giocato ? fmtEuro(m.utile) : "–"}</b><small>giocati ${fmtEuro(m.giocato)}</small></div><div class="riquadro"><span>ROI</span><b class="${clsV(m.roi)}">${fmtV(m.roi)}</b></div></div></section>
    <section class="blocco"><h3>Ultimi pronostici chiusi</h3>${u.length ? `<ul class="elenco">${u.map((x) => `<li><span><b>${esc(x.evento)}</b><small>${esc(fmtQuando(x.quando || x.giorno))} · ${esc(x.progettoNome)}${x.risultato ? ` · ${esc(x.risultato)}` : ""}</small></span><span>${esc(x.scelte[0].selezione || "")} ${x.scelte[0].quota ? fmtQuota(x.scelte[0].quota) : ""} ${badgeEsito(x.scelte[0].esito)}</span></li>`).join("")}</ul>` : vuoto("Nessun pronostico chiuso.")}</section>`;
}
// Andamento per tipo di scommessa: tutti i progetti insieme, per sport e tipo; un clic apre gli esiti (Over 2.5, 1, ...).
const SPORT_TIPI = { Calcio: "Calcio", Basket: "Basket", Pallavolo: "Pallavolo", Tennis: "Tennis", Misto: "Bollette miste" };
const aperti = new Set();
function pannelloTipi(poco, doc) {
  const { righe, dal } = perTipo(doc, state.periodo);
  const utile = (x) => (x.profitto === null ? "–" : `${x.profitto >= 0 ? "+" : ""}${fmtN(x.profitto)}`);
  const tend = (x) => {
    const r = x.recenti;
    if (!r.chiusi) return "–";
    const d = x.pct === null || r.chiusi < 10 || r.chiusi === x.chiusi ? 0 : r.pct - x.pct;
    const freccia = d >= 5 ? ' <span class="pos" title="Meglio della media del periodo">▲</span>' : d <= -5 ? ' <span class="neg" title="Peggio della media del periodo">▼</span>' : "";
    return `${fmtPct(r.pct)}<small class="tp-n"> su ${r.chiusi}</small>${freccia}`;
  };
  // sul telefono le colonne Chiusi e Ultimi 7 gg non ci stanno: scendono in piccolo sotto il tipo e sotto i centrati
  const chiusiTel = (x) => `<small class="tel muted">${plur(x.chiusi, "chiuso", "chiusi")}</small>`;
  const celle = (x) => `<td class="num no-tel-col">${x.chiusi}</td><td class="num${x.pct !== null ? " barra" : ""}" style="--b:${x.pct ?? 0}%">${fmtPct(x.pct, 1)}${x.recenti.chiusi ? `<small class="tel muted">7 gg ${tend(x)}</small>` : ""}</td><td class="num">${fmtPct(x.previsti, 1)}</td><td class="num no-tel-col">${tend(x)}</td><td class="num ${clsV(x.profitto)}"${x.conQuota && x.conQuota < x.chiusi ? ` title="Su ${x.conQuota} giocate con quota"` : ""}>${utile(x)}</td><td class="num ${clsV(x.roi)}">${fmtV(x.roi)}</td>`;
  let sport = "";
  const corpo = righe.map((r) => {
    const k = `${r.sport}|${r.tipo}`, su = aperti.has(k), testa = r.sport !== sport ? `<tr class="tp-sport"><th colspan="7">${ICONE[r.sport] || ""} ${esc(SPORT_TIPI[r.sport] || r.sport)}</th></tr>` : "";
    sport = r.sport;
    const apri = r.esiti.length > 1 ? `<button type="button" class="tp-apri" data-az="tipo-apri" data-v="${esc(k)}" aria-expanded="${su}">${esc(r.tipo)}<small>${r.esiti.length} esiti ${su ? "▴" : "▾"}</small></button>` : esc(r.tipo);
    return `${testa}<tr title="Da: ${esc(r.fonti.join(", "))}"><td class="forte">${apri}${poco(r.chiusi)}${chiusiTel(r)}</td>${celle(r)}</tr>${su ? r.esiti.map((e) => `<tr class="tp-esito"><td>${esc(e.esito)}${poco(e.chiusi)}${chiusiTel(e)}</td>${celle(e)}</tr>`).join("") : ""}`;
  }).join("");
  return `<section class="blocco"><h3>Andamento per tipo di scommessa</h3><p class="aiuto">Tutti i pronostici chiusi di Betwin, BasketBet, VolleyBet, tennis, bollette miste, TotalCorner e mercati dell'app, insieme per sport e tipo. Tocca un tipo per vedere i singoli esiti (Over 2.5, 1, Goal...). Centrati su vinte e perse (i nulli non contano); utile e ROI solo sulle giocate con quota, 1 unità ciascuna.${dal ? ` Dati dal ${esc(fmtQuando(dal))}.` : ""}</p>
    ${righe.length ? `<div class="tabella-box auto"><table class="griglia tipi"><thead><tr><th>Tipo</th><th class="num no-tel-col">Chiusi</th><th class="num">Centrati</th><th class="num">Previsti</th><th class="num no-tel-col" title="Centrati negli ultimi 7 giorni; la freccia se si scostano di 5 punti o più dal periodo">Ultimi 7 gg</th><th class="num" title="In unità">Utile</th><th class="num">ROI</th></tr></thead><tbody>${corpo}</tbody></table></div>` : vuoto("Nessun pronostico chiuso in questo periodo.")}</section>`;
}
azioni["tipo-apri"] = (d) => { aperti.has(d.v) ? aperti.delete(d.v) : aperti.add(d.v); renderStorico(); };

azioni.periodo = (d) => { state.periodo = d.v; save("pronos.periodo", d.v); renderStorico(); };

