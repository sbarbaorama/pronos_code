// Pagina Masaniello: i piani aperti (Normale, Con Salvagente, A cassetti, cicli progressivi), le giocate prese dai pronostici, la cassa separata.
import { $, esc, state, load, save, repo, azioni, cambi, disegna, toast, warn, chiedi, linkPartita, nomeLega, vuoto, scheletro, fmtN, fmtQuota, fmtPct, plur } from "./base.js";
import { vivaDi, liveHtml, vaHtml } from "./segui.js";
import { num, arrotondaQuota, importo } from "../slip.js";
import { DEFAULT_URL } from "../bankbet.js";
import { FILE_BANKBET, contiCassa, minimoDi } from "../cassa.js";
import { allinea, daBankbet, scommessaDi, segnaScommessa, togliScommessa } from "../registro.js";
import { messaggioErrore } from "../repo.js";
import { iniziata } from "../model.js";
import { scriviCache } from "../cache.js";
import * as M from "../masaniello.js";
import { infoCiclo, SCELTE, sceltaDi, passiScalata, alSicuro, quoteCiclo, perQuota, finaliCiclo, sePerdiSempre, puntataCiclo, gradini, gradiniPersi } from "../cicli.js";
import { pct, euro, barra } from "./sistema.js";

// I conti di BankBet, dal saldo piu' alto; senza movimenti, i bookmaker delle sue impostazioni.
const contiBankbet = () => { const l = contiCassa(state.cassa).map((c) => c.nome); return l.length ? l : state.cassa?.settings?.bookmakers || ["Bet365", "Sisal"]; };
const contoDi = (p) => p.conto || contiBankbet()[0] || "";
// Quello che si ricorda nel browser: il piano aperto ("nuovo" = la scheda per crearne uno) e le impostazioni del prossimo.
const st = { piano: null, nuovo: {}, ...load("pronos.masaniello", {}) };
const salva = () => save("pronos.masaniello", st);
// I cicli hanno quote loro: quelle consigliate per il tipo di ciclo, o quelle scritte (st.nuovo.perCicli).
const base = (tipo = st.nuovo.tipo || M.BASE.tipo) => ({ ...M.BASE, ...M.BASE_CICLO, qMin: M.BASE.qMin, qMax: M.BASE.qMax, quota: M.BASE.quota, ...st.nuovo, avvisi: { ...M.BASE.avvisi, ...st.nuovo.avvisi }, tipo,
  ...(tipo === "ciclo" ? { ...quoteCiclo(st.nuovo.ciclo || M.BASE_CICLO.ciclo), partite: M.BASE_CICLO.partite, ...st.nuovo.perCicli } : { partite: st.nuovo.partite ?? M.BASE.partite }), conto: contoDi(st.nuovo) });
// Scelte del momento, per piano e cassetto: la giocata scelta, la quota e la puntata scritte a mano.
let scelte = {}, quote = {}, euri = {}, tutte = false, occupato = false;
const chi = (p, c) => `${p.id}|${c}`;
const piani = () => state.masaniello, aperti = () => piani().filter((p) => !p.chiuso);
const attivo = () => aperti().find((p) => p.id === st.piano) || (st.piano === "nuovo" ? null : aperti()[0]) || null;
const conti = (p) => M.conto(p, state.indiceEsiti);
const segno = (v) => `${v > 0 ? "+" : ""}${euro(v)}`.replace("-", "−"), tinta = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "");
const percento = (v) => `${fmtN(v, v % 1 ? 1 : 0)}%`;

