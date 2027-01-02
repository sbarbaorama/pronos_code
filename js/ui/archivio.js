// Archivio: i pronostici passati con il loro esito, partita per partita (tabella con una colonna per tipo) e tipo per tipo.
import { $, esc, repo, toast, state, azioni, cambi, scritture, save, load, vuoto, scheletro, fmtN, fmtPct, fmtQuando, nomeLega, plur, ICONE } from "./base.js";
import { archivio, conMesi, inFila, perTipologia, perEsito, nomeEsito, giorni, giornoIniziale, conta, cellaBasket, colonneViste, COLONNE } from "../archivio.js";
import { NOMI } from "../storico.js";
import { isoGiorno } from "../model.js";
import { conLive } from "../live.js";
import { messaggioErrore } from "../repo.js";
import { scriviCache, leggiCache } from "../cache.js";
import { badgeEsito } from "./multipla.js";
import { conTennis } from "../tennis.js";
import { cognome } from "../tennis/calc.js";
import { bloccoRendimento } from "./tennis.js";

const SPORT = ["Calcio", "Basket", "Pallavolo", "Tennis"], NOMI_SPORT = { Misto: "Bollette miste" };
const PERIODI = [["7", "7 giorni"], ["14", "14 giorni"], ["tutto", "30 giorni"]];
const ESITI = [["", "Finiti"], ["won", "Centrati"], ["lost", "Sbagliati"], ["aperti", "Da finire"]];
const PASSO = 100;
const vista = { modo: "partita", sport: "Calcio", tipo: "Calcio|1X2", periodo: "tutto", ...load("pronos.archivio", {}), giorno: "", q: "", aperte: new Set(), esito: "", sel: "", n: PASSO, arco: "" }; // arco: "" = gli ultimi 30 giorni, "2026-11" = un mese, "tutto" = tutti i mesi
// tipi tolti dalla tabella col menu «Colonne», sport per sport: {Calcio: ["Multigol"]}
const tolte = load("pronos.archiviocolonne", {}), tolteDi = () => tolte[vista.sport] || [];
const ricorda = () => save("pronos.archivio", { modo: vista.modo, sport: vista.sport, tipo: vista.tipo, periodo: vista.periodo });

// l'archivio si calcola una volta per ogni file letto (e per ogni giorno: le partite da domani in poi non ci sono)
// Il calcio di oggi si chiude gia' con i risultati live.
let fatto = { doc: null, tennis: null, finite: "", oggi: "", arco: "" };

