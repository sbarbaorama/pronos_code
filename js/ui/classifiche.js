// Classifiche di calcio, NBA e pallavolo, e abbinamento a mano delle squadre non trovate.
import { $, esc, state, save, repo, azioni, cambi, warn, toast, disegna, plur, vuoto, scheletro, telefono, nomeLega, colonneFisse } from "./base.js";
import { tabella, squadreSenzaPosizione, ordinaLeghe } from "../classifiche.js";
import { salvaAlias, chiaveAlias, norm, pulisciLega } from "../alias.js";
import { messaggioErrore } from "../repo.js";
import { legaClassifica } from "../bandiere.js";
import { nomeApriLogo } from "./squadre.js";
import { scegliLogo } from "../loghi.js";

const VISTE = [["tutto", "Tutto"], ["totale", "Totale"], ["casa", "Casa"], ["fuori", "Trasferta"]];
const SPORT = [["calcio", "Calcio"], ["basket", "NBA"], ["volley", "Pallavolo"]];
const saveCl = () => save("pronos.classifica", state.cl);
const sgn = (v) => (v > 0 ? `+${v}` : String(v));
// Prime 4 in verde, ultime 3 in rosso (zona retrocessione), solo se la classifica e' abbastanza lunga.
const zona = (pos, n) => (pos <= 4 ? " alta" : n >= 10 && pos > n - 3 ? " bassa" : "");
const formaBox = (v) => `<span class="forma-box">${[...String(v).toUpperCase().replace(/[^WDL]/g, "")].map((x) => `<span class="f f-${x}">${x}</span>`).join("")}</span>`;
const forma = (v) => `<td class="cl-f">${formaBox(v)}</td>`;
// Sul telefono una tabella corta che sta nello schermo: Pos, Squadra (con campionato e forma sotto) e poche cifre.
const squadraTel = (sport, nome, campionato, lega, f) => `<td class="cl-sq">${nomeApriLogo(sport, nome, campionato, `${lega ? `<small>${esc(lega)}</small>` : ""}${f ? `<span class="cl-ftel">${formaBox(f)}</span>` : ""}`)}</td>`;
const LARGHE_TEL = { Pos: 40, "V-N-P": 58, "V-P": 48, "% V": 50, DR: 40 };
function compatta(intest, righe) {
  return { html: `${colonneFisse(intest.map(([t]) => (t === "Squadra" ? null : LARGHE_TEL[t] || 34)))}<thead><tr>${intest.map(([t, c]) => `<th class="${c}">${esc(t)}</th>`).join("")}</tr></thead><tbody>${righe.join("")}</tbody>` };
}
// I menu a tendina usano il font del sistema: su Windows le bandiere diventerebbero due lettere, li' restano senza.
const bandiereNeiMenu = !/Windows/i.test(globalThis.navigator?.userAgent || "");
const opzioni = (leghe, scelta) => {
  const per = new Map();
  for (const l of ordinaLeghe(leghe)) per.set(l.paese, [...(per.get(l.paese) || []), l]);
  return [...per.entries()].map(([p, ls]) => `<optgroup label="${esc(p || "Altri")}">${ls.map((l) => `<option value="${esc(l.id)}"${l.id === scelta ? " selected" : ""}>${esc(bandiereNeiMenu ? legaClassifica(l) : l.lega)}</option>`).join("")}</optgroup>`).join("");
};
const aggiornata = (leghe) => {
  const a = leghe.map((l) => l.aggiornata).filter(Boolean).sort()[0];
  return a ? ` Dati aggiornati il ${a.slice(8, 10)}/${a.slice(5, 7)}${state.feed?.generato && a < String(state.feed.generato).slice(0, 10) ? " (il campionato non gioca nei prossimi giorni: è l'ultima nota)" : ""}.` : "";
};