// --- pezzi -------------------------------------------------------------------------------------
const tacche = (n, k, c = "") => `<span class="ma-tac ${c}"><span aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < k ? ' class="si"' : ""}></i>`).join("")}</span><b>${k} di ${n}</b></span>`;
const dato = (t, v, s = "") => `<div class="ma-d"><small>${t}</small><b>${v}</b>${s}</div>`;
const voce = (t, v, c = "") => `<div class="ma-v"><span>${t}</span><b class="${c}">${v}</b></div>`;
const campo = (t, nome, v, extra = "") => `<label class="ma-c"><small>${t}</small><input inputmode="decimal" autocomplete="off" data-cambia="ma-campo" data-k="${nome}" value="${v ?? ""}" ${extra}></label>`;
const ESITI = { won: "Vinta", lost: "Persa", void: "Rimborsata" };
const FINE = { preso: "Obiettivo preso", salvo: "Preso il Salvagente", perso: "Non riuscito", fermo: "Ciclo fermato" };
const data = (q) => (!q ? "" : `${String(q).slice(8, 10)}/${String(q).slice(5, 7)}, ${String(q).slice(11, 16)}`);
// La scheda si apre solo per le partite che la VM pubblica ancora.
const partitaHtml = (x) => { const p = state.partiteTutte.find((y) => y.partita === x.e && String(y.quando).slice(0, 10) === String(x.q).slice(0, 10)); return p ? linkPartita(p.ref, x.e) : `<b>${esc(x.e)}</b>`; };

// Le partite di una giocata: proposta (gambe = pronostici) o fatta (gambe salvate). esiti = come sono andate, una per una.
const gambaHtml = (x, esito = null) => {
  const live = vivaDi({ sport: x.sp, quando: x.q, partita: x.e });
  return `<div class="ma-g"><div>${partitaHtml(x)}${esito ? ` <span class="ma-e ${esito}">${ESITI[esito]}</span>` : live ? ` ${liveHtml(live)}` : ""}</div><small>${esc(data(x.q))} · ${esc(nomeLega(x.l || ""))}</small><div class="ma-s"><b>${esc(x.s)}</b> <small>${esc(x.m)}</small>${esito ? "" : ` ${vaHtml({ sport: x.sp, quando: x.q, partita: x.e, mercato: x.m, selezione: x.s })}`}</div></div>`;
};
const daPronostico = (r) => ({ e: r.partita, m: r.mercato, s: r.selezione, q: r.quando, sp: r.sport, l: r.lega });
const gambeProposta = (x) => x.gambe.map((r) => gambaHtml(daPronostico(r))).join("");
const gambeFatte = (g) => g.gambe.map((x, i) => gambaHtml(x, g.gambe.length > 1 ? g.esiti[i] : null)).join("");

const quotaDi = (p, c, x) => quote[`${chi(p, c)}|${x.chiave}`] ?? x.quota;
// La puntata di una proposta: quella calcolata sulla quota scritta, o quella scritta a mano.
function giocataDi(p, k, c, x) {
  const s = k.cassetti[c], quota = quotaDi(p, c, x), calc = M.prossima(p, k, s, quota), mano = euri[`${chi(p, c)}|${x.chiave}`];
  return calc && { ...calc, quota, calcolata: calc.euro, euro: mano ?? calc.euro };
}
const campiGiocata = (p, c, x, g) => `<label><small>Quota</small><input inputmode="decimal" autocomplete="off" data-cambia="ma-quota" data-k="${esc(`${c}|${x.chiave}`)}" data-c="${c}" data-x="${esc(x.chiave)}" value="${fmtQuota(g.quota)}"></label>
    <label><small>Puntata €</small><input class="forte" inputmode="decimal" autocomplete="off" data-cambia="ma-euro" data-k="${esc(`${c}|${x.chiave}`)}" data-c="${c}" data-x="${esc(x.chiave)}" value="${fmtN(g.euro)}"></label>`;
const noteGiocata = (p, k, g) => [...(g.senzaObiettivo ? ["L'obiettivo non si raggiunge più: per il Salvagente servono tutte le prese rimaste, con quasi tutta la cassa ogni volta. Puoi anche fermarti qui e chiudere il piano."] : g.tutto ? ["Si gioca tutta la cassa: un errore e finisce."] : []),
  ...(Math.abs(g.euro - g.calcolata) > 0.001 ? [`Puntata scritta da te: quella calcolata è ${euro(g.calcolata)}.`] : []), ...M.avvisi(p, k, g.euro), ...(!p.prova && g.euro < minimoDi(contoDi(p)) ? [`Il minimo di ${esc(contoDi(p))} è ${euro(minimoDi(contoDi(p)))}.`] : [])].map((t) => `<div class="giallo">${t}</div>`).join("");

// Dove sta la scommessa in BankBet, o che cosa fare se non c'e' ancora.
const inBankbet = (g) => { const b = scommessaDi(state.cassa, g); return b ? `<p class="nota">✓ In BankBet${b.bookmaker ? `, conto ${esc(b.bookmaker)}` : ""}. La puntata sul sito del bookmaker la fai tu. <a href="${DEFAULT_URL}#bets" target="_blank" rel="noopener">Apri BankBet</a></p>` : '<div class="giallo">Non è ancora in BankBet.</div><div class="ma-b"><button type="button" data-az="ma-bankbet">Registra in BankBet</button></div>'; };
// La giocata in corso: gli esiti arrivano da soli, ma si possono segnare a mano.
const inGioco = (p, g) => `<div class="ma-ig"><div class="ma-gs">${gambeFatte(g)}</div><div class="ma-q"><span>quota <b>${fmtQuota(g.o)}</b></span><span>puntata <b>${euro(g.euro)}</b></span><span>se vince <b>${euro(g.euro * g.pagata)}</b></span></div>
    <div class="ma-b">${Object.entries(ESITI).map(([k, t]) => `<button type="button" data-az="ma-esito" data-id="${g.id}" data-v="${k}" ${occupato ? "disabled" : ""}>${t}</button>`).join("")}</div>
    ${p.prova ? "" : inBankbet(g)}<div class="ma-b"><button type="button" class="testo-rosso" data-az="ma-togli" data-id="${g.id}">Annulla giocata</button></div></div>`;

function storia(p, k, l, conCassetto = false) {
  if (!l.length) return "";
  return `<div class="gi-tb ma-st"><div class="gi-tt"><b>Giocate fatte: ${l.length}</b></div>${[...l].reverse().map((g) => `<div class="ma-r"><div class="ma-gs">${conCassetto ? `<small class="ma-cs">${esc(M.nomeTipo(p.tipi[g.c]))}</small>` : ""}${gambeFatte(g)}</div>
      <span><small>Quota</small>${fmtQuota(g.o)}</span><span><small>Puntata</small><b>${euro(g.euro)}</b></span>${conCassetto ? "" : `<span><small>Cassa</small>${euro(g.dopo)}</span>`}
      <select data-cambia="ma-riesito" data-k="${g.id}" class="${g.esito}" aria-label="Esito della giocata">${Object.entries(ESITI).map(([e, t]) => `<option value="${e}" ${g.esito === e ? "selected" : ""}>${t}</option>`).join("")}${g.x ? '<option value="">Torna automatico</option>' : ""}</select></div>`).join("")}</div>`;
}
const bottoniFine = (p) => `<div class="ma-b"><button type="button" class="primario" data-az="ma-ripeti">Ricomincia con le stesse regole</button><button type="button" data-az="ma-chiudi">Chiudi il piano</button></div>`;

// --- piano unico: Normale, con Salvagente o ciclo ----------------------------------------------------------------------
function htmlUnico(p, k) {
  const s = k.cassetti[0], l = s.stato || s.aperta ? [] : M.proponi(state.pool, p);
  let giocata = "";
  const salva = s.ciclo?.stato === "perso" && s.ciclo.utile > -0.005; // persa dopo aver messo al sicuro almeno la base
  if (s.stato && s.ciclo) giocata = `<div class="gi-tb ma-fine ${s.stato === "preso" || salva ? "preso" : "perso"}"><b>${s.stato === "preso" ? "Ciclo riuscito" : salva ? "Scalata finita senza perdere" : FINE[s.stato]}</b><p>${s.stato === "fermo" ? `La prossima puntata, ${euro(s.ciclo.mancata)}, supera ${s.ciclo.motivo === "tetto" ? `il massimo di ${euro(p.tetto)}` : `la cassa di ${euro(s.cassa)}`}. ` : ""}Questo ciclo ha fatto ${segno(s.ciclo.utile)}, tutto il piano ${segno(k.utile)}.</p>
      <div class="ma-b"><button type="button" class="primario" data-az="ma-riapri" data-c="0" ${occupato ? "disabled" : ""}>Ricomincia il ciclo con ${euro(k.quota)}</button><button type="button" data-az="ma-chiudi">Chiudi il piano</button></div>${k.quota - k.libera > 0.004 ? `<small class="muted">Per ricominciare ${p.prova ? "contano" : "servono"} ${euro(k.quota - k.libera)} nuovi.</small>` : ""}</div>`;
  else if (s.stato) giocata = `<div class="gi-tb ma-fine ${s.stato}"><b>${FINE[s.stato]}</b><p>${s.stato === "perso" ? `Il piano è finito con ${euro(s.cassa)} in cassa.` : `Il piano è finito con ${euro(s.cassa)}: ${segno(k.utile)}.`}</p>${bottoniFine(p)}</div>`;
  else if (s.aperta) giocata = `<div class="gi-tb"><div class="gi-tt"><b>In gioco</b></div>${inGioco(p, s.aperta)}</div>`;
  else if (!l.length) giocata = `<div class="gi-tb">${vuoto(`Nessun pronostico con quota da ${fmtQuota(p.qMin)} a ${fmtQuota(p.qMax)} fra le partite da giocare.${state.legheSel.length ? " Stai vedendo solo alcuni campionati." : ""}`)}</div>`;
  else {
    const vista = tutte ? l : M.inVista(l), x = l.find((y) => y.chiave === scelte[chi(p, 0)]) || vista[0], g = giocataDi(p, k, 0, x);
    if (!vista.includes(x)) vista.push(x);
    giocata = `<div class="gi-tb"><div class="gi-tt"><b>Prossima giocata: ${esc(data(x.quando).slice(0, 5))}</b>${l.length > vista.length || tutte ? `<button type="button" data-az="ma-tutte" aria-expanded="${tutte}">${tutte ? "Mostra meno" : `Altre ${l.length - vista.length}`}</button>` : ""}</div>
      ${vista.map((y) => { const gy = giocataDi(p, k, 0, y), on = y === x; return `<div class="ma-p ${on ? "on" : ""}"><input type="radio" name="ma-scelta" data-cambia="ma-scegli" data-k="${esc(y.chiave)}" data-c="0" ${on ? "checked" : ""} aria-label="${esc(y.gambe.map((r) => `${r.partita}, ${r.selezione}`).join("; "))}"><div class="ma-gs">${gambeProposta(y)}</div><span><small>Prob.</small><b>${fmtPct(y.prob)}</b></span>${on && g ? campiGiocata(p, 0, y, g) : `<span><small>Quota</small>${fmtQuota(y.quota)}</span><span><small>Puntata</small><b>${gy ? euro(gy.euro) : "–"}</b></span>`}</div>`; }).join("")}
      ${g ? `<div class="ma-pie">${noteGiocata(p, k, g)}<div class="ma-az"><span class="muted">Se vince la cassa va a ${euro(s.cassa + g.euro * (g.quota - 1))}, se perde a ${euro(s.cassa - g.euro)}.</span><button type="button" class="primario" data-az="ma-gioca" data-c="0" data-x="${esc(x.chiave)}" ${occupato ? "disabled" : ""}>Gioca ${euro(g.euro)}</button></div></div>` : ""}</div>`;
  }
  return `${s.ciclo ? datiCiclo(p, k, s) : datiUnico(p, k, s)}${giocata}${storia(p, k, s.giocate)}`;
}
function datiUnico(p, k, s) {
  const salvagente = k.r.salva > 0;
  return `<div class="ma-dati">${dato("Cassa di questo piano", euro(k.cassa), `<small class="${tinta(k.utile)}">${segno(k.utile)} da inizio piano</small>`)}
    ${dato(`Obiettivo, con ${plur(k.r.k, "presa", "prese")}`, s.obiettivo === null ? "perso" : euro(s.obiettivo), tacche(k.r.k, Math.min(s.w, k.r.k)))}
    ${salvagente ? dato(`Salvagente, con ${plur(k.r.s, "presa", "prese")}`, s.stato === "perso" ? "perso" : euro(s.stato === "preso" ? k.r.salva : s.salva), tacche(k.r.s, Math.min(s.w, k.r.s), "giallo-t")) : ""}
    ${dato("Eventi giocati", `${s.i} di ${k.r.n}`, `<small>${plur(s.errori, "errore", "errori")}, per l'obiettivo massimo ${k.r.n - k.r.k}</small>`)}</div>`;
}
const serie = (l) => `${l.slice(0, 8).map((x) => fmtN(x)).join(" · ")}${l.length > 8 ? " …" : ""}`;
function datiCiclo(p, k, s) {
  const x = s.ciclo, l = sePerdiSempre(p, x), vinte = x.stato === "perso" ? 0 : x.giocate, passi = p.ciclo !== "ladder" ? 0 : x.stato === "preso" ? x.giocate : passiScalata(p, x.stato ? undefined : x);
  const meta = p.ciclo === "ladder" ? dato("Vincite di fila", `${vinte} di ${passi}`, tacche(passi, vinte))
    : p.ciclo === "labouchere" ? dato("Sequenza rimasta", x.lista.length ? x.lista.join(" · ") : "finita", "<small>si punta il primo più l'ultimo</small>") : dato("Utile del ciclo", segno(x.utile), `<small>obiettivo ${euro(p.target)}</small>`);
  return `<div class="ma-dati">${dato("Cassa di questo piano", euro(k.cassa), `<small class="${tinta(k.utile)}">${segno(k.utile)} su ${euro(k.versato)}</small>`)}${meta}
    ${dato("Prossima puntata", x.stato ? "–" : euro(puntataCiclo(p, x)), x.stato || p.ciclo === "ladder" ? "" : `<small>poi, se perdi: ${l.length > 1 ? serie(l.slice(1, 4)) : "il ciclo si ferma"}</small>`)}
    ${p.variante === "ritiro" || p.variante === "parte" ? dato("Al sicuro", x.stato ? euro(Math.max(0, p.base + x.utile)) : euro(alSicuro(p, x)), `<small>${x.stato ? "di questo ciclo" : "resta anche se perdi la prossima"}</small>`) : p.ciclo === "ladder" ? dato("Rischio", euro(p.base), `<small>una perdita chiude il ciclo${p.variante === "obiettivo" ? `, obiettivo ${euro(p.arrivo)}` : ""}</small>`) : dato("Perdite di fila che regge", String(l.length), `<small>${s.giro ? `giro ${s.giro + 1}, ` : ""}${plur(s.i, "giocata fatta", "giocate fatte")}</small>`)}</div>`;
}

// --- piano a cassetti --------------------------------------------------------------------------
function htmlCassetti(p, k) {
  const prop = M.proposteCassetti(state.pool, p, k, Object.fromEntries(k.cassetti.map((x) => [x.c, scelte[chi(p, x.c)]])));
  const uno = (x) => {
    const l = prop.get(x.c) || [], y = l[0], g = y && giocataDi(p, k, x.c, y), nuovi = Math.max(0, k.quota - k.libera);
    let sotto;
    if (x.stato) sotto = `<div class="ma-px"><b>${x.stato === "preso" ? `${euro(x.cassa)} al sicuro` : "Cassetto finito"}</b><small>${nuovi > 0.004 ? `Per riaprirlo servono ${euro(nuovi)} nuovi.` : "Per riaprirlo si usano i soldi messi da parte."}</small><button type="button" data-az="ma-riapri" data-c="${x.c}" ${occupato ? "disabled" : ""}>Riapri con ${euro(k.quota)}</button></div>`;
    else if (x.aperta) sotto = `<div class="ma-px"><small>In gioco</small>${inGioco(p, x.aperta)}</div>`;
    else if (!g) sotto = `<div class="ma-px"><small>Nessun pronostico adatto fra le partite da giocare.</small></div>`;
    else sotto = `<div class="ma-px"><small>Prossima giocata · ${fmtPct(y.prob)}</small><div class="ma-gs">${gambeProposta(y)}</div>${l.length > 1 ? `<select data-cambia="ma-scegli" data-c="${x.c}" data-k="sel-${x.c}" aria-label="Cambia la giocata del cassetto"><option value="">Cambia giocata…</option>${l.slice(1).map((z) => `<option value="${esc(z.chiave)}">${esc(z.gambe.map((r) => `${r.partita}: ${r.selezione}`).join(" + "))} (${fmtQuota(z.quota)})</option>`).join("")}</select>` : ""}
      <div class="ma-due-c">${campiGiocata(p, x.c, y, g)}</div>${noteGiocata(p, k, g)}<button type="button" class="primario" data-az="ma-gioca" data-c="${x.c}" data-x="${esc(y.chiave)}" ${occupato ? "disabled" : ""}>Gioca ${euro(g.euro)}</button></div>`;
    return `<section class="ma-cas ${x.stato}"><header><b>${esc(M.nomeTipo(x.tipo))}</b><small>${x.stato ? FINE[x.stato] : `cassetto ${x.c + 1}`}${x.giro ? ` · giro ${x.giro + 1}` : ""}</small></header>
      <div class="ma-ct"><b>${euro(x.cassa)}</b><small>${x.obiettivo === null ? "" : `obiettivo ${euro(x.obiettivo)}`}</small>${tacche(k.r.k, Math.min(x.w, k.r.k))}<small>${plur(x.errori, "errore", "errori")}, massimo ${k.r.n - k.r.k}</small></div>${sotto}</section>`;
  };
  const fatte = k.elenco.filter((g) => g.esito);
  return `<div class="ma-dati">${dato("Cassa di questo piano", euro(k.cassa), `<small class="${tinta(k.utile)}">${segno(k.utile)} su ${euro(k.versato)}</small>`)}
    ${dato("Se riescono tutti", euro(M.finaliCassetti(k).max), `<small>${k.cassetti.length} cassetti da ${euro(k.quota)}</small>`)}
    ${dato("Ogni cassetto", `${k.r.k} su ${k.r.n}`, "<small>prese ed eventi, per conto suo</small>")}
    ${dato("In gioco adesso", euro(k.rischio), `<small>${plur(k.aperte.length, "giocata aperta", "giocate aperte")}</small>`)}</div>
    ${k.finito ? `<div class="gi-tb ma-fine ${k.utile >= 0 ? "preso" : "perso"}"><b>Tutti i cassetti sono finiti</b><p>In cassa ${euro(k.cassa)}: ${segno(k.utile)}.</p>${bottoniFine(p)}</div>` : ""}
    <div class="ma-cass">${k.cassetti.map(uno).join("")}</div>${storia(p, k, fatte, true)}`;
}

const tabellaQuote = (y) => `<table class="ma-tq"><caption>Come cambia con la quota</caption><thead><tr><th>Quota</th><th>Riesce</th><th>Guadagni</th><th>Perdi</th></tr></thead><tbody>${perQuota(y).map((x) => `<tr><th>${fmtQuota(x.q)}</th><td>${pct(x.preso)}</td><td>${euro(x.utile)}</td><td>${euro(x.perdita)}</td></tr>`).join("")}</tbody></table>`;

// Si vede anche quando la quota e' fuori da minima e massima: serve per provare i numeri prima di creare il piano.
function tabellaGradini(y) {
  const l = gradini(y), u = l.at(-1), via = y.variante === "ritiro" || y.variante === "parte";
  if (!u) return "";
  const pari = via && l.find((x) => x.sicuro >= y.base - 1e-9);
  const resto = !via ? "" : `«Al sicuro» è quello che resta tuo anche se perdi lo step dopo. ${pari && pari !== u ? `Dallo step ${pari.n + 1} non puoi più chiudere in perdita: ci arrivi nel <b>${pct(pari.riesce)}</b> dei casi. ` : ""}`;
  return `<table class="ma-tq ma-gr"><caption>${y.variante === "obiettivo" ? `Da ${euro(y.base)} a ${euro(y.arrivo)}: ${plur(l.length, "step", "step")}` : "La scalata, step per step"}</caption><thead><tr><th>Step</th><th>Punti €</th><th>Quota</th><th>Incassi €</th>${via ? "<th>Al sicuro €</th>" : ""}<th>Riesce</th></tr></thead><tbody>${l.map((x) => `<tr><th>${x.n}</th><td>${fmtN(x.punti)}</td><td>${fmtQuota(y.quota)}</td><td>${fmtN(x.incassi)}</td>${via ? `<td>${fmtN(x.sicuro)}</td>` : ""}<td>${pct(x.riesce)}</td></tr>`).join("")}</tbody></table>
    <p class="muted">${resto}«Riesce» è la probabilità di vincere tutti gli step fino a quella riga, secondo la quota. Per arrivare in fondo: <b>${pct(u.riesce)}</b>. Le puntate vere si arrotondano per difetto ai 5 centesimi.</p>`;
}

// Gli altri cicli: la puntata cambia con l'esito, quindi si mostra la strada in cui si perde sempre.
function tabellaPersi(y) {
  const g = gradiniPersi(y);
  if (!g) return "";
  const ferma = !g.fine ? "" : ` Poi servirebbero ${euro(g.fine.mancata)}, più ${g.fine.motivo === "tetto" ? "della puntata massima" : "di quanto resta in cassa"}: il ciclo si ferma.`;
  return `<table class="ma-tq ma-pe"><caption>Il ciclo, step per step, se continui a perdere</caption><thead><tr><th>Step</th><th>Punti €</th><th>Quota</th><th>Incassi €</th><th>Utile €</th><th>Ci arrivi</th></tr></thead><tbody>${g.righe.map((x) => `<tr><th>${x.n}</th><td>${fmtN(x.punti)}</td><td>${fmtQuota(y.quota)}</td><td>${fmtN(x.incassi)}</td><td class="${tinta(Math.round(x.utile * 100))}">${segno(x.utile).replace(" €", "")}</td><td>${pct(x.arrivi)}</td></tr>`).join("")}</tbody></table>
    <p class="muted">«Incassi» e «Utile» valgono se vinci proprio a quello step dopo aver perso tutti quelli prima; l'utile conta anche le puntate perse. «Ci arrivi» è la probabilità di perdere tutti gli step prima di quello, secondo la quota.</p>
    <p class="muted">Con ${plur(g.righe.length, "perdita", "perdite")} di fila perdi <b>${euro(g.spesi)}</b>.${ferma} Se vinci prima, le puntate cambiano: il ciclo riesce nel <b>${pct(finaliCiclo(y).preso)}</b> dei casi.</p>`;
}

const ORDINE = [23, 0, 1, 2, 3]; // le scelte di «Ogni giocata»
// --- piano nuovo -------------------------------------------------------------------------------
function htmlNuovo() {
  const p = base(), e = M.controlla(p), scegli = (t) => (p.tipo === t);
  const sel = (nome, voci, v) => `<select data-cambia="ma-campo" data-k="${nome}">${voci.map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  const pochi = p.prova ? null : contiCassa(state.cassa).find((c) => c.nome === p.conto && c.disponibile < p.cassa);
  const ogni = (nome, v) => `<label class="ma-c ma-ogni"><small>Ogni giocata</small>${sel(nome, ORDINE.map((k) => [k, M.PARTITE[k]]), v)}</label>`;
  const ant = (tipo) => { const q = base(tipo), er = M.controlla(q); return er ? null : M.anteprima(q); };
  const righe = (a) => `${voce("Eventi al massimo", a.eventi)}${voce("Prima puntata", euro(a.prima))}${voce("Puntata più alta possibile", euro(a.massima))}`;
  const n = ant("classico"), u = ant("salvagente"), c = ant("cassetti"), z = ant("ciclo"), y = base("ciclo");
  const tipo = (t, nome, testo, campi, corpo) => `<section class="gi-tb ma-tipo ${scegli(t) ? "on" : ""}"><label class="ma-tt"><input type="radio" name="ma-tipo" data-cambia="ma-campo" data-k="tipo" value="${t}" ${scegli(t) ? "checked" : ""}><b>${nome}</b></label><p class="muted">${testo}</p><div class="ma-campi">${campi}</div>${corpo || '<p class="muted">Controlla i numeri qui sopra.</p>'}</section>`;
  return `<div class="gi-tb ma-form"><div class="ma-campi"><label class="ma-c ma-nm"><small>Nome del piano</small><input autocomplete="off" maxlength="40" data-cambia="ma-campo" data-k="nome" value="${esc(st.nome || "")}" placeholder="${esc(M.nomeLibero(p.tipo, piani(), M.nomeBase(p)))}"></label>${campo("Cassa €", "cassa", fmtN(p.cassa))}${scegli("ciclo") ? "" : `${campo("Quota minima", "qMin", fmtQuota(p.qMin))}${campo("Quota massima", "qMax", fmtQuota(p.qMax))}${campo("Quota media prevista", "quota", fmtQuota(p.quota))}`}${scegli("ciclo") ? "" : ogni("partite", p.partite)}${p.prova ? "" : `<label class="ma-c"><small>Conto</small>${sel("conto", [...new Set([p.conto, ...contiBankbet()])].map((c) => [c, c]), p.conto)}</label>`}</div>
      <label class="ma-chk"><input type="checkbox" data-cambia="ma-campo" data-k="prova" ${p.prova ? "checked" : ""}><span><b>Per prova</b>, senza soldi veri: vale per tutti i tipi qui sotto, e resta solo in Pronos. Togli la spunta per i soldi veri: ogni giocata va anche in BankBet, che tiene cassa e risultati</span></label></div>
    <div class="ma-tipi">${tipo("classico", "Normale", `Il Masaniello di sempre: ${p.k} prese su ${p.n} e raggiungi l'obiettivo, con meno prese perdi la cassa.`,
    `${campo("Eventi", "n", p.n)}${campo("Prese per l'obiettivo", "k", p.k)}`, n && `${barra(`Obiettivo: ${euro(n.obiettivo)}`, n.preso)}${barra("Cassa persa", n.perso)}${righe(n)}`)}
    ${tipo("salvagente", "Con Salvagente", `Un piano solo, una giocata alla volta: ${p.k} prese su ${p.n}.${p.prot > 0 ? ` Con ${p.s} riprendi ${p.prot === 100 ? "la cassa" : `il ${percento(p.prot)} della cassa`}.` : ""}`,
    `${campo("Eventi", "n", p.n)}${campo("Prese per l'obiettivo", "k", p.k)}${campo("Prese del Salvagente", "s", p.s)}${campo("Cassa protetta %", "prot", fmtN(p.prot, p.prot % 1 ? 1 : 0))}`,
    u && `${barra(`Obiettivo: ${euro(u.obiettivo)}`, u.preso)}${p.prot > 0 ? barra(`Salvagente: ${euro(u.salva)}`, u.salvo) : ""}${barra("Cassa persa", u.perso)}${righe(u)}`)}
    ${tipo("cassetti", "A cassetti", `La cassa divisa in ${p.tipi.length} piani corti e separati da ${euro(M.perCassetto({ ...p, tipo: "cassetti" }))}: ${p.ck} prese su ${p.cn} ciascuno. Se uno fallisce gli altri vanno avanti.`,
    `<label class="ma-c"><small>Cassetti</small>${sel("nc", [2, 3, 4].map((n) => [n, n]), p.tipi.length)}</label>${campo("Eventi", "cn", p.cn)}${campo("Prese", "ck", p.ck)}${p.tipi.map((t, i) => `<label class="ma-c"><small>Cassetto ${i + 1}</small>${sel(`tipo-${i}`, Object.entries(M.TIPI).map(([k, [n]]) => [k, n]), t)}</label>`).join("")}`,
    c && `${barra(`In utile, fino a ${euro(c.obiettivo)}`, c.utile)}${barra(`Sotto ${euro(p.cassa)}, ma non a zero`, c.sotto)}${barra("Cassa persa", c.zero)}${righe(c)}`)}
    ${tipo("ciclo", "Ciclo progressivo", esc(infoCiclo(y)[1]),
    `<label class="ma-c ma-intera"><small>Tipo di ciclo</small>${sel("ciclo", SCELTE, sceltaDi(y))}</label>${campo(y.ciclo === "ladder" ? "Puntata base €" : "Un'unità €", "base", fmtN(y.base))}${y.ciclo === "ladder" ? `${y.variante === "obiettivo" ? campo("Obiettivo €", "arrivo", fmtN(y.arrivo)) : campo("Vincite di fila", "passi", y.passi)}${y.variante === "ritiro" ? campo("Ritiro dopo lo step", "ritiro", y.ritiro) : y.variante === "parte" ? campo("Utile da parte %", "parte", y.parte) : ""}` : campo("Puntata massima €", "tetto", y.tetto ? fmtN(y.tetto) : "", 'placeholder="nessuna"')}${y.ciclo === "labouchere" ? campo("Sequenza", "seq", esc(y.seq)) : y.ciclo === "ladder" ? "" : campo("Utile da raggiungere €", "target", fmtN(y.target))}${ogni("cq-partite", y.partite)}${campo("Quota minima", "cq-qMin", fmtQuota(y.qMin))}${campo("Quota massima", "cq-qMax", fmtQuota(y.qMax))}${campo("Quota media prevista", "cq-quota", fmtQuota(y.quota))}`,
    `${y.ciclo === "ladder" ? tabellaGradini(y) : tabellaPersi(y)}${z ? `<p class="muted">Le giocate da 2 o 3 partite seguono le regole delle bollette del mattino: quote simili fra loro, ognuna da 1,08 a 1,45.</p>${barra(`Ciclo riuscito, a quota ${fmtQuota(y.quota)}`, z.preso)}${barra("Ciclo perso", z.perso)}${voce("Se riesce guadagni in media", euro(z.utile))}${voce("Se va male perdi in media", euro(z.perdita))}${voce("Prima puntata", euro(z.prima))}${y.ciclo === "ladder" ? "" : voce("Perdite di fila che regge", z.perdite.length)}${tabellaQuote(y)}` : `<p class="muted">${M.controlla(y)}</p>`}`)}</div>
    ${e ? `<div class="giallo">${e}</div>` : ""}${pochi ? `<div class="giallo">Su ${esc(p.conto)} hai disponibili ${euro(Math.max(0, pochi.disponibile))}, meno della cassa del piano: abbassa la cassa o cambia conto.</div>` : ""}
    <div class="ma-az"><span class="muted">Le probabilità partono dalla quota media, non dalle percentuali dei pronostici: è un conto prudente. Masaniello e cicli spostano il rischio, non creano guadagno. Fibonacci, D'Alembert e Labouchère vincono spesso poco e ogni tanto perdono molto.</span><button type="button" class="primario" data-az="ma-crea" ${e || occupato ? "disabled" : ""}>Crea il piano</button></div>`;
}