// --- mesi passati: l'indice si legge aprendo l'Archivio, un mese solo quando si sceglie ---------------------
let mesi = [], indiceDi = null, letto = 0;
const file = new Map(); // mese -> {impronta, dati}
const nomeMese = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
const ridisegna = () => { if (state.vista === "archivio") renderArchivio(); };
async function leggiIndice() {
  const r = repo();
  if (!r.ready || (indiceDi === r && Date.now() - letto < 600000)) return;
  if (indiceDi !== r) { mesi = []; vista.arco = ""; file.clear(); }
  indiceDi = r; letto = Date.now();
  try {
    const nuovi = ((await r.getJson("storico/indice.json"))?.data.mesi || []).slice().reverse();
    if (r !== repo() || JSON.stringify(nuovi) === JSON.stringify(mesi)) return;
    mesi = nuovi;
    ridisegna();
  } catch { letto = 0; /* senza indice restano gli ultimi 30 giorni; si riprova alla prossima apertura */ }
}
// Un mese dal browser, se e' quello pubblicato ora, altrimenti da GitHub.
async function leggiMese(r, { mese, impronta }) {
  if (file.get(mese)?.impronta === impronta) return;
  let nota = await leggiCache(`storico-${mese}`);
  if (nota?.impronta !== impronta) {
    const f = await r.getJson(`storico/${mese}.json`);
    if (!f) throw new Error(`Il file di ${nomeMese(mese)} non c'è.`);
    nota = { impronta, dati: f.data };
    scriviCache(`storico-${mese}`, nota);
  }
  if (r === repo()) file.set(mese, nota);
}
const servono = (arco) => (arco === "tutto" ? mesi : mesi.filter((m) => m.mese === arco));
async function apriArco(arco) {
  const r = repo();
  try {
    if (arco) {
      $("ar-corpo").innerHTML = `<p class="aiuto" role="status">Carico lo storico…</p>${scheletro()}`;
      for (const m of servono(arco)) await leggiMese(r, m);
    }
    if (r !== repo()) return;
    Object.assign(vista, { arco, giorno: "", q: "", sel: "", esito: "", n: PASSO });
  } catch (e) { toast(messaggioErrore(e)); }
  ridisegna();
}
const sceltaArco = () => (mesi.length ? `<select class="ar-arco" data-cambia="ar-arco" aria-label="Periodo">${[["", "Ultimi 30 giorni"], ...mesi.map((m) => [m.mese, nomeMese(m.mese)]), ["tutto", "Tutto lo storico"]]
  .map(([k, t]) => `<option value="${k}"${k === vista.arco ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>` : "");

function dati() {
  const oggi = isoGiorno(new Date()), finite = state.live?.finite || "";
  if (fatto.doc !== state.storico || fatto.tennis !== state.tennis || fatto.finite !== finite || fatto.oggi !== oggi || fatto.arco !== vista.arco) {
    const vivo = conLive(state.storico, state.live), doc = vista.arco ? conMesi(vivo, servono(vista.arco).map((m) => file.get(m.mese)?.dati).filter(Boolean), vista.arco === "tutto" ? "" : vista.arco) : vivo;
    // il tennis ha il suo file, con sei mesi: si unisce dopo, tagliato allo stesso periodo
    const trenta = new Date(Date.now() - 30 * 864e5), quali = vista.arco ? { mese: vista.arco === "tutto" ? "" : vista.arco } : { da: isoGiorno(trenta) };
    const a = archivio(conTennis(doc, state.tennis, quali), oggi);
    fatto = { doc: state.storico, tennis: state.tennis, finite, oggi, arco: vista.arco, ...a, fila: inFila(a) };
  }
  return fatto;
}

const dataLunga = (g) => new Date(`${g}T12:00:00`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
const chip = (az, v, testo, on) => `<button type="button" class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-az="${az}" data-v="${esc(v)}">${testo}</button>`;
const SEGNO = { won: ["✓", "centrato"], lost: ["✗", "sbagliato"], void: ["–", "rimborsato"] };
const segno = (e) => `<i class="ar-s" role="img" aria-label="${SEGNO[e]?.[1] || "da finire"}">${SEGNO[e]?.[0] || "·"}</i>`;
const suTot = (c) => (c.chiusi ? `${c.vinti} su ${c.chiusi}` : "–");
// selezione accorciata per la cella: la colonna dice gia' il mercato
const breve = (r, p) => {
  let s = String(r.selezione).replace(/^Multigol /, "").replace(/ (1T|corner|cartellini|set|punti)$/, "");
  if (r.tipo === "Goal/No Goal") s = s === "Goal" ? "Sì" : "No";
  if (["Squadra segna", "Combo", "Rimborso se pari", "Handicap gol"].includes(r.tipo)) s = s.replace(/ (segna|rimborso se pari|vince di 2\+)$/, "").replace("Over ", "O");
  const [casa, osp] = p.partita.split(" - ");
  if (p.sport === "Tennis") return r.tipo === "Testa a testa" ? cognome(s) : s.replace(/ game$/, "").replace(".", ",");
  if (p.sport !== "Calcio") s = s.replace(casa, "1").replace(osp, "2");
  return s;
};

export function renderArchivio() {
  const box = $("v-archivio");
  leggiIndice();
  if (!state.storico) {
    box.innerHTML = `<div class="intestazione"><h2>Archivio</h2></div>${!state.cfg.token ? vuoto('Per iniziare collega il repository in <button type="button" class="lk" data-az="impostazioni">Impostazioni</button>.')
      : state.storicoErrore ? vuoto(`L'archivio non si è caricato. ${esc(state.storicoErrore)} <button type="button" class="lk" data-az="storico-riprova">Riprova</button>`)
        : `<p class="aiuto" role="status">Carico i pronostici passati…</p>${scheletro()}`}`;
    return;
  }
  const aperto = $("ar-colonne")?.open; // un aggiornamento dei dati non chiude il menu
  box.innerHTML = `<div class="intestazione"><h2>Archivio</h2><div class="chips" role="group" aria-label="Naviga">${chip("ar-modo", "partita", "Per partita", vista.modo === "partita")}${chip("ar-modo", "tipo", "Per tipo di pronostico", vista.modo === "tipo")}</div><span class="grow"></span>${sceltaArco()}</div><div id="ar-corpo" class="ar-corpo"></div>`;
  if (vista.modo === "tipo") disegnaTipi(); else disegnaPartite(aperto);
}

// --- per partita -------------------------------------------------------------------------------
const nomeMenu = () => `Colonne${tolteDi().length ? ` <small>−${tolteDi().length}</small>` : ""}`;
function menuColonne(aperto) {
  const l = COLONNE[vista.sport];
  return l.length < 2 ? "" : `<details class="pop" id="ar-colonne"${aperto ? " open" : ""}><summary>${nomeMenu()}</summary><div class="pop-box"><div class="azioni"><button type="button" class="piccolo" data-az="ar-colonne-tutte">Tutte</button></div>
    <span class="aiuto">I conti dei centrati valgono per le colonne accese. Una colonna senza pronostici quel giorno non compare.</span>
    ${l.map(([t]) => `<label><input type="checkbox" data-cambia="ar-colonna" data-v="${esc(t)}" ${tolteDi().includes(t) ? "" : "checked"}> ${esc(t === "Handicap gol" ? "Vince di 2+ gol" : t)}</label>`).join("")}</div></details>`;
}
function disegnaPartite(aperto = false) {
  const { partite } = dati(), gg = giorni(partite, vista.sport);
  if (!gg.some((g) => g.giorno === vista.giorno)) vista.giorno = giornoIniziale(gg);
  if (!gg.length) vista.giorno = "";
  const i = gg.findIndex((g) => g.giorno === vista.giorno);
  $("ar-corpo").innerHTML = `<div class="ar-barra"><div class="chips" role="group" aria-label="Sport">${SPORT.filter((s) => s !== "Tennis" || state.tennis).map((s) => chip("ar-sport", s, `${ICONE[s]} ${s}`, vista.sport === s)).join("")}</div>
      <div class="ar-giorno"><button type="button" class="icona" data-az="ar-giorno" data-v="${esc(gg[i + 1]?.giorno || "")}" ${gg[i + 1] ? "" : "disabled"} aria-label="Giorno precedente">‹</button>
        <select data-cambia="ar-giorno" aria-label="Giorno">${gg.map((g) => `<option value="${g.giorno}"${g.giorno === vista.giorno ? " selected" : ""}>${esc(dataLunga(g.giorno))} (${plur(g.n, "partita", "partite")})</option>`).join("")}</select>
        <button type="button" class="icona" data-az="ar-giorno" data-v="${esc(gg[i - 1]?.giorno || "")}" ${i > 0 ? "" : "disabled"} aria-label="Giorno successivo">›</button></div>${menuColonne(aperto)}
      <input type="search" data-scrivi="ar-cerca" value="${esc(vista.q)}" placeholder="Squadra o campionato, in tutti i giorni" aria-label="Cerca una squadra o un campionato in tutti i giorni"></div>
    ${vista.sport === "Tennis" ? bloccoRendimento() : ""}<div id="ar-lista"></div>`;
  listaPartite();
}

function listaPartite() {
  const q = vista.q.trim().toLowerCase(), cerca = q.length > 1;
  const tutte = dati().partite.filter((p) => p.sport === vista.sport && (cerca ? `${p.partita} ${p.lega}`.toLowerCase().includes(q) : p.giorno === vista.giorno));
  if (cerca) tutte.reverse(); // cercando una squadra interessano prima le partite piu' recenti
  const righe = tutte.slice(0, vista.n);
  // i conti, sopra e riga per riga, sono quelli delle colonne che si vedono
  const cols = colonneViste(vista.sport, tutte, tolteDi()), visti = (p) => cols.map(([, , k]) => p.celle[k]).filter(Boolean);
  const cella = (r, p) => { if (r && p.sport === "Basket") { const b = cellaBasket(r, p); return cella0(r, b.testo, b.fatto); } return cella0(r, r && breve(r, p)); };
  const cella0 = (r, testo, fatto = "") => (r ? `<td class="ar-c ${r.esito || ""}" title="${esc(`${r.tipo}: ${r.selezione}, ${fmtPct(r.prob)}${r.quota ? `, quota ${fmtN(r.quota)}` : ""}`)}">${segno(r.esito)}<b>${esc(testo)}</b><small>${fatto ? `${esc(fatto)} · ` : ""}${fmtPct(r.prob)}</small></td>` : '<td class="ar-c manca">–</td>');
  const somma = conta(tutte.flatMap(visti));
  $("ar-lista").innerHTML = !tutte.length ? vuoto(cerca ? "Nessuna partita trovata." : "Nessuna partita in questo giorno.") : `
    <p class="sommario"><span><b>${tutte.length}</b> ${tutte.length === 1 ? "partita" : "partite"}</span><span><b>${somma.vinti}</b> pronostici centrati su ${somma.chiusi}</span>${somma.chiusi ? `<span><b>${fmtPct(somma.pct)}</b> centrati, previsti ${fmtPct(somma.previsti)}</span>` : ""}</p>
    <div class="tabella-box auto ar-box"><table class="griglia ar-tab"><thead><tr><th>Partita</th><th class="num">Finale</th><th class="num">Centrati</th>${cols.map(([t, n, k]) => { const c = conta(tutte.map((p) => p.celle[k]).filter(Boolean)); return `<th class="ar-th" title="${esc(t)}">${esc(n)}<small>${suTot(c)}</small></th>`; }).join("")}</tr></thead>
    <tbody>${righe.map((p) => { const su = vista.aperte.has(p.k); return `<tr class="${su ? "ar-su" : ""}"><td class="ar-p"><button type="button" class="lk" data-az="ar-apri" data-v="${esc(p.k)}" aria-expanded="${su}">${esc(p.partita)}</button><small>${esc(cerca ? fmtQuando(p.quando) : p.quando.slice(11, 16))} · ${esc(nomeLega(p.lega))}</small></td>
      <td class="num ar-ris">${esc(p.risultato || (p.celle.some((r) => r?.esito === "void") ? "rinv." : "–"))}</td><td class="num ar-n">${suTot(conta(visti(p)))}</td>${cols.map(([, , k]) => cella(p.celle[k], p)).join("")}</tr>${su ? `<tr class="ar-det"><td colspan="${cols.length + 3}">${dettaglio(p)}</td></tr>` : ""}`; }).join("")}</tbody></table></div>
    ${altre(tutte.length, righe.length)}
    <p class="aiuto">Per ogni tipo vale il pronostico più probabile, quello che l'app mostrava prima della partita. ${vista.sport === "Calcio" ? "Il segno 1X2 è ricavato dalle tre doppie chance. " : ""}Un clic sulla partita apre quote, multi esiti e giocate.${vista.sport === "Basket" ? " Nell'handicap i punti si sommano al risultato della squadra: con +9.5 è centrato se vince o perde di 9 al massimo, con −9.5 se vince di almeno 10." : ""}</p>`;
}
const altre = (tot, viste) => (tot > viste ? `<button type="button" class="ar-altre" data-az="ar-altre">Mostra altri ${Math.min(PASSO, tot - viste)} di ${tot - viste}</button>` : "");

function dettaglio(p) {
  const fatti = [p.primoTempo && `primo tempo ${p.primoTempo}`, p.corner !== null && `${p.corner} corner`, p.cartellini !== null && `${p.cartellini} cartellini`].filter(Boolean).join(" · ");
  return `<div class="ar-dett">${fatti ? `<p class="s">${esc(fatti)}</p>` : ""}<ul>${p.pron.map((r) => `<li class="${r.esito || ""}"><span class="ar-t">${esc(r.tipo)}${r.giocata ? ' <span class="badge media" title="Giocata proposta dalla VM su Telegram">giocata</span>' : ""}</span>${segno(r.esito)}<b>${esc(r.selezione)}</b><span class="num">${fmtPct(r.prob)}</span><span class="num">${r.quota ? fmtN(r.quota) : "–"}</span></li>`).join("")}</ul></div>`;
}

// --- per tipo ----------------------------------------------------------------------------------
// "7 giorni" si conta dall'ultimo giorno con un pronostico chiuso.
function delPeriodo(fila) {
  if (vista.arco || vista.periodo === "tutto") return fila;
  const ultimo = fila.reduce((a, r) => (r.esito && r.giorno > a ? r.giorno : a), "");
  if (!ultimo) return fila;
  const d = new Date(`${ultimo}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - Number(vista.periodo) + 1);
  const da = d.toISOString().slice(0, 10);
  return fila.filter((r) => r.giorno >= da);
}

function disegnaTipi() {
  const tipi = perTipologia(delPeriodo(dati().fila)), corpo = $("ar-corpo");
  if (!tipi.length) { corpo.innerHTML = vuoto("Nessun pronostico in questo periodo."); return; }
  const t = tipi.find((x) => x.k === vista.tipo) || tipi[0];
  let sport = "";
  const voci = tipi.map((x) => { const testa = x.sport !== sport ? `<h4>${ICONE[x.sport] || ""} ${esc(NOMI_SPORT[x.sport] || x.sport)}</h4>` : ""; sport = x.sport;
    return `${testa}<button type="button" class="ar-voce ${x.k === t.k ? "on" : ""}" ${x.k === t.k ? 'aria-current="true"' : ""} data-az="ar-tipo" data-v="${esc(x.k)}" style="--b:${x.pct ?? 0}%"><span>${esc(x.tipo)}</span><b>${fmtPct(x.pct)}</b><small>${suTot(x)}</small></button>`; }).join("");
  corpo.innerHTML = `<div class="ar-barra">${vista.arco ? "" : `<div class="chips" role="group" aria-label="Periodo">${PERIODI.map(([k, n]) => chip("ar-periodo", k, n, vista.periodo === k)).join("")}</div>`}
      <input type="search" data-scrivi="ar-cerca" value="${esc(vista.q)}" placeholder="Squadra o campionato" aria-label="Cerca una squadra o un campionato"></div>
    <div class="ar-due"><nav class="ar-tipi" aria-label="Tipi di pronostico">${voci}</nav><section id="ar-lista" class="ar-lista"></section></div>`;
  listaTipo(t);
}

function listaTipo(t = perTipologia(delPeriodo(dati().fila)).find((x) => x.k === vista.tipo)) {
  if (!t) { disegnaTipi(); return; }
  const esiti = perEsito(t.righe), q = vista.q.trim().toLowerCase();
  if (vista.sel && !esiti.some((e) => e.esito === vista.sel)) vista.sel = "";
  const base = t.righe.filter((r) => (!vista.sel || nomeEsito(r) === vista.sel) && (q.length < 2 || `${r.partita} ${r.lega}`.toLowerCase().includes(q)));
  const c = conta(base), diff = c.pct === null || c.previsti === null ? null : Math.round((c.pct - c.previsti) * 10) / 10;
  const righe = base.filter((r) => (vista.esito === "aperti" ? !r.esito : vista.esito ? r.esito === vista.esito : r.esito)).sort((a, b) => String(b.quando).localeCompare(String(a.quando)));
  const viste = righe.slice(0, vista.n), n = { "": base.filter((r) => r.esito).length, won: c.vinti, lost: c.persi, aperti: base.filter((r) => !r.esito).length };
  $("ar-lista").innerHTML = `<h3>${esc(t.tipo)}</h3>
    <div class="riquadri"><div class="riquadro"><span>Centrati</span><b>${fmtPct(c.pct, 1)}</b><small>${suTot(c)}${c.chiusi && c.chiusi < 20 ? " · pochi dati" : ""}</small></div>
      <div class="riquadro"><span>Previsti</span><b>${fmtPct(c.previsti, 1)}</b><small>media delle probabilità</small></div>
      <div class="riquadro"><span>Differenza</span><b class="${diff === null ? "" : diff < 0 ? "neg" : "pos"}">${diff === null ? "–" : `${diff >= 0 ? "+" : ""}${fmtN(diff, 1)}`}</b><small>${diff === null ? "senza probabilità" : diff < 0 ? "punti, meno del previsto" : "punti, più del previsto"}</small></div></div>
    ${esiti.length > 1 ? `<div class="chips" role="group" aria-label="Pronostico">${chip("ar-sel", "", "Tutti", !vista.sel)}${esiti.slice(0, 10).map((e) => chip("ar-sel", e.esito, `${esc(e.esito)} <small>${e.pct === null ? "–" : fmtPct(e.pct)} di ${e.chiusi}</small>`, vista.sel === e.esito)).join("")}</div>` : ""}
    <div class="chips" role="group" aria-label="Esito">${ESITI.map(([k, nome]) => chip("ar-esito", k, `${nome} <small>${n[k]}</small>`, vista.esito === k)).join("")}</div>
    ${viste.length ? `<div class="tabella-box auto"><table class="griglia ar-elenco"><thead><tr><th>Data</th><th>Partita</th><th>Pronostico</th><th class="num">Prob.</th><th class="num">Quota</th><th>Risultato</th><th>Esito</th></tr></thead><tbody>${viste.map((r) => `<tr><td class="date">${esc(fmtQuando(r.quando))}</td><td class="due"><b>${esc(r.partita)}</b><small>${esc(r.progetto && r.tipo === "Bollette" ? `${NOMI[r.progetto] || r.progetto} · ${r.lega}` : nomeLega(r.lega))}${r.riaccesi ? ` · riacceso alle ${r.riaccesi.map((q) => q.slice(11, 16)).join(" e ")}` : ""}</small></td><td class="ar-pk"><b class="pick">${esc(r.selezione)}</b></td><td class="num">${fmtPct(r.prob)}</td><td class="num">${r.quota ? fmtN(r.quota) : "–"}</td><td>${esc(String(r.risultato || "–").replace(/ \(\d+-\d+,.*$/, ""))}</td><td>${r.esito ? badgeEsito(r.esito) : '<span class="badge">Da finire</span>'}</td></tr>`).join("")}</tbody></table></div>${altre(righe.length, viste.length)}` : vuoto("Nessun pronostico con questi filtri.")}`;
}

// --- comandi -----------------------------------------------------------------------------------
const cambia = (nuovo) => { Object.assign(vista, { n: PASSO }, nuovo); ricorda(); renderArchivio(); };
azioni["ar-modo"] = (d) => cambia({ modo: d.v, q: "" });
cambi["ar-arco"] = (d, el) => apriArco(el.value);
azioni["ar-sport"] = (d) => cambia({ sport: d.v });
azioni.archivioTennis = () => { Object.assign(vista, { modo: "partita", sport: "Tennis", q: "", giorno: "" }); ricorda(); azioni.vista({ v: "archivio" }); };
function scegliColonne(l) {
  if (l.length) tolte[vista.sport] = l; else delete tolte[vista.sport];
  save("pronos.archiviocolonne", tolte);
  $("ar-colonne").querySelector("summary").innerHTML = nomeMenu();
  listaPartite();
}
cambi["ar-colonna"] = (d, el) => scegliColonne(el.checked ? tolteDi().filter((t) => t !== d.v) : [...tolteDi(), d.v]);
azioni["ar-colonne-tutte"] = () => { for (const x of $("ar-colonne").querySelectorAll("input")) x.checked = true; scegliColonne([]); };
azioni["ar-giorno"] = (d) => { if (d.v) cambia({ giorno: d.v, q: "" }); };
cambi["ar-giorno"] = (d, el) => cambia({ giorno: el.value, q: "" });
azioni["ar-periodo"] = (d) => cambia({ periodo: d.v });
azioni["ar-tipo"] = (d) => { const y = document.querySelector(".ar-tipi").scrollTop; cambia({ tipo: d.v, sel: "", esito: "" }); document.querySelector(".ar-tipi").scrollTop = y; };
const soloLista = () => (vista.modo === "tipo" ? listaTipo() : listaPartite()); // il campo di ricerca non perde il fuoco
azioni["ar-sel"] = (d) => { Object.assign(vista, { sel: d.v, n: PASSO }); soloLista(); };
azioni["ar-esito"] = (d) => { Object.assign(vista, { esito: d.v, n: PASSO }); soloLista(); };
azioni["ar-altre"] = () => { vista.n += PASSO; soloLista(); };
azioni["ar-apri"] = (d) => { vista.aperte.has(d.v) ? vista.aperte.delete(d.v) : vista.aperte.add(d.v); soloLista(); document.querySelector(`[data-az="ar-apri"][data-v="${CSS.escape(d.v)}"]`)?.focus({ preventScroll: true }); };
scritture["ar-cerca"] = (d, el) => { Object.assign(vista, { q: el.value, n: PASSO }); soloLista(); };