// Larghezze delle colonne sul computer, uguali per tutti i campionati dello stesso sport.
const LARGHE = { Pos: 40, Squadra: null, Forma: 140, "Set V": 72, "Set P": 72, Casa: 72, Fuori: 72, PF: 68, PS: 68, Diff: 68, "% V": 68 };
const larghezze = (colonne, q, base = 56) => colonneFisse(colonne.flatMap((c) => [c in LARGHE ? LARGHE[c] : base, ...(q && c === "Squadra" ? [190] : [])]));

function calcio(leghe, q) {
  const { vista } = state.cl, base = vista === "tutto" ? "totale" : vista;
  const scelte = q ? leghe : leghe.filter((l) => l.id === state.cl.lega);
  const righe = scelte.flatMap((l) => tabella(l, base).filter((r) => !q || r.squadra.toLowerCase().includes(q) || l.lega.toLowerCase().includes(q)).map((r) => ({ ...r, lega: legaClassifica(l), campionato: l.lega, n: l.righe.length, n_: r.n })));
  const notaBase = (base !== "totale" ? `Solo i risultati ${base === "casa" ? "in casa" : "in trasferta"}: 3 punti per vittoria, 1 per pareggio. ` : "") + "Verde: prime quattro. Rosso: ultime tre. Forma: ultima partita a destra." + aggiornata(scelte);
  if (telefono()) {
    const t = compatta([["Pos", "cl-n"], ["Squadra", "cl-sq"], ["Pt", "cl-n"], ["G", "cl-n"], ["V-N-P", "cl-n"], ["DR", "cl-n"]],
      righe.map((r) => `<tr><td class="cl-n cl-pos${zona(r.pos, r.n)}">${r.pos}</td>${squadraTel("calcio", r.squadra, r.campionato, q ? r.lega : "", r.forma)}<td class="cl-n pt">${r.pt}</td><td class="cl-n">${r.g}</td><td class="cl-n">${r.v}-${r.n_}-${r.p}</td><td class="cl-n">${sgn(r.dr)}</td></tr>`));
    return { n: righe.length, html: t.html, nota: `${notaBase} Gol fatti e subiti, casa e fuori: sul computer o nella scheda di una partita.` };
  }
  const blocco = (b) => ["g", "v", "n", "p", "gf", "gs"].map((k) => `<td class="cl-n">${b[k]}</td>`).join("");
  const tot = (r) => ({ g: r.g, v: r.v, n: r.n_, p: r.p, gf: r.gf, gs: r.gs });
  const prime = (r) => `<td class="cl-n cl-pos${zona(r.pos, r.n)}">${r.pos}</td><td class="cl-sq">${nomeApriLogo("calcio", r.squadra, r.campionato)}</td>${q ? `<td class="cl-l">${esc(r.lega)}</td>` : ""}<td class="cl-n pt">${r.pt}</td>`;
  const sub = ["G", "V", "N", "P", "GF", "GS"].map((x) => `<th class="cl-n">${x}</th>`).join("");
  const lega = (rs) => (q ? `<th class="cl-l"${rs}>Lega</th>` : "");
  const head = vista === "tutto"
    ? `<tr><th rowspan="2" class="cl-n">Pos</th><th rowspan="2" class="cl-sq">Squadra</th>${lega(' rowspan="2"')}<th rowspan="2" class="cl-n">Pt</th><th rowspan="2" class="cl-n">DR</th>${["Totale", "Casa", "Fuori"].map((x) => `<th colspan="6" class="grp-t">${x}</th>`).join("")}<th rowspan="2" class="cl-f">Forma</th></tr><tr class="sub">${sub}${sub}${sub}</tr>`
    : `<tr><th class="cl-n">Pos</th><th class="cl-sq">Squadra</th>${lega("")}<th class="cl-n">Pt</th>${sub}<th class="cl-n">DR</th><th class="cl-f">Forma</th></tr>`;
  const body = righe.map((r) => `<tr>${prime(r)}${vista === "tutto" ? `<td class="cl-n">${sgn(r.dr)}</td>${blocco(tot(r))}${blocco(r.casa)}${blocco(r.fuori)}` : `${blocco(tot(r))}<td class="cl-n">${sgn(r.dr)}</td>`}${forma(r.forma)}</tr>`).join("");
  const col = larghezze(["Pos", "Squadra", ...(vista === "tutto" ? Array(20).fill("") : Array(8).fill("")), "Forma"], q, vista === "tutto" ? 34 : 56);
  return { n: righe.length, html: `${col}<thead>${head}</thead><tbody>${body}</tbody>`, nota: notaBase };
}