// --- colonna dei conti -------------------------------------------------------------------------
function htmlLato(p, k) {
  const somma = (l) => l.reduce((a, x) => { const c = conti(x); return { cassa: a.cassa + (x.chiuso ? 0 : c.cassa), utile: a.utile + c.utile, versato: a.versato + c.versato, giocato: a.giocato + c.giocato }; }, { cassa: 0, utile: 0, versato: 0, giocato: 0 });
  const blocco = (titolo, l) => { if (!l.length) return ""; const x = somma(l), n = l.filter((y) => y.chiuso).length; return `<section><h3>${titolo}</h3><b class="ma-tot">${euro(x.cassa)}</b><p class="${tinta(x.utile)}">${segno(x.utile)}${n ? `, ${plur(n, "piano chiuso compreso", "piani chiusi compresi")}` : ""}</p>${x.giocato ? voce("Giocato in tutto", euro(x.giocato)) + voce("Resa", `${x.utile > 0 ? "+" : ""}${fmtN((x.utile / x.giocato) * 100, 1)}%`.replace("-", "−"), tinta(x.utile)) : ""}</section>`; };
  let fine = "";
  if (p && !k.finito) {
    const s = k.cassetti[0], f = s.ciclo ? finaliCiclo(p, s.ciclo) : p.tipo === "cassetti" ? M.finaliCassetti(k) : M.finali(k.r, s.i, s.w);
    fine = `<section><h3>Come può finire</h3>${s.ciclo ? `${barra("Ciclo riuscito", f.preso)}${barra("Ciclo perso", f.perso)}${voce("Se va male, il ciclo chiude in media a", segno(-f.perdita))}` : p.tipo === "cassetti" ? `${barra("In utile", f.utile)}${barra(`Sotto ${euro(k.versato)}, ma non a zero`, f.sotto)}${barra("Cassa persa", f.zero)}` : `${s.obiettivo === null ? "" : barra(`Obiettivo: ${euro(s.obiettivo)}`, f.preso)}${k.r.salva > 0 ? barra(`Salvagente: ${euro(s.salva)}`, f.salvo) : ""}${barra("Cassa persa", f.perso)}`}<p class="nota">Calcolato con la quota media di ${fmtQuota(p.quota)}.</p></section>`;
  }
  const avv = p ? `<section><h3>Avvisami quando</h3>${[["perdita", "Perdo più del", "del versato"], ["puntata", "La puntata supera il", "della cassa"]].filter(([n]) => n !== "puntata" || M.avvisaPuntata(p)).map(([n, t, d]) => `<label class="ma-v"><span>${t}</span><span><input inputmode="decimal" autocomplete="off" data-cambia="ma-avviso" data-k="${n}" value="${p.avvisi?.[n] ?? ""}" placeholder="no" aria-label="${t}, in percentuale ${d}"> % ${d}</span></label>`).join("")}</section>
    <section><h3>Il piano</h3><label class="ma-v"><span>Ogni giocata</span><select data-cambia="ma-partite">${ORDINE.map((n) => `<option value="${n}" ${n === p.partite ? "selected" : ""}>${M.PARTITE[n]}</option>`).join("")}</select></label>${p.prova ? "" : `<label class="ma-v"><span>Conto</span><select data-cambia="ma-conto">${[...new Set([contoDi(p), ...contiBankbet()])].map((c) => `<option ${c === contoDi(p) ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>`}${voce("Quote", `da ${fmtQuota(p.qMin)} a ${fmtQuota(p.qMax)}`)}<div class="ma-b"><button type="button" data-az="ma-chiudi">Chiudi il piano</button></div></section>` : "";
  const ch = piani().filter((x) => x.chiuso);
  return `${blocco("Cassa Masaniello", piani().filter((x) => !x.prova))}${blocco("Piani di prova", piani().filter((x) => x.prova))}${fine}${avv}
    ${ch.length ? `<section><h3>Piani chiusi</h3>${ch.map((x) => { const c = conti(x); return `<div class="ma-v"><span>${esc(x.nome)}<small>${esc(data(x.chiuso).slice(0, 5))}${x.prova ? " · prova" : ""}</small></span><span><b class="${tinta(c.utile)}">${segno(c.utile)}</b> <button type="button" class="lk" data-az="ma-elimina" data-id="${x.id}" aria-label="${esc(`Elimina ${x.nome}`)}">Elimina</button></span></div>`; }).join("")}</section>` : ""}
    <p class="nota">I piani veri sono anche in BankBet: puntate ed esiti contano nel saldo del conto scelto. I piani di prova restano solo qui.</p>`;
}

// --- pagina ------------------------------------------------------------------------------------
// forza = false quando la ridisegna l'aggiornamento dei dati: una casella in scrittura non si tocca.
export function renderMasaniello(forza = false) {
  const box = $("v-masaniello"), a = document.activeElement;
  if (!forza && box.contains(a) && a.matches("input:not([type=radio]):not([type=checkbox])")) return;
  if (state.caricamento && !piani().length) { box.innerHTML = scheletro(); return; }
  const p = attivo(), k = p && conti(p);
  const schede = aperti().map((x) => { const u = conti(x).utile; return `<button type="button" role="tab" class="${x === p ? "on" : ""}" aria-selected="${x === p}" data-az="ma-piano" data-v="${x.id}"><b>${esc(x.nome)}</b><small>${x.prova ? "prova · " : ""}${segno(u)}</small></button>`; }).join("");
  box.innerHTML = `<div class="intestazione"><h2>Masaniello e cicli</h2></div><div class="ma-schede" role="tablist" aria-label="Piani">${schede}${aperti().length < M.MAX_PIANI ? `<button type="button" role="tab" class="${p ? "" : "on"}" aria-selected="${!p}" data-az="ma-piano" data-v="nuovo"><b>+ Nuovo piano</b></button>` : ""}</div>
    <div class="ma-w"><div class="ma-due"><div class="ma-corpo">${p ? `<div class="ma-tn"><h3>${esc(p.nome)}</h3>${p.nome.startsWith(M.nomeBase(p)) ? "" : `<small class="muted">${M.nomeBase(p)}</small>`}<button type="button" data-az="ma-nome">Rinomina</button></div>` : ""}${!p ? htmlNuovo() : p.tipo === "cassetti" ? htmlCassetti(p, k) : htmlUnico(p, k)}</div><aside class="ma-lato si-ri">${htmlLato(p, k)}</aside></div></div>`;
}
const ridisegna = () => {
  const d = document.activeElement?.dataset || {}, attr = d.az ? "az" : d.cambia ? "cambia" : null;
  const chiave = attr && `[data-${attr}="${d[attr]}"]${["k", "c", "v", "id"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}`;
  salva();
  if ($("pan-corpo").dataset.scheda === "multipla") { $("pan-corpo").dataset.forza = "1"; disegna.multipla(); }
  if (state.vista !== "masaniello") return;
  renderMasaniello(true);
  if (chiave) $("v-masaniello").querySelector(chiave)?.focus({ preventScroll: true });
};

// --- scritture ---------------------------------------------------------------------------------
// Una alla volta: finche' il repository non ha risposto i pulsanti sono spenti.
async function scrivi(fn, messaggio, fatto = "") {
  if (occupato) return false;
  if (!repo().ready) { toast("Prima inserisci il repository e il token in Impostazioni"); return false; }
  occupato = true;
  ridisegna();
  let ok = false;
  try {
    state.masaniello = daBankbet(await M.modificaPiani(repo(), (l) => fn(daBankbet(l, state.cassa)), `masaniello: ${messaggio}`), state.cassa);
    scriviCache("masaniello", state.masaniello);
    ok = true;
    warn("");
    if (fatto) toast(fatto);
  } catch (e) { warn(messaggioErrore(e)); toast("Non salvato: riprova"); } finally { occupato = false; }
  ridisegna();
  return ok;
}
// Come scrivi, ma in BankBet: fn(documento) -> documento. Prima porta i piani veri e le giocate che mancano.
async function inCassa(fn = (d) => d, messaggio = "piani di Pronos") {
  if (!piani().some((p) => !p.prova)) return true;
  try {
    state.cassa = await repo().modificaJson(FILE_BANKBET, (d) => fn(allinea(d, piani(), state.indiceEsiti)), `pronos: ${messaggio}`);
    scriviCache("cassa", state.cassa);
    state.masaniello = daBankbet(piani(), state.cassa);
    warn("");
  } catch (e) { warn(`BankBet non aggiornato: ${messaggioErrore(e)}`); return false; }
  ridisegna();
  return true;
}
// Una modifica del piano, e poi la stessa in BankBet se il piano e' vero.
async function scriviPiano(p, fn, messaggio, fatto) { const ok = await scrivi(suPiano(p.id, fn), messaggio, fatto); if (ok && !p.prova) await inCassa(); return ok; }
const suPiano = (id, fn) => (l) => l.map((p) => (p.id === id ? fn(p) : p));
// Annota nel file gli esiti arrivati da soli: la VM tiene i pronostici chiusi circa 30 giorni.
let annotando = false;
export async function annotaMasaniello() {
  if (annotando || occupato || !repo().ready || state.offline) return;
  annotando = true;
  try {
    if (M.annotaEsiti(piani(), state.indiceEsiti) !== piani()) { state.masaniello = daBankbet(await M.modificaPiani(repo(), (l) => M.annotaEsiti(daBankbet(l, state.cassa), state.indiceEsiti), "masaniello: esiti"), state.cassa); scriviCache("masaniello", state.masaniello); }
    if (state.cassa && allinea(state.cassa, piani(), state.indiceEsiti) !== state.cassa) await inCassa();
  } catch { /* si riprova al prossimo aggiornamento */ } finally { annotando = false; }
}

// --- azioni ------------------------------------------------------------------------------------
azioni["ma-piano"] = (d) => { st.piano = d.v; tutte = false; ridisegna(); };
azioni["ma-tutte"] = () => { tutte = !tutte; ridisegna(); };
cambi["ma-campo"] = (d, el) => {
  if (d.k === "nome") { st.nome = el.value; setTimeout(ridisegna); return; }
  const p = base(), k = d.k, q = k.startsWith("cq-");
  let perCicli = st.nuovo.perCicli;
  if (q) perCicli = { ...perCicli, [k.slice(3)]: num(el.value) }; // cq-partite compreso
  else if (k === "tipo") p.tipo = el.value;
  else if (k === "prova") p.prova = el.checked;
  else if (k === "nc") p.tipi = [...p.tipi, "libero", "libero"].slice(0, Number(el.value));
  else if (k.startsWith("tipo-")) p.tipi = p.tipi.map((t, i) => (i === Number(k.slice(5)) ? el.value : t));
  else if (k === "ciclo") { const prima = p.ciclo; [p.ciclo, p.variante] = el.value.split(":"); if (p.ciclo !== prima) perCicli = perCicli?.partite === undefined ? undefined : { partite: perCicli.partite }; } // un altro ciclo riparte dalle sue quote consigliate
  else if (k === "seq") p.seq = el.value.trim();
  else if (k === "conto") p.conto = el.value;
  else if (k === "tetto") p.tetto = importo(el.value) || 0;
  else p[k] = k === "cassa" ? importo(el.value) : num(el.value);
  // qMin, qMax, quota e partite di st.nuovo sono sempre quelle del Masaniello, anche quando e' scelto un ciclo
  const { qMin, qMax, quota, partite } = st.nuovo.tipo === "ciclo" ? { ...M.BASE, ...st.nuovo } : p;
  st.nuovo = { ...p, qMin, qMax, quota, partite, perCicli };
  setTimeout(ridisegna); // il fuoco passa prima alla casella dopo
};
azioni["ma-crea"] = async () => {
  const p = base();
  if (M.controlla(p)) return;
  const n = M.nuovoPiano(p, M.nomeScritto(st.nome, piani(), p.tipo, M.nomeBase(p)));
  if (await scrivi((l) => (l.filter((x) => !x.chiuso).length < M.MAX_PIANI ? [...l, n] : l), `nuovo piano ${n.nome}`, "Piano creato")) { st.piano = n.id; st.nome = ""; ridisegna(); scrollTo(0, 0); if (!n.prova) await inCassa(); }
};
cambi["ma-scegli"] = (d, el) => { const v = el.type === "radio" ? d.k : el.value; if (v) scelte[chi(attivo(), d.c)] = v; ridisegna(); };
cambi["ma-quota"] = (d, el) => {
  const q = num(el.value), k = `${chi(attivo(), d.c)}|${d.x}`;
  if (q > 1) { quote[k] = arrotondaQuota(q); delete euri[k]; } else { delete quote[k]; if (el.value.trim()) toast("La quota deve essere un numero maggiore di 1"); }
  setTimeout(ridisegna);
};
cambi["ma-euro"] = (d, el) => {
  const p = attivo(), v = importo(el.value), k = `${chi(p, d.c)}|${d.x}`, cassa = conti(p).cassetti[d.c].cassa;
  if (v === null) delete euri[k]; else if (v > cassa) { delete euri[k]; toast(`In cassa ci sono ${euro(cassa)}`); } else euri[k] = v;
  setTimeout(ridisegna);
};
azioni["ma-gioca"] = async (d) => {
  const p = attivo(), k = conti(p), c = Number(d.c);
  const l = p.tipo === "cassetti" ? M.proposteCassetti(state.pool, p, k, Object.fromEntries(k.cassetti.map((x) => [x.c, scelte[chi(p, x.c)]]))).get(c) || [] : M.proponi(state.pool, p);
  const x = l.find((y) => y.chiave === d.x), g = x && giocataDi(p, k, c, x);
  if (!g) { toast("Una partita è già iniziata: scegli un'altra giocata"); ridisegna(); return; }
  await giocaIn(p, k.cassetti[c], x, g.euro, g.quota);
};
// Registra una giocata: nel piano e, se il piano e' vero, in BankBet. Torna true se e' entrata nel piano.
async function giocaIn(p, s, x, euroGiocati, quota = x.quota) {
  const nuova = M.nuovaGiocata(x, { c: s.c, giro: s.giro, euro: euroGiocati, quota });
  if (!(await scrivi(suPiano(p.id, (y) => M.conGiocata(y, nuova, state.indiceEsiti)), `giocata in ${p.nome}`))) return false;
  if (!piani().some((y) => y.giocate.some((z) => z.id === nuova.id))) { toast("Il piano è cambiato su un altro dispositivo: controlla"); return false; }
  const conto = p.prova || await inCassa(), apri = state.vista === "masaniello" ? [] : ["Apri il piano", () => apriPiano(p.id)];
  toast(p.prova ? `Giocata di prova in ${p.nome}: ${euro(euroGiocati)}` : conto ? `${euro(euroGiocati)} in ${p.nome} e in BankBet` : "Giocata nel piano, ma non ancora in BankBet", ...apri);
  return true;
}
const apriPiano = (id) => { st.piano = id; salva(); azioni.vista({ v: "masaniello" }); };
azioni["ma-apri"] = (d) => apriPiano(d.v);
azioni["ma-esito"] = (d) => segna(d.id, d.v, `Segnata: ${ESITI[d.v]?.toLowerCase()}`);
cambi["ma-riesito"] = (d, el) => segna(d.k, el.value, "Esito cambiato: i conti sono ricalcolati");
// Nei piani veri si scrive prima in BankBet, che tiene i risultati: da li' il piano li rilegge.
async function segna(id, esito, fatto) {
  const p = attivo(), g = p.giocate.find((x) => x.id === id);
  if (!p.prova && !(await inCassa((d) => segnaScommessa(d, g, esito), "esito"))) { toast("Non salvato: riprova"); return; }
  scrivi(suPiano(p.id, (x) => M.conEsito(x, id, esito)), "esito", fatto);
}
azioni["ma-togli"] = async (d) => {
  const p = attivo(), g = p.giocate.find((x) => x.id === d.id);
  if (!p.prova && !(await inCassa((x) => togliScommessa(x, g), "giocata annullata"))) { toast("Non annullata: riprova"); return; }
  scrivi(suPiano(p.id, (x) => M.senzaGiocata(x, d.id)), "giocata annullata", p.prova ? "Giocata annullata" : "Giocata annullata, anche in BankBet");
};
azioni["ma-riapri"] = (d) => scriviPiano(attivo(), (p) => M.riapri(p, Number(d.c), state.indiceEsiti), "riaperto", attivo().tipo === "ciclo" ? "Ciclo ricominciato" : "Cassetto riaperto");
azioni["ma-bankbet"] = async () => { if (await inCassa()) toast("Registrata in BankBet"); };
cambi["ma-partite"] = (d, el) => { scelte = {}; scriviPiano(attivo(), (p) => ({ ...p, partite: Number(el.value) }), "partite per giocata"); };
cambi["ma-conto"] = (d, el) => scriviPiano(attivo(), (p) => ({ ...p, conto: el.value }), "conto", "Vale dalle prossime giocate");
cambi["ma-avviso"] = (d, el) => { const v = num(el.value); scrivi(suPiano(attivo().id, (p) => ({ ...p, avvisi: { ...p.avvisi, [d.k]: v > 0 && v <= 100 ? v : null } })), "avvisi"); };
azioni["ma-nome"] = async () => {
  const p = attivo(), nome = await chiedi({ titolo: "Nome del piano", campo: p.nome, ok: "Salva" });
  if (!nome?.trim() || nome.trim() === p.nome) return;
  const nuovo = M.nomeScritto(nome, piani().filter((x) => x.id !== p.id), p.tipo, M.nomeBase(p));
  scriviPiano(p, (x) => ({ ...x, nome: nuovo }), "nome del piano", `Ora si chiama ${nuovo}`);
};
const chiudi = (x) => ({ ...x, chiuso: new Date().toISOString() });
azioni["ma-chiudi"] = async () => {
  const p = attivo(), k = conti(p);
  if (k.aperte.length) { toast("C'è una giocata in corso: segna l'esito o annullala"); return; }
  if (!(await chiedi({ titolo: `Chiudi ${p.nome}`, testo: `Il piano si ferma con ${euro(k.cassa)} (${segno(k.utile)}) e resta fra i piani chiusi.`, ok: "Chiudi il piano" }))) return;
  scriviPiano(p, chiudi, `chiuso ${p.nome}`, "Piano chiuso");
};
azioni["ma-ripeti"] = async () => {
  const p = attivo(), n = M.nuovoPiano(p, M.nomeLibero(p.tipo, piani(), p.nome.replace(/ \d+$/, "")));
  if (await scrivi((l) => [...suPiano(p.id, chiudi)(l), n], `ricomincia ${p.nome}`, "Piano nuovo creato, quello finito è fra i chiusi")) { st.piano = n.id; ridisegna(); if (!n.prova) inCassa(); }
};
azioni["ma-elimina"] = async (d) => {
  const p = piani().find((x) => x.id === d.id);
  if (p && await chiedi({ titolo: `Elimina ${p.nome}`, testo: "Le sue giocate e i suoi conti si cancellano per sempre.", ok: "Elimina", pericolo: true })) scrivi((l) => l.filter((x) => x.id !== d.id), `eliminato ${p.nome}`, "Piano eliminato");
};

// --- dalla multipla ----------------------------------------------------------------------------
// Le partite scelte in qualsiasi punto dell'app finiscono nella multipla: da li' entrano come una giocata sola in un piano aperto.
const mano = {}; // puntate scritte a mano, per piano e cassetto
function postoHtml(legs, { p, k, x }) {
  const g = M.daMultipla(legs), no = M.ostacolo(p, x, g), s = no ? null : M.prossima(p, k, x, g.quota), chiave = `${p.id}|${x.c}`, e = s && (mano[chiave] ?? s.euro);
  const note = !s ? [] : [...(g.quota < p.qMin - 0.0005 || g.quota > p.qMax + 0.0005 ? [`Quota ${fmtQuota(g.quota)}: il piano è fatto per quote da ${fmtQuota(p.qMin)} a ${fmtQuota(p.qMax)}.`] : []), ...M.avvisi(p, k, e)];
  return `<div class="ca-r pi-r"><span><b>${esc(p.nome)}</b> <small>${p.tipo === "cassetti" ? `${esc(M.nomeTipo(x.tipo))} · ` : ""}${p.prova ? "prova" : esc(contoDi(p))}</small><small>${no || (!s ? "In cassa non c'è abbastanza." : x.ciclo ? `Passo ${x.i + 1} del ciclo` : `Evento ${x.i + 1} di ${k.r.n}, ${plur(x.w, "presa", "prese")} su ${k.r.k}`)}</small>${note.map((t) => `<small class="pi-no">${t}</small>`).join("")}</span>
    ${s ? `<label><input inputmode="decimal" autocomplete="off" value="${fmtN(e)}" data-cambia="pi-euro" data-k="${esc(chiave)}" aria-label="${esc(`Puntata in ${p.nome}`)}"> €</label><button type="button" data-az="pi-gioca" data-p="${p.id}" data-c="${x.c}" ${occupato ? "disabled" : ""}>Aggiungi</button>` : `<button type="button" data-az="ma-apri" data-v="${p.id}">Apri</button>`}</div>`;
}
export function htmlPiani(legs) {
  const l = M.posti(piani(), state.indiceEsiti);
  return `<h3>Aggiungi a un Masaniello o a un ciclo</h3>${l.length ? `<div class="ca">${l.map((x) => postoHtml(legs, x)).join("")}</div><p class="nota">La puntata la calcola il piano: puoi cambiarla. Tutte le partite contano come una giocata sola.</p>` : '<p class="muted">Non hai piani aperti.</p>'}
    ${aperti().length < M.MAX_PIANI ? '<button type="button" class="lk" data-az="ma-apri" data-v="nuovo">Crea un piano nuovo</button>' : ""}`;
}
const suMultipla = () => { $("pan-corpo").dataset.forza = "1"; disegna.multipla(); };
cambi["pi-euro"] = (d, el) => {
  const [id, c] = d.k.split("|"), v = importo(el.value), cassa = conti(piani().find((p) => p.id === id)).cassetti[c].cassa;
  if (v !== null && v <= cassa) mano[d.k] = v; else { delete mano[d.k]; if (v !== null) toast(`In cassa ci sono ${euro(cassa)}`); }
  setTimeout(suMultipla);
};
azioni["pi-gioca"] = async (d) => {
  const legs = state.legs, x = M.daMultipla(legs), posto = M.posti(piani(), state.indiceEsiti).find((y) => y.p.id === d.p && y.x.c === Number(d.c));
  const no = posto ? M.ostacolo(posto.p, posto.x, x) : "Il piano è cambiato: controlla", s = no ? null : M.prossima(posto.p, posto.k, posto.x, x.quota);
  if (!s) { toast(no || "In cassa non c'è abbastanza"); suMultipla(); return; }
  const passate = legs.filter((l) => iniziata(l.q)).length;
  if (passate && !(await chiedi({ titolo: "Ci sono partite già iniziate", testo: `${plur(passate, "partita è già iniziata", "partite sono già iniziate")}. Aggiungere lo stesso?`, ok: "Aggiungi lo stesso" }))) return;
  if (await giocaIn(posto.p, posto.x, x, mano[`${d.p}|${d.c}`] ?? s.euro)) delete mano[`${d.p}|${d.c}`];
  suMultipla();
};
