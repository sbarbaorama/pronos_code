// Le pagine del tennis portate da tennisbet_app: la partita e la scheda del tennista, con gli stessi dati. Non dipendono dallo stato dell'app.
// I pulsanti passano dagli «azioni» di js/ui/tennis.js: tn = cambia un filtro, tn-partita e tn-tennista = aprono una pagina.
import * as C from "./calc.js";
import { torneoDi } from "./tornei.js";
import { pronta, credito } from "./foto.js";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ico = (n) => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const corte = () => '<svg class="linee" aria-hidden="true"><use href="#i-campo"/></svg>';
// Ultime partite, la piu' recente a sinistra.
export const punti = (u) => (u.length ? `<span class="u5" role="img" aria-label="Ultime ${u.length}, dalla più recente: ${u.map((g) => (g.v ? "vinta" : "persa")).join(", ")}">${u.map((g) => `<i${g.v ? "" : ' class="p"'}>${g.v ? "V" : "P"}</i>`).join("")}</span>` : "");
const fmt = (opz) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", ...opz });
const fOra = fmt({ hour: "2-digit", minute: "2-digit" }), fGiorno = fmt({ day: "2-digit", month: "2-digit" }), fSett = fmt({ weekday: "short" }), fLungo = fmt({ weekday: "long" }), fMese = fmt({ month: "long", year: "numeric" });
export const adesso = () => Math.floor(Date.now() / 1000);
const ore = (t) => fOra.format(t * 1000);
const giorno = (t) => fGiorno.format(t * 1000);
const oggi = (t) => giorno(t) === giorno(adesso());
export const corto = (t) => (oggi(t) ? `oggi ${ore(t)}` : `${fSett.format(t * 1000)} ${ore(t)}`);
const esteso = (t) => (oggi(t) ? `oggi alle ${ore(t)}` : `${fLungo.format(t * 1000)} alle ${ore(t)}`);
const gm = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const SUP = { Hard: "cemento", Clay: "terra", Grass: "erba" };
const NOMI = { T: "Tutte", Hard: "Cemento", Clay: "Terra", Grass: "Erba", Ind: "Indoor" };
const lungo = (n) => Math.max(5, ...n.split(/[ -]/).map((x) => x.length));
const esito = (v) => `<span class="esito${v ? " v" : ""}">${v ? "V" : "P"}</span>`;
const nd = '<span class="nd" aria-label="non disponibile">n.d.</span>';
const vp = (v, p) => `${v}-${p}`;
const quotaPerc = (v, p) => (v + p ? C.perc(v / (v + p)) : nd);

export const immagine = (file, alt = "") => { const u = pronta(file); return `<img alt="${alt}" ${u ? `src="${u}"` : `data-file="${file}" hidden`}>`; };
const iniziali = (n) => n.split(" ").filter(Boolean).map((x) => x[0]).slice(0, 2).join("");
const fileFoto = (tour, g) => (g.id && credito(tour, g.id) != null ? `foto/${tour}-${g.id}.webp` : null);
// Dietro al ritratto ci sono le iniziali: restano se la foto non c'è.
export const ritratto = (tour, g) => { const f = fileFoto(tour, g); return `<div class="ritratto" aria-hidden="true"><span>${esc(iniziali(g.nome))}</span>${f ? immagine(f) : ""}</div>`; };
export const bandiera = (naz) => { const b = C.bandiera(naz); return b ? `<span class="fl" role="img" aria-label="${esc(b.paese)}">${b.segno}</span>` : ""; };

export function tabellina(titolo, righe, nota = "") {
  return `<section><h2>${titolo}</h2>${righe.length ? `<table class="ultime"><tbody>${righe.join("")}</tbody></table>` : `<p class="aiuto">${nota}</p>`}</section>`;
}
const tinta = (sup) => `<i class="tinta ${sup}"></i>`;
export const ultime = (lista) => lista.map((u) => `<tr><td>${gm(u.g)}</td><th scope="row">${esc(C.cognome(u.contro))}<span>${tinta(u.sup)}${esc(C.torneo(u.torneo))}</span></th><td class="t-s">${esc(u.set)}</td><td>${esito(u.v)}</td></tr>`);