function generica(leghe, sport, q) {
  const scelte = q ? leghe : leghe.filter((l) => l.id === state.cl[`cl_${sport}`]), colonne = leghe[0].colonne;
  const classe = (c) => (c === "Squadra" ? "cl-sq" : c === "Forma" ? "cl-f" : "cl-n");
  const righe = scelte.flatMap((l) => { const si = l.colonne.indexOf("Squadra"); return l.righe.filter((r) => !q || String(r[si]).toLowerCase().includes(q) || l.lega.toLowerCase().includes(q)).map((r) => ({ lega: legaClassifica(l), campionato: l.lega, r, cols: l.colonne, n: l.righe.length })); });
  const cella = (c, v, n, campionato) => (c === "Forma" ? forma(v) : c === "Squadra" ? `<td class="cl-sq">${nomeApriLogo(sport, v, campionato)}</td>` : `<td class="${classe(c)}${c === "Pos" ? ` cl-pos${zona(Number(v), n)}` : ""}">${v === "" ? "–" : esc(v)}</td>`);
  const head = `<tr>${colonne.map((c) => `<th class="${classe(c)}">${esc(c)}</th>${q && c === "Squadra" ? '<th class="cl-l">Lega</th>' : ""}`).join("")}</tr>`;
  const body = righe.map(({ lega, campionato, r, cols, n }) => `<tr>${cols.map((c, i) => cella(c, r[i], n, campionato) + (q && c === "Squadra" ? `<td class="cl-l">${esc(lega)}</td>` : "")).join("")}</tr>`).join("");
  if (telefono()) {
    const g = (x, c) => x.r[x.cols.indexOf(c)] ?? "", ha = (c) => colonne.includes(c);
    const cifre = [...["Pt", "G"].filter(ha).map((c) => [c, (x) => g(x, c)]), ...(ha("V") && ha("P") ? [["V-P", (x) => `${g(x, "V")}-${g(x, "P")}`]] : []), ...(ha("% V") ? [["% V", (x) => g(x, "% V")]] : [])];
    const t = compatta([["Pos", "cl-n"], ["Squadra", "cl-sq"], ...cifre.map(([c]) => [c, "cl-n"])],
      righe.map((x) => `<tr><td class="cl-n cl-pos${zona(Number(g(x, "Pos")), x.n)}">${esc(g(x, "Pos"))}</td>${squadraTel(sport, g(x, "Squadra"), x.campionato, q ? x.lega : "", g(x, "Forma"))}${cifre.map(([c, f]) => `<td class="cl-n${c === "Pt" ? " pt" : ""}">${esc(f(x))}</td>`).join("")}</tr>`));
    return { n: righe.length, html: t.html, nota: `Casa, fuori e le altre colonne: sul computer o nella scheda di una partita.${aggiornata(scelte)}` };
  }
  const parziale = sport === "volley" && righe.some((x) => x.r[x.cols.indexOf("Casa")] === "" && x.r[x.cols.indexOf("G")] !== "");
  // campionati da 2 punti a vittoria e 1 a sconfitta (Volley League greca femminile)
  const cifra = (x, c) => Number(x.r[x.cols.indexOf(c)]);
  const dueUno = sport === "volley" && righe.length > 0 && righe.every((x) => cifra(x, "G") >= 5 && cifra(x, "Pt") === 2 * cifra(x, "V") + cifra(x, "P"));
  const nota = (sport === "basket" ? "Calcolata dai risultati della regular season. Casa e Fuori sono vinte-perse; PF, PS e Diff sono medie a partita. Forma: ultima partita a destra."
    : parziale ? "Classifica della fonte: le mancano delle partite, quindi set, casa e fuori («–») non si possono calcolare. Forma: ultima partita a destra."
    : `Calcolata dai risultati. Punti: ${dueUno ? "2 per la vittoria e 1 per la sconfitta" : "3 per 3-0 e 3-1, 2 per 3-2, 1 per la sconfitta al quinto set"}. Casa e Fuori sono vinte-perse. Forma: ultima partita a destra.`) + aggiornata(scelte);
  return { n: righe.length, html: `${larghezze(colonne, q)}<thead>${head}</thead><tbody>${body}</tbody>`, nota };
}

