// Pagina Oggi, Storico e scheda della partita.
import { $, esc, state, save, criteriAuto, azioni, cambi, disegna, cardScelta, segni, spunta, linkPartita, vuoto, scheletro, fmtN, fmtPct, fmtV, fmtEuro, fmtQuando, clsV, plur, ICONE } from "./base.js";
import { statoDati, formatCell, nomeGiorno } from "../model.js";
import { migliorePerPartita } from "../builder.js";
import { METRICHE } from "../dati.js";
import { rendimento, fasce, ultimi, conEsiti, riepilogoMie, PERIODI } from "../storico.js";
import { consigliate } from "../auto.js";
import { conTipi, descrivi } from "../tipi.js";
import { commuta, ha, inPreferiti } from "../preferiti.js";
import { lista } from "./sezione.js";
import { badgeEsito, inviaRichiesta } from "./multipla.js";

// --- Oggi --------------------------------------------------------------------------------------
const blocco = (titolo, nota, corpo, cls = "", scelta = "") => `<section class="blocco ${cls}"><div class="blocco-testa"><h3>${titolo}</h3>${scelta}</div>${nota ? `<p class="aiuto">${nota}</p>` : ""}${corpo}</section>`;

// Quante voci mostra ogni elenco di Oggi (0 = tutte); si sceglie dal menu dell'elenco e resta salvato.
const QUANTE = { consigliate: 6, prossime: 8, preferiti: 6, valore: 5, sicure: 5, accordo: 5, contro: 5 };
const SCELTE_N = [5, 10, 20, 50, 0];
const quante = (k) => state.oggiN?.[k] ?? QUANTE[k];
const taglia = (k, l) => (quante(k) ? l.slice(0, quante(k)) : l);
// Menu "5 di 23 ▾" accanto al titolo; nessun menu se le voci sono poche.
const menuN = (k, totale) => (totale <= Math.min(5, QUANTE[k]) ? `<span class="conteggio">${totale}</span>` : `<label class="menu-n"><span class="sr">Quante voci mostrare</span>
  <select data-cambia="oggi-n" data-k="${k}">${[...new Set([QUANTE[k], ...SCELTE_N])].sort((a, b) => (a || 1e9) - (b || 1e9)).filter((n) => n === 0 || n < totale || n === quante(k))
    .map((n) => `<option value="${n}"${n === quante(k) ? " selected" : ""}>${n ? `${Math.min(n, totale)} di ${totale}` : `Tutte (${totale})`}</option>`).join("")}</select></label>`);