// Due numeri a specchio, con la barra di ognuno che parte dal centro.
function specchio(nome, a, b, max = 100, unita = "%", meno = false) {
  if (a == null && b == null) return "";
  const meglio = (x, y) => (x != null && y != null && (meno ? x < y : x > y) ? ' class="t-su"' : "");
  const v = (x) => (x == null ? nd : `${C.decimale(x)}${unita}`), barra = (x) => `<i style="width:${Math.min(100, (100 * (x ?? 0)) / max).toFixed(0)}%"></i>`;
  return `<div class="sp"><b${meglio(a, b)}>${v(a)}</b><span>${nome}</span><b${meglio(b, a)}>${v(b)}</b><div class="bb">${barra(a)}</div><div class="bb d">${barra(b)}</div></div>`;
}
const SERVIZIO = [["Ace a partita", "ace", 20, ""], ["Doppi falli a partita", "df", 10, "", true], ["Prime in campo", "prima"], ["Punti vinti con la prima", "p1"], ["Punti vinti con la seconda", "p2"], ["Turni di servizio tenuti", "tenuti"], ["Palle break salvate", "salvate"]];
const RISPOSTA = [["Punti vinti in risposta", "risposta"], ["Turni strappati", "break"], ["Palle break sfruttate", "convertite"]];
// «game» e «due» contano solo le partite al meglio dei 3 set
const SET = [["Primo set vinto", "primo"], ["Vinte dopo aver vinto il primo set", "dopo"], ["Vinte dopo aver perso il primo set", "rimonta"], ["Finite in due set", "due"], ["Game a partita", "game", 40, ""]];

// ------------------------------------------------ partita

const TAB = { confronto: "Confronto", superfici: "Superfici", forma: "Forma", precedenti: "Precedenti" };

function lato(p, g, io) {
  const nome = C.cognome(g.nome), q = io ? C.quotaOra(p) : p.ora?.contro;
  return `<div class="tizio ${io ? "" : "d"}" style="--l:${lungo(nome)}">${ritratto(p.tour, g)}<div class="tx"><h2>${g.scheda ? `<button type="button" data-az="tn-tennista" data-t="${p.tour}" data-n="${esc(g.scheda)}" aria-label="Scheda di ${esc(g.nome)}">${esc(nome)}</button>` : esc(nome)}</h2>
    <p>${bandiera(g.naz)}${g.pos ? `${g.pos}°` : "senza classifica"}${q ? `, quota <b>${C.quota(q)}</b>` : ""}</p><b class="gp">${C.perc(io ? p.p : 1 - p.p)}</b>${punti(g.ultime.slice(0, 5))}</div></div>`;
}

const ICO_MOTIVI = { forza: "forza", sup: "tennis", andamento: "storia", riposo: "ora", scontri: "scambio", eta: "torta" };
const NOMI_MOTIVI = { forza: "Forza generale", sup: "Superficie", andamento: "Andamento recente", riposo: "Riposo e fatica", scontri: "Precedenti", eta: "Età" };

function commento(p, anno) {
  const c = C.commento(p, anno, adesso()), m = C.motivi(p), max = Math.max(1, ...m.map((x) => Math.abs(x.punti)));
  const lista = (t, l, k) => (l.length ? `<div class="${k}"><h3>${t}</h3><ul>${l.map((z) => `<li>${esc(z)}</li>`).join("")}</ul></div>` : "");
  const barre = m.length ? `<div class="spinte"><h3>Da dove viene ${C.conArticolo("il", Math.round(p.p * 100))}</h3><dl>${m.map((x) => `<div${x.punti < 0 ? ' class="giu"' : ""}><dt>${ico(ICO_MOTIVI[x.k])}${NOMI_MOTIVI[x.k]}</dt><dd>${x.punti < 0 ? "−" : "+"}${C.decimale(Math.abs(x.punti).toFixed(1))}</dd><i style="--w:${((100 * Math.abs(x.punti)) / max).toFixed(0)}%"></i></div>`).join("")}</dl><p class="aiuto">Punti percentuali: si parte dal 50% e si sommano.</p></div>` : "";
  return `<section class="ragioni"><h2>Commento al pronostico</h2><div class="perche${m.length ? "" : " solo"}"><div><p>${esc(c.perche)}</p>${c.durata ? `<p>${esc(c.durata)}</p>` : ""}</div>${barre}</div><div class="t-due">${lista(`A favore di ${esc(C.cognome(p.gioca.nome))}`, c.pro, "pro")}${lista("I rischi", c.contro, "no")}</div></section>`;
}