export function renderClassifiche() {
  const { sport } = state.cl, box = $("v-classifiche"), q = state.q.trim().toLowerCase();
  const leghe = sport === "calcio" ? state.class.leghe : state.class2[sport].leghe, k = sport === "calcio" ? "lega" : `cl_${sport}`;
  if (!box.firstChild) box.innerHTML = '<div id="cl-corpo"></div><div id="cl-alias"></div>';
  if (leghe.length && !leghe.some((l) => l.id === state.cl[k])) state.cl[k] = leghe[0].id;
  const t = leghe.length ? (sport === "calcio" ? calcio(leghe, q) : generica(leghe, sport, q)) : null;
  const lega = q ? null : leghe.find((l) => l.id === state.cl[k]);
  const senzaLogo = (lega?.righe || []).map((r) => (sport === "calcio" ? r.squadra : String(r[lega.colonne.indexOf("Squadra")]))).filter((t) => !scegliLogo(sport, t, lega.lega));
  $("cl-corpo").innerHTML = `<div class="intestazione"><h2>Classifiche</h2><div class="chips">${SPORT.map(([v, l]) => `<button type="button" class="chip ${sport === v ? "on" : ""}" data-az="cl-sport" data-v="${v}">${l}</button>`).join("")}</div>
    ${leghe.length && !q ? `<select data-cambia="cl-lega" aria-label="Campionato">${opzioni(leghe, state.cl[k])}</select>` : ""}${t ? `<span class="conteggio">${plur(t.n, "squadra", "squadre")}</span>` : ""}${senzaLogo.length ? `<button type="button" class="chip" data-az="logo" data-s="${sport}" data-n="${esc(senzaLogo[0])}" data-l="${esc(lega.lega)}" title="Apre la prima squadra senza logo">Senza logo: ${senzaLogo.length}</button>` : ""}<span class="grow"></span>
    ${sport === "calcio" ? `<div class="chips">${VISTE.filter(([v]) => !telefono() || v !== "tutto").map(([v, l]) => `<button type="button" class="chip ${state.cl.vista === v || (telefono() && v === "totale" && state.cl.vista === "tutto") ? "on" : ""}" data-az="cl-vista" data-v="${v}">${l}</button>`).join("")}</div>` : ""}</div>
    ${!t ? (state.caricamento ? scheletro() : vuoto("Nessuna classifica: la VM la pubblica con i report del mattino.")) : !t.n ? vuoto(`Nessuna squadra con «${esc(state.q)}».`) : `<div class="tabella-box"><table class="classifica">${t.html}</table></div><p class="nota">${t.nota}</p>`}`;
  renderAlias();
}

let legheAlias = [];
const squadre = (i) => `<option value="" selected>Scegli la squadra…</option><option value="n">Nessuna classifica</option>${[...legheAlias[i].squadre].sort((a, b) => a.localeCompare(b, "it")).map((q) => `<option>${esc(q)}</option>`).join("")}`;