export function renderOggi() {
  const box = $("v-oggi");
  if (!state.feed) {
    box.innerHTML = state.caricamento ? scheletro(8) : vuoto(state.cfg.token ? "Nessun dato dalla VM." : 'Per iniziare collega il repository in <button type="button" class="lk" data-az="impostazioni">Impostazioni</button>.');
    return;
  }
  const st = statoDati(state.feed), { pool } = state, cr = criteriAuto(), consT = consigliate(conTipi(pool, state.tipi), cr, Infinity), tipi = descrivi(state.tipi);
  const criteri = [`probabilità da ${fmtPct(cr.probMin)}`, `valore da ${fmtPct(cr.valoreMin ?? 0)}`, ...(cr.evitaContrasti ? ["senza contrasti"] : []), "una per partita", ...(tipi ? [`tipi di scommessa: ${tipi}`] : [])].join(", ");
  const valore = migliorePerPartita(pool.filter((r) => r.valore > 0 && r.prob >= 55 && !r.contrasti.length), "valore").sort((a, b) => b.valore - a.valore);
  const sicure = migliorePerPartita(pool.filter((r) => r.quota > 1 && r.prob >= 70 && !r.contrasti.length), "prob").sort((a, b) => b.prob - a.prob);
  const accordo = migliorePerPartita(pool.filter((r) => r.consenso >= 3), "consenso").sort((a, b) => b.consenso - a.consenso || (b.prob ?? 0) - (a.prob ?? 0));
  const contro = state.partite.filter((p) => p.scelte.some((r) => r.contrasti.length));
  const pref = state.partite.filter((p) => inPreferiti(state.pref, p));
  const prossime = state.partite;
  const cons = taglia("consigliate", consT);
  const riga = (p) => `<li><span>${ICONE[p.sport] || ""} <b>${esc(fmtQuando(p.quando).slice(-5))}</b> ${linkPartita(p.ref, p.partita)}<small>${nomeGiorno(p.giorno)} · ${esc(p.lega)}</small></span><span class="pick">${esc(p.scelte[0].selezione)} <small>${fmtPct(p.scelte[0].prob)}</small></span></li>`;
  const elenco = (l) => `<ul class="elenco">${l.map(riga).join("")}</ul>`;
  const schede = (k, l) => (l.length ? `<div class="schede">${taglia(k, l).map((r) => cardScelta(r)).join("")}</div>` : vuoto("Niente che rispetti questi criteri, per ora."));
  const conta = lista().filter((s) => s.righe.length);
  box.innerHTML = `<div class="riquadri">
      <div class="riquadro ${st.vecchio ? "allerta" : ""}"><span>Dati</span><b>${st.vecchio ? "Da aggiornare" : "Di oggi"}</b><small>${esc(st.testo)}</small></div>
      <div class="riquadro"><span>Partite da giocare</span><b>${state.partite.length}</b><small>${plur(pool.length, "scelta", "scelte")} in ${plur(conta.length, "sezione", "sezioni")}</small></div>
      <div class="riquadro"><span>Con valore positivo</span><b>${new Set(pool.filter((r) => r.valore > 0).map((r) => r.ref)).size}</b><small>partite</small></div>
      <div class="riquadro"><span>Scelte in contrasto</span><b>${state.partite.filter((p) => p.scelte.some((r) => r.contrasti.length)).length}</b><small>partite</small></div></div>
    ${blocco("Scommesse consigliate", `Stessi criteri della Bolletta automatica: ${criteri}, dalla migliore per probabilità × quota. Sono stime dei modelli. <button type="button" class="lk" data-az="criteri">Cambia i criteri</button>`,
      cons.length ? `<div class="schede affiancate">${cons.map((r) => cardScelta(r)).join("")}</div>` : vuoto("Nessuna scommessa rispetta i criteri, per ora."), "", menuN("consigliate", consT.length))}
    <div class="griglia-oggi">${blocco("Prossime partite", "", prossime.length ? elenco(taglia("prossime", prossime)) : vuoto("Nessuna partita ancora da giocare."), "", menuN("prossime", prossime.length))}
      ${pref.length ? blocco("I tuoi preferiti", "", elenco(taglia("preferiti", pref)), "", menuN("preferiti", pref.length)) : ""}
      ${blocco("Miglior valore", "Quota più alta del dovuto secondo i modelli, probabilità da 55%, senza contrasti.", schede("valore", valore), "", menuN("valore", valore.length))}
      ${blocco("Più probabili", "Probabilità da 70% e quota nota.", schede("sicure", sicure), "", menuN("sicure", sicure.length))}
      ${blocco("Sezioni d'accordo", "La stessa scelta in almeno tre sezioni. Alcune usano gli stessi modelli: non sono conferme del tutto indipendenti.", schede("accordo", accordo), "", menuN("accordo", accordo.length))}
      ${contro.length ? blocco("Scelte che si contraddicono", "Sulla stessa partita due scelte, entrambe date almeno al 50%, non possono vincere insieme. Contano anche quelle senza probabilità.", `<ul class="elenco">${taglia("contro", contro).map((p) => `<li><span>${linkPartita(p.ref, p.partita)}<small>${esc(fmtQuando(p.quando))}</small></span><span class="contr-t">${esc([...new Set(p.scelte.filter((r) => r.contrasti.length).map((r) => r.selezione))].join(" / "))}</span></li>`).join("")}</ul>`, "", menuN("contro", contro.length)) : ""}</div>`;
}

cambi["oggi-n"] = (d, el) => { state.oggiN = { ...state.oggiN, [d.k]: Number(el.value) }; save("pronos.oggi", state.oggiN); renderOggi(); };

azioni.criteri = () => {
  azioni.vista({ v: "costruttore" });
  $("auto").open = true;
  $("auto").scrollIntoView({ block: "center" });
};

// --- scheda della partita -----------------------------------------------------------------------
let aperta = null;
const rigaClassifica = (p, squadra) => {
  const n = (s) => String(s).trim().toLowerCase(), sport = { Calcio: "calcio", Basket: "basket", Pallavolo: "volley" }[p.sport];
  if (sport === "calcio") {
    const al = [...state.alias].find(([k, v]) => v && k.startsWith("calcio|") && k.endsWith(`|${n(squadra)}`))?.[1];
    const pos = (l) => l.righe.find((r) => n(r.squadra) === n(al?.squadra ?? squadra));
    const l = state.class.leghe.find((x) => n(p.lega).includes(n(x.lega)) && pos(x)) || (al && state.class.leghe.find((x) => x.lega === al.lega && pos(x)));
    if (!l) return null;
    const r = pos(l);
    return { pos: r.pos, testo: `${r.pt} punti in ${r.g} · gol ${r.gf}-${r.gs}`, casa: `${r.casa.v}-${r.casa.n}-${r.casa.p}`, fuori: `${r.fuori.v}-${r.fuori.n}-${r.fuori.p}`, forma: r.forma };
  }
  for (const l of state.class2[sport]?.leghe || []) {
    const r = l.righe.find((x) => n(x[l.colonne.indexOf("Squadra")]) === n(squadra));
    if (r) { const g = (c) => r[l.colonne.indexOf(c)] || ""; return { pos: g("Pos"), testo: `${g("V")} vinte, ${g("P")} perse`, casa: g("Casa"), fuori: g("Fuori"), forma: g("Forma") }; }
  }
  return null;
};