function confronto(p, anno) {
  const { gioca: a, contro: b } = p, x = C.voci(a.num, anno), y = C.voci(b.num, anno), ca = C.voci(a.num, "c"), cb = C.voci(b.num, "c");
  const riga = (n, u, v) => (u == null && v == null ? "" : `<tr><td>${u ?? nd}</td><th scope="row">${n}</th><td>${v ?? nd}</td></tr>`);
  const con = (r, f) => (r ? f(r) : null), g = (n) => (n ? `${n}°` : null);
  const S = p.sup, fa = a.forza?.[S] ?? a.forza?.T, fb = b.forza?.[S] ?? b.forza?.T;
  const dati = [riga("Modello", C.perc(p.p), C.perc(1 - p.p)), p.ora ? riga("Mercato", C.perc(p.ora.mercato), C.perc(1 - p.ora.mercato)) : "", riga("Classifica ufficiale", g(a.pos), g(b.pos)), riga("Classifica del modello", g(a.mod), g(b.mod)),
    riga(`Forza ${S === "Hard" ? "sul cemento" : S === "Clay" ? "sulla terra" : "sull'erba"}`, fa && C.migliaia(fa), fb && C.migliaia(fb)), riga("Età", a.eta, b.eta), riga("Altezza", a.alt && `${a.alt} cm`, b.alt && `${b.alt} cm`), riga(`Vinte e perse ${anno ?? ""}`, con(x, (r) => vp(r.v, r.p)), con(y, (r) => vp(r.v, r.p))),
    riga("Contro i primi 50", con(x, (r) => vp(r.v50, r.p50)), con(y, (r) => vp(r.v50, r.p50))), riga("Tie-break", con(x, (r) => vp(r.tbv, r.tbp)), con(y, (r) => vp(r.tbv, r.tbp))), riga("Set decisivi", con(x, (r) => vp(r.dv, r.dp)), con(y, (r) => vp(r.dv, r.dp))), riga("Serie in corso", C.serie(a.serie), C.serie(b.serie)), riga("Titoli in carriera", con(ca, (r) => r.tit), con(cb, (r) => r.tit))].join("");
  const serv = x || y ? [...SERVIZIO, ...RISPOSTA].map(([n, k, m, u, meno]) => specchio(n, x?.[k], y?.[k], m, u, meno)).join("") : "";
  const set = x?.primo !== undefined || y?.primo !== undefined ? SET.map(([n, k, m, u]) => specchio(n, x?.[k], y?.[k], m, u)).join("") : "";
  return `${commento(p, anno)}${scala(p)}<div class="gri"><section><h2>A confronto</h2><table class="conf"><tbody>${dati}</tbody></table></section>${serv ? `<section><h2>Servizio e risposta nel ${anno}</h2><div class="spec">${serv}</div>${set ? `<h3>Set e game</h3><div class="spec">${set}</div>` : ""}</section>` : ""}</div>`;
}

// «Piu' di» per sei linee intorno a quella equilibrata.
function scala(p) {
  const l = p.tot?.game ?? [];
  if (l.length < 2) return "";
  const s = p.tot.set ?? [];
  const una = ([n, q], t) => `<div class="${C.tinta(q)}" style="--h:${(q * 100).toFixed(0)}%"><small>più di ${C.decimale(n)}${t}</small><b>${C.perc(q)}</b></div>`;
  return `<section><h2>Quanti game, quanti set</h2><div class="scala">${C.seiLinee(l).map((x) => una(x, "")).join("")}</div>${s.length ? `<div class="scala set">${s.map((x) => una(x, " set")).join("")}</div>` : ""}</section>`;
}

function superfici(p, anno) {
  const cella = (g, s) => { const c = C.voci(g.num, "c", s), x = C.voci(g.num, anno, s); return `<td><b>${c ? quotaPerc(c.v, c.p) : nd}</b><span>${c ? `${vp(c.v, c.p)} in carriera` : "mai giocato"}</span><span>${x ? `${vp(x.v, x.p)} nel ${anno}` : `0-0 nel ${anno}`}</span>${g.forza?.[s] ? `<span>forza ${C.migliaia(g.forza[s])}</span>` : ""}</td>`; };
  if (!p.gioca.num) return '<p class="aiuto">I numeri per superficie arrivano con il prossimo aggiornamento dello storico.</p>';
  return `<section><h2>Vittorie per superficie</h2><table class="sup"><tbody>${["Hard", "Clay", "Grass", "Ind"].map((s) => `<tr class="${s}${s === p.sup ? " qui" : ""}">${cella(p.gioca, s)}<th scope="row">${corte()}<strong>${NOMI[s]}</strong>${s === p.sup ? "<em>si gioca qui</em>" : ""}</th>${cella(p.contro, s)}</tr>`).join("")}</tbody></table><p class="aiuto">Indoor sono le partite al coperto, già contate nella loro superficie. Dal 2000 in poi, circuito maggiore.</p></section>`;
}