// Squadre dei pronostici senza posizione. Pallavolo: quelle sicure sono gia' abbinate in automatico (si possono correggere),
// quelle probabili sono proposte da confermare, i campionati senza classifica sono solo elencati. Il resto si abbina a mano;
// l'abbinamento a mano resta nel repo dati e vince su quello automatico.
function renderAlias() {
  const box = $("cl-alias"), { sport } = state.cl;
  if (box.contains(document.activeElement) && document.activeElement.tagName === "SELECT") return; // sta scegliendo
  const aperti = new Map([...box.querySelectorAll("details[data-g]")].map((d) => [d.dataset.g, d.open]));
  legheAlias = ordinaLeghe(sport === "calcio" ? state.class.leghe.map((l) => ({ paese: l.paese, lega: l.lega, squadre: l.righe.map((r) => r.squadra) }))
    : state.class2[sport].leghe.map((l) => ({ paese: l.paese, lega: l.lega, squadre: l.righe.map((r) => r[l.colonne.indexOf("Squadra")]) })));
  const auto = sport === "volley" ? state.abbAuto : null;
  const aParte = new Set([...(auto?.proposte || []), ...(auto?.senza || [])].map((x) => x.chiave));
  const mancanti = legheAlias.length ? squadreSenzaPosizione(state.grezze, state.class.mappa, { basket: state.class2.basket.mappa, volley: state.class2.volley.mappa }, state.aliasEff)
    .filter((x) => x.sport === sport && !aParte.has(chiaveAlias(sport, x.lega, x.squadra))) : [];
  const salvati = [...state.alias].filter(([k]) => k.startsWith(`${sport}|`));
  const nome = (l) => (l.paese ? `${l.paese}: ${l.lega}` : l.lega);
  const sceltaLega = (m, i) => `<select data-cambia="al-lega" aria-label="Campionato per ${esc(m.squadra)}">${legheAlias.map((l, j) => `<option value="${j}"${j === i ? " selected" : ""}>${esc(nome(l))}</option>`).join("")}</select>`;
  const righe = mancanti.map((m) => {
    const i = Math.max(0, legheAlias.findIndex((l) => norm(pulisciLega(l.lega)) === norm(pulisciLega(m.lega))));
    return `<li><span><b>${esc(m.squadra)}</b> <small>${esc(m.lega)}</small></span>${sceltaLega(m, i)}
      <select data-cambia="al-squadra" data-k="${esc(chiaveAlias(sport, m.lega, m.squadra))}" aria-label="Squadra in classifica per ${esc(m.squadra)}">${squadre(i)}</select></li>`;
  }).join("");
  const proposte = (auto?.proposte || []).map((m, n) => `<li><span><b>${esc(m.squadra)}</b> <small>${esc(m.lega)}</small></span><span>→ <b>${esc(m.proposta.squadra)}</b> <small>${esc(m.proposta.lega)}</small></span>
    <span class="azioni"><button type="button" class="piccolo primario" data-az="al-conferma" data-n="${n}">Conferma</button><button type="button" class="piccolo" data-az="al-nessuna" data-k="${esc(m.chiave)}">Nessuna classifica</button></span></li>`).join("");
  const automatici = [...(auto?.sicuri || [])].filter(([k]) => !state.alias.has(k)).map(([k, v]) => { const o = auto.nomi.get(k); return `<li><span><b>${esc(o?.squadra ?? k)}</b> <small>${esc(o?.lega ?? "")}</small> → <b>${esc(v.squadra)}</b> <small>${esc(v.lega)}</small></span><button type="button" class="piccolo" data-az="al-scarta" data-k="${esc(k)}" title="Toglie l'abbinamento automatico: la squadra torna da abbinare a mano">Non è giusto</button></li>`; }).join("");
  const senza = auto?.senza || [];
  const perLega = [...new Set(senza.map((x) => x.lega))];
  const fatti = salvati.map(([k, v]) => `<li><span>${esc(k.split("|").slice(1).filter(Boolean).join(" · "))} → <b>${v ? esc(v.squadra) : "nessuna classifica"}</b></span><button type="button" class="piccolo" data-az="al-via" data-k="${esc(k)}">Annulla</button></li>`).join("");
  const gruppo = (g, titolo, corpo, aperto = false) => `<details class="card alias" data-g="${g}" ${aperti.get(g) ?? aperto ? "open" : ""}><summary>${titolo}</summary>${corpo}</details>`;
  box.innerHTML = (mancanti.length ? `<div class="card alias"><h3>Squadre da abbinare a mano (${mancanti.length})</h3><p class="aiuto">Scegli la squadra giusta: l'abbinamento viene ricordato e vale su ogni dispositivo.</p><ul>${righe}</ul></div>` : "")
    + (proposte ? `<div class="card alias"><h3>Da confermare (${auto.proposte.length})</h3><p class="aiuto">Nome trovato in un altro campionato dello stesso paese: probabilmente giusto, ma controlla.</p><ul>${proposte}</ul></div>` : "")
    + (automatici ? gruppo("auto", `Abbinati in automatico (${auto.sicuri.size - [...auto.sicuri.keys()].filter((k) => state.alias.has(k)).length})`, `<p class="aiuto">Stesso campionato e una sola squadra con quel nome. Se uno è sbagliato premi «Non è giusto» e lo abbini a mano.</p><ul>${automatici}</ul>`) : "")
    + (senza.length ? gruppo("senza", `Campionati senza classifica (${perLega.length})`, `<p class="aiuto">La VM non pubblica una classifica per questi campionati: le loro squadre restano senza posizione.</p><ul>${perLega.map((l) => `<li><span>${esc(nomeLega(l))} <small>${plur(senza.filter((x) => x.lega === l).length, "squadra", "squadre")}</small></span></li>`).join("")}</ul>`) : "")
    + (salvati.length ? gruppo("salvati", `Abbinamenti fatti a mano (${salvati.length})`, `<ul>${fatti}</ul>`) : "");
}