export function renderPartita() {
  const d = $("dlg-partita");
  if (!aperta) return;
  const p = state.partite.find((x) => x.ref === aperta);
  if (!p) { $("par-corpo").innerHTML = vuoto("Questa partita non è più tra i pronostici."); return; }
  const [casa, osp] = p.partita.split(" - ").map((x) => x.trim()), r0 = p.scelte[0];
  const stella = (tipo, v) => { const on = ha(state.pref, tipo, v); return `<button type="button" class="stella ${on ? "on" : ""}" data-az="preferito" data-t="${tipo}" data-v="${esc(v)}" aria-pressed="${on}" aria-label="${esc(`Preferito: ${v}`)}">${on ? "★" : "☆"}</button>`; };
  const sq = (t) => {
    const c = rigaClassifica(p, t), f = formatCell("Form", c?.forma || "").text;
    return `<div class="squadra-box"><h4>${esc(t)} ${stella("squadre", t)}</h4>${c ? `<div><b class="pos-n ${c.pos <= 4 ? "alta" : ""}">${c.pos}ª</b> ${esc(c.testo)}</div><div class="s">Casa ${esc(c.casa)} · Fuori ${esc(c.fuori)}</div><span class="forma-box">${[...f].map((x) => `<span class="f f-${x}">${x}</span>`).join("")}</span>` : '<div class="s">Classifica non disponibile</div>'}</div>`;
  };
  const met = METRICHE.filter((x) => r0[`m_${x.k}`] !== null && r0[`m_${x.k}`] !== undefined);
  $("par-corpo").innerHTML = `<div class="s">${ICONE[p.sport] || ""} ${esc(fmtQuando(p.quando))} · ${esc(p.lega)} ${stella("leghe", p.lega)}</div><h3 id="par-titolo">${esc(p.partita)}</h3>
    <div class="squadre">${sq(casa)}${osp ? sq(osp) : ""}</div>
    ${met.length ? `<div class="numeri">${met.map((x) => `<div title="${esc(x.titolo)}"><span>${esc(x.etichetta)}</span><b>${fmtN(r0[`m_${x.k}`], x.dec)}</b></div>`).join("")}</div>` : ""}
    <h4>Pronostici (${p.scelte.length})</h4><div class="schede">${p.scelte.map((r) => `<article class="sc"><label class="sc-chk">${spunta(r)}</label><div class="sc-c"><div class="sc-s"><span><b class="pick">${esc(r.selezione)}</b> <small>${esc(r.mercato)}</small>${segni(r)}</span><span class="sc-n"><span>${fmtPct(r.prob)}</span><b class="q">${r.quota ? fmtN(r.quota) : "n.d."}</b>${r.valore !== null ? `<span class="${clsV(r.valore)}">${fmtV(r.valore)}</span>` : ""}</span></div>
      <div class="s">${esc(r.fonti.join(" · "))}${r.equa ? ` · quota equa ${fmtN(r.equa)}` : ""}${r.contrasti.length ? ` · <span class="contr-t">in contrasto con ${esc(r.contrasti.join(", "))}</span>` : ""}</div></div></article>`).join("")}</div>
    <button type="button" data-az="partita-analisi">Chiedi una nuova analisi alla VM</button>`;
  if (!d.open) { d.showModal(); $("par-corpo").scrollTop = 0; }
}
azioni.partita = (d) => { aperta = d.ref; renderPartita(); };
azioni["partita-analisi"] = () => {
  const p = state.partite.find((x) => x.ref === aperta);
  if (p) inviaRichiesta({ Basket: "basket", Pallavolo: "volley" }[p.sport] || "calcio", p.partita.split(" - ")[0]);
};
azioni.preferito = (d) => {
  state.pref = commuta(state.pref, d.t, d.v);
  save("pronos.preferiti", state.pref);
  for (const r of state.pool) r.pref = inPreferiti(state.pref, r);
  disegna.tutto();
};
$("dlg-partita").addEventListener("close", () => { aperta = null; });