function forma(p, anno) {
  const a = C.cognome(p.gioca.nome), b = C.cognome(p.contro.nome), vuoto = "Nessuna partita nell'archivio.";
  return `<div class="gri">${tabellina(`Ultime 5 di ${esc(a)}`, ultime(p.gioca.ultime.slice(0, 5)), vuoto)}<div class="di-lui">${tabellina(`Ultime 5 di ${esc(b)}`, ultime(p.contro.ultime.slice(0, 5)), vuoto)}</div></div>`;
}

function precedenti(p) {
  const { vinti, persi, ultimi } = p.scontri, a = esc(C.cognome(p.gioca.nome)), b = esc(C.cognome(p.contro.nome));
  const righe = ultimi.map((u) => `<tr><td>${gm(u.g)}/${u.g.slice(2, 4)}</td><th scope="row">${esc(C.torneo(u.torneo))}<span>${tinta(u.sup)}${SUP[u.sup] ?? ""}</span></th><td class="t-s">${esc(u.set)}</td><td>${esito(u.v)}</td></tr>`);
  return `${vinti + persi ? `<p class="bilancio"><b>${vinti}</b><span>${a}</span><span>${b}</span><b>${persi}</b></p>` : ""}${tabellina(vinti + persi ? `Le ultime partite tra i due, viste da ${a}` : "Precedenti", righe, vinti + persi ? "Le partite sono di prima del 2015: qui non ho i punteggi." : "Non si sono mai incontrati.")}`;
}

// La targa del torneo: categoria sul colore della superficie, bandiera e nome.
export function targa(torneo, tour, sup) {
  const t = torneoDi(torneo, tour);
  return `<span class="targa ${esc(sup)}"><i>${t.cat || tour}</i><b>${bandiera(t.paese)}${esc(t.nome)}</b></span>`;
}

// scelte = le schede da mettere nella multipla (js/ui/tennis.js)
export function partita(p, scheda, anno, scelte) {
  const q = C.quotaOra(p), qui = TAB[scheda] ? scheda : "confronto", t = torneoDi(p.torneo, p.tour);
  const nota = !p.ora ? " La quota di adesso non c'è: questa è quella a cui è uscito il pronostico." : p.ora.quota !== p.quota ? ` Il pronostico è uscito a ${C.quota(p.quota)}.` : "";
  return `<h1 class="sr">${esc(p.gioca.nome)} contro ${esc(p.contro.nome)}</h1><section class="sfida-p ${esc(p.sup)}">${corte()}${lato(p, p.gioca, true)}<div class="vs">${t.logo ? immagine(t.logo, esc(t.nome)) : ""}${targa(p.torneo, p.tour, p.sup)}<span>${SUP[p.sup] ?? esc(p.sup)}${p.set === 5 ? ", 5 set" : ""}<br>${esteso(p.inizio)}</span></div>${lato(p, p.contro, false)}</section>
${scelte}<p class="decidi">A quota ${C.quota(q)} servono ${C.servono(q)} vittorie su 100 per andare in pari. Il modello ne prevede ${Math.round(p.p * 100)}.${nota}</p>
<div class="chips tabs" role="group" aria-label="Che cosa guardare">${Object.entries(TAB).map(([k, n]) => `<button type="button" class="chip ${k === qui ? "on" : ""}" data-az="tn" data-c="scheda" data-v="${k}" aria-pressed="${k === qui}">${n}</button>`).join("")}</div>
<div class="t-pan ${esc(p.sup)}">${{ confronto, superfici, forma, precedenti }[qui](p, anno)}</div>`;
}

// ------------------------------------------------ scheda del tennista