async function aggiorna(chiave, valore) {
  try {
    state.alias = await salvaAlias(repo(), chiave, valore);
    document.activeElement?.blur?.();
    disegna.ricalcola?.();
    toast("Abbinamento salvato");
  } catch (e) { warn(`Abbinamento non salvato: ${messaggioErrore(e)}`); }
}
cambi["al-lega"] = (d, el) => { el.closest("li").querySelector("[data-cambia=al-squadra]").innerHTML = squadre(Number(el.value)); };
cambi["al-squadra"] = (d, el) => {
  if (!el.value) return;
  const l = legheAlias[Number(el.closest("li").querySelector("[data-cambia=al-lega]").value)];
  aggiorna(d.k, el.value === "n" ? null : { lega: l.lega, squadra: el.value });
};
azioni["al-via"] = (d) => aggiorna(d.k, undefined);
azioni["al-conferma"] = (d) => { const m = state.abbAuto.proposte[Number(d.n)]; if (m) aggiorna(m.chiave, m.proposta); };
azioni["al-nessuna"] = (d) => aggiorna(d.k, null);
// L'abbinamento automatico sbagliato si toglie (resta solo in questo browser) e la squadra torna da abbinare a mano.
azioni["al-scarta"] = (d) => {
  state.scartati = [...new Set([...state.scartati, d.k])];
  save("pronos.autoNo", state.scartati);
  disegna.ricalcola?.();
  toast("Abbinamento automatico tolto: scegli la squadra giusta qui sopra");
};
cambi["cl-lega"] = (d, el) => { state.cl[state.cl.sport === "calcio" ? "lega" : `cl_${state.cl.sport}`] = el.value; saveCl(); renderClassifiche(); };
azioni["cl-vista"] = (d) => { state.cl.vista = d.v; saveCl(); renderClassifiche(); };
azioni["cl-sport"] = (d) => { state.cl.sport = d.v; saveCl(); renderClassifiche(); };