// --- Storico -----------------------------------------------------------------------------------
export function renderStorico() {
  const box = $("v-storico");
  if (!state.pron) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Lo storico arriva con pronostici.json dalla VM."); return; }
  const righe = rendimento(state.pron, state.periodo), f = fasce(state.pron), mie = conEsiti(state.salvate, state.indiceEsiti), m = riepilogoMie(mie), u = ultimi(state.pron);
  const poco = (n) => (n < 20 ? ' <small title="Pochi pronostici: il dato è poco affidabile">pochi dati</small>' : "");
  box.innerHTML = `<div class="intestazione"><h2>Storico</h2><div class="chips">${PERIODI.map(([k, t]) => `<button type="button" class="chip ${state.periodo === k ? "on" : ""}" data-az="periodo" data-v="${k}">${t}</button>`).join("")}</div></div>
    <section class="blocco"><h3>Rendimento dei pronostici</h3><p class="aiuto">Calcolato dalla VM puntando 1 unità su ogni pronostico con quota. I risultati passati non garantiscono quelli futuri.</p>
    ${righe.length ? `<div class="tabella-box auto"><table class="griglia"><thead><tr><th>Progetto</th><th class="num">Chiusi</th><th class="num">Centrati</th><th class="num">Previsti</th><th class="num">Utile (unità)</th><th class="num">ROI</th></tr></thead><tbody>${righe.map((r) => `<tr><td class="forte">${esc(r.nome)}${poco(r.chiusi)}</td><td class="num">${r.chiusi}</td><td class="num${r.pct !== null ? " barra" : ""}" style="--b:${r.pct ?? 0}%">${fmtPct(r.pct, 1)}</td><td class="num">${fmtPct(r.previsti, 1)}</td><td class="num ${clsV(r.profitto)}">${r.profitto === null ? "–" : `${r.profitto >= 0 ? "+" : ""}${fmtN(r.profitto)}`}</td><td class="num ${clsV(r.roi)}">${fmtV(r.roi)}</td></tr>`).join("")}</tbody></table></div>` : vuoto("Nessun rendimento per questo periodo.")}</section>
    <section class="blocco"><h3>Probabilità prevista e reale</h3><p class="aiuto">Pronostici singoli chiusi negli ultimi 30 giorni. Se «reale» è molto sotto «prevista», il modello è troppo ottimista in quella fascia.</p>
    ${f.length ? `<div class="tabella-box auto"><table class="griglia"><thead><tr><th>Fascia</th><th class="num">Pronostici</th><th class="num">Prevista</th><th class="num">Reale</th><th class="num">Differenza</th></tr></thead><tbody>${f.map((x) => { const diff = Math.round((x.reale - x.previsto) * 10) / 10; return `<tr><td class="forte">${x.da}–${x.a}%${poco(x.n)}</td><td class="num">${x.n}</td><td class="num">${fmtPct(x.previsto, 1)}</td><td class="num barra" style="--b:${x.reale}%">${fmtPct(x.reale, 1)}</td><td class="num ${clsV(diff)}">${diff >= 0 ? "+" : ""}${fmtN(diff, 1)} punti</td></tr>`; }).join("")}</tbody></table></div>` : vuoto("Nessun pronostico chiuso con probabilità.")}</section>
    <section class="blocco"><h3>Le mie bollette</h3><p class="aiuto">Conta tutte le bollette salvate, inviate o no a BankBet. L'esito è automatico quando la VM chiude lo stesso pronostico; altrimenti lo segni in <button type="button" class="lk" data-az="apri-pannello" data-v="salvate">Salvate</button>. Utile e ROI contano solo le bollette con puntata.</p>
    <div class="riquadri"><div class="riquadro"><span>Salvate</span><b>${m.salvate}</b><small>${plur(m.aperte, "aperta", "aperte")} · ${plur(m.inviate, "inviata", "inviate")} a BankBet</small></div><div class="riquadro"><span>Vinte</span><b>${m.vinte}</b><small>su ${m.chiuse} chiuse · ${plur(m.perse, "persa", "perse")}</small></div><div class="riquadro"><span>Utile</span><b class="${m.giocato ? clsV(m.utile) : ""}">${m.giocato ? fmtEuro(m.utile) : "–"}</b><small>giocati ${fmtEuro(m.giocato)}</small></div><div class="riquadro"><span>ROI</span><b class="${clsV(m.roi)}">${fmtV(m.roi)}</b></div></div></section>
    <section class="blocco"><h3>Ultimi pronostici chiusi</h3>${u.length ? `<ul class="elenco">${u.map((x) => `<li><span><b>${esc(x.evento)}</b><small>${esc(fmtQuando(x.quando || x.giorno))} · ${esc(x.progettoNome)}${x.risultato ? ` · ${esc(x.risultato)}` : ""}</small></span><span>${esc(x.scelte[0].selezione || "")} ${x.scelte[0].quota ? fmtN(x.scelte[0].quota) : ""} ${badgeEsito(x.scelte[0].esito)}</span></li>`).join("")}</ul>` : vuoto("Nessun pronostico chiuso.")}</section>`;
}
azioni.periodo = (d) => { state.periodo = d.v; save("pronos.periodo", d.v); renderStorico(); };