const OLTRE = [["Game nella partita", "g", [18, 20, 22, 24]], ["Ace", "a", [2, 5, 8, 11]], ["Doppi falli", "d", [1, 3, 5]], ["Break fatti", "b", [1, 2, 3, 4]], ["Tie-break", "t", [0, 1]]];
const oltre = (r) => `<div class="t-largo"><h3>Oltre la soglia</h3><div class="oltre">${OLTRE.map(([t, k, l]) => `<div><strong>${t}</strong>${l.map((n) => `<span style="--p:${r[k + n] ?? 0}%"><small>più di ${n},5</small><b>${r[k + n] == null ? nd : `${r[k + n]}%`}</b></span>`).join("")}</div>`).join("")}</div><p class="aiuto">Quante volte su 100, nelle partite al meglio dei 3 set.</p></div>`;

// Il mese si legge passando il mouse, toccando o con le frecce: leggiStoria in js/ui/tennis.js.
function storia(s) {
  const g = C.storico(s), [m, v] = g.punti.at(-1);
  return `<section><h2>Classifica dal ${g.anni[0]}</h2><div class="storia" tabindex="0" role="slider" aria-label="Posizione in classifica mese per mese, la migliore ${g.migliore}°, la peggiore ${g.peggiore}°" aria-valuemin="${g.punti[0][0]}" aria-valuemax="${m}" aria-valuenow="${m}" aria-valuetext="${v}°" data-punti="${JSON.stringify(g.punti.map(([a, b, c]) => [a, b, c ? 1 : 0]))}" data-mesi="${g.mesi}" data-inizio="${g.inizio}" data-fondo="${g.tacche.at(-1)[0]}">
    <div class="st-y" aria-hidden="true">${g.tacche.map(([p, y]) => `<span style="top:${y.toFixed(2)}%">${p}°</span>`).join("")}</div>
    <div class="st-area"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="gr" d="${g.tacche.map(([, y]) => `M0 ${y.toFixed(2)}H100`).join("")}"/><path class="an" d="${g.anni.slice(1).map((_, i) => `M${((100 * (i + 1)) / g.anni.length).toFixed(2)} 0V100`).join("")}"/><path class="li" d="${g.d}"/></svg><i class="st-filo" hidden></i><i class="st-punto" hidden></i><output class="st-etichetta" hidden></output></div>
    <div class="st-x" aria-hidden="true">${g.anni.map((a) => `<span>${a}</span>`).join("")}</div></div><p class="aiuto">Passa il mouse sul grafico, o toccalo, per leggere la posizione di ogni mese.</p></section>`;
}

const mossa = (g) => { const d = g.prec && g.uff ? g.prec - g.uff : 0; return d ? `<small>${d > 0 ? "sale" : "scende"} di ${Math.abs(d)}</small>` : ""; };

// g = riga di tennisti.json, d = la sua voce in schede_*.json (null finché non arriva)
export function scheda(g, tour, { d, tutti, anni, anno, periodo, sup, prossima, errore, conta }) {
  const minori = conta === "min", num = (minori ? d?.min : d?.num) ?? {}, per = [periodo, "12", String(anno), "c", ...anni.map(String)].find((k) => num[k]) ?? "12", r = C.voci(num, per, sup);
  const nome = (x) => (x === "c" ? "in carriera" : x === "12" ? "negli ultimi 12 mesi" : `nel ${x}`), best = d?.best;
  const kp = (v, t) => `<div><dd>${v}</dd><dt>${t}</dt></div>`, riga = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`, v1 = (x, u = "%") => (x == null ? nd : `${C.decimale(x)}${u}`);
  const rispetto = (k, meno) => { const x = tutti && !minori ? C.meglioDi(tutti[g.id] || !d ? tutti : { ...tutti, [g.id]: d }, g.id, per, sup, k, meno) : null; return x == null ? "" : `<small>meglio ${C.conArticolo("del", x)} dei tennisti</small>`; };
  const campi = ["Hard", "Clay", "Grass"].map((s) => { const x = C.voci(num, per, s); return `<button type="button" class="corte ${s}" data-az="tn" data-c="sup" data-v="${s}" aria-pressed="${s === sup}">${corte()}<strong>${NOMI[s]}</strong><b>${x ? quotaPerc(x.v, x.p) : "0-0"}</b><span>${x ? vp(x.v, x.p) : "nessuna"}</span>${g.sup?.[s] ? `<span>forza ${C.migliaia(g.sup[s])}</span>` : ""}</button>`; }).join("");
  const vince = prossima?.gioca.scheda === g.nome, lui = prossima && (vince ? prossima.contro : prossima.gioca);
  const altri = tour === "ATP" ? "Challenger" : "WTA 125 e ITF";
  const dettagli = d ? `<div class="t-filtri">${d.min ? `<div class="chips" role="group" aria-label="Tornei">${[["mag", "Circuito maggiore"], ["min", `Con ${altri}`]].map(([k, t]) => `<button type="button" class="chip ${k === conta ? "on" : ""}" data-az="tn" data-c="conta" data-v="${k}" aria-pressed="${k === conta}">${t}</button>`).join("")}</div>` : ""}<div class="chips" role="group" aria-label="Periodo">${[["12", "12 mesi"], ...anni.map((a) => [String(a), a]), ["c", "Carriera"]].filter(([k]) => num[k]).map(([k, t]) => `<button type="button" class="chip ${k === per ? "on" : ""}" data-az="tn" data-c="periodo" data-v="${k}" aria-pressed="${k === per}">${t}</button>`).join("")}</div>
<div class="corti" role="group" aria-label="Superficie">${campi}<button type="button" class="corte T" data-az="tn" data-c="sup" data-v="T" aria-pressed="${sup === "T"}"><strong>Tutte le superfici</strong></button><button type="button" class="corte Ind" data-az="tn" data-c="sup" data-v="Ind" aria-pressed="${sup === "Ind"}"><strong>Solo indoor</strong></button></div></div>
<section class="numeri-scheda ${sup}" aria-live="polite"><h2>${sup === "T" ? "Tutte le superfici" : sup === "Ind" ? "Indoor" : NOMI[sup]}, ${nome(per)}</h2>${minori ? `<p class="aiuto">Contano anche ${tour === "ATP" ? "i Challenger" : "i tornei WTA 125 e ITF. Le percentuali di servizio e risposta vengono solo dal circuito maggiore: negli altri tornei non sono pubblicate"}.</p>` : ""}${r ? `<dl class="kp">${kp(vp(r.v, r.p), "vinte e perse")}${kp(quotaPerc(r.v, r.p), "di vittorie")}${kp(r.tit, r.tit === 1 ? "titolo" : "titoli")}${kp(r.fin, r.fin === 1 ? "finale" : "finali")}</dl>
<div class="gri"><div><h3>Servizio</h3><dl class="t-riga">${SERVIZIO.map(([t, k, , u, meno]) => riga(t + rispetto(k, meno), v1(r[k], u))).join("")}</dl></div><div><h3>Risposta</h3><dl class="t-riga">${RISPOSTA.map(([t, k]) => riga(t + rispetto(k), v1(r[k]))).join("")}</dl><h3>Nei momenti duri</h3><dl class="t-riga">${riga("Contro i primi 10", vp(r.v10, r.p10))}${riga("Contro i primi 50", vp(r.v50, r.p50))}${riga("Tie-break", vp(r.tbv, r.tbp))}${riga("Set decisivi", vp(r.dv, r.dp))}${r.v3 === undefined ? "" : `${riga("Contro i mancini", vp(r.vL, r.pL))}${riga("Contro i destri", vp(r.vR, r.pR))}${riga("Set finiti 6-0 o 6-1", vp(r.bv, r.bp))}`}</dl></div>${r.primo === undefined ? "" : `<div class="t-largo"><h3>Set e game</h3><dl class="t-riga">${SET.map(([t, k, , u]) => riga(t, v1(r[k], u))).join("")}</dl><p class="aiuto">Le ultime due voci contano solo le partite al meglio dei 3 set.</p></div>`}${r.v3 === undefined ? "" : `<div class="t-largo"><h3>Set per set</h3><div class="oltre"><div><strong>Set vinti</strong>${["primo", "set2", "set3", ...(tour === "ATP" ? ["set4", "set5"] : [])].map((k, i) => `<span style="--p:${r[k] ?? 0}%"><small>${i + 1}° set</small><b>${v1(r[k])}</b></span>`).join("")}</div>${tour === "ATP" ? `<div><strong>Partite vinte</strong><span><small>al meglio dei 3</small><b>${vp(r.v3, r.p3)}</b></span><span><small>al meglio dei 5</small><b>${vp(r.v5, r.p5)}</b></span></div>` : ""}</div></div>${oltre(r)}`}</div>` : `<p>Nessuna partita ${nome(per)}.</p>`}</section>` : `<p class="aiuto">${!g.id ? "Le statistiche arrivano con il prossimo aggiornamento della VM." : errore ? esc(errore) : "Carico le statistiche…"}</p>`;
  const autore = credito(tour, g.id);
  const st = d?.striscia, strisce = d?.serie ? `<section><h2>Serie</h2><dl class="t-riga">${riga("In corso", C.serie(d.serie))}${st ? riga(`La più lunga in 12 mesi<small>dal ${gm(st[1])} al ${gm(st[2])}</small>`, C.serie(st[0])) : ""}</dl></section>` : "";
  const rivali = d?.rivali?.length ? `<section><h2>Avversari più affrontati</h2><dl class="t-riga">${d.rivali.map(([n, v, p]) => riga(`${esc(n)}<small>${v + p} partite</small>`, vp(v, p))).join("")}</dl><p class="aiuto">Tra chi ha giocato negli ultimi tre anni.</p></section>` : "";
  const finali = d?.finali?.length ? tabellina(`Finali nel ${anno}`, ultime(d.finali)) : "";
  const C12 = C.voci(d?.num, "12") , cifra = (i, v, t, sotto = "") => `<div>${ico(i)}<b>${v}</b><small>${t}</small>${sotto}</div>`, mano = { L: "Sinistra", R: "Destra" }[g.mano];
  const fl = C.bandiera(g.naz);
  return `<h1 class="sr">${esc(g.nome)}</h1><section class="testa-g ${sup}" style="--l:${lungo(g.nome)}">${ritratto(tour, g)}<div class="tx"><h2>${esc(g.nome)}</h2><div class="dati-g">${fl ? `<span>${bandiera(g.naz)}${esc(fl.paese)}</span>` : ""}${g.eta ? `<span>${ico("c-torta")}${g.eta} anni</span>` : ""}${g.alt ? `<span>${ico("c-metro")}${g.alt} cm</span>` : ""}${mano ? `<span>${ico("c-racchetta")}${mano}</span>` : ""}</div></div><span class="tour">${immagine(`loghi/${tour.toLowerCase()}.svg`, tour)}</span></section>
<div class="sei">${cifra("classifiche", g.pos ? `${g.pos}°` : nd, `${tour} ufficiale${g.punti ? `, ${C.migliaia(g.punti)} punti` : ""}`, `${g.nota ? `<small>stimata, ultima nota il ${gm(g.nota)}</small>` : ""}${mossa(g)}`)}${cifra("forza", g.mod ? `${g.mod}°` : nd, `per il modello${g.forza ? `, forza ${C.migliaia(g.forza)}` : ""}`)}${best ? cifra("storia", `${g.uff ? Math.min(g.uff, best[0]) : best[0]}°`, `la migliore, ${g.uff < best[0] ? "adesso" : fMese.format(Date.UTC(Math.floor(best[1] / 100), (best[1] % 100) - 1, 15))}`) : ""}${C12 ? cifra("trofeo", C12.tit, C12.tit === 1 ? "titolo in 12 mesi" : "titoli in 12 mesi") + cifra("tennis", vp(C12.v, C12.p), "vinte e perse in 12 mesi") : ""}${d?.serie ? cifra("lampo", Math.abs(d.serie), `${d.serie > 0 ? (d.serie === 1 ? "vittoria" : "vittorie") : d.serie === -1 ? "sconfitta" : "sconfitte"} di fila`) : ""}</div>
<div class="t-foglio">${prossima ? `<button type="button" class="prossima" data-az="tn-partita" data-id="${esc(prossima.id)}"><img src="img/pallone-tennis.webp" alt="" width="30" height="30"><span><b>Gioca ${corto(prossima.inizio)}</b>contro ${esc(lui.nome)}, ${C.perc(vince ? prossima.p : 1 - prossima.p)} per il modello</span>${ico("giu")}</button>` : ""}${dettagli}
<div class="gri"><div>${tabellina("Ultime partite", ultime(d?.ultime ?? g.ultime), "Nessuna partita nell'archivio.")}${rivali}</div><div>${strisce}${finali}${d?.storia ? storia(d.storia) : ""}</div></div>${autore ? `<p class="aiuto">Foto elaborata da <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(autore.replace(/ /g, "_"))}" target="_blank" rel="noopener">Wikimedia Commons</a>, con autore e licenza.</p>` : ""}</div>`;
}
