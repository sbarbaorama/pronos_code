// Crea bolletta, scheda «Multi esiti»: per ogni partita uno o due gruppi di punteggi consigliati, da cambiare con un menu, e il riepilogo dei conti.
// Con una scelta per partita e' una multipla, con due un sistema: una colonna per ogni combinazione.
import { $, esc, state, load, save, azioni, cambi, scritture, disegna, toast, linkPartita, nomeLega, vuoto, scheletro, telefono, fmtN, fmtQuota, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num, arrotondaQuota } from "../slip.js";
import { buildUrl, multiParams } from "../bankbet.js";
import { apriBankbet } from "../apri.js";
import { partiteSistema, analisi, mercatoEsito, testoGiocata, MIN_SISTEMA, MAX_COLONNA } from "../sistema.js";
import { MIN_BOLLETTA } from "../girevole.js";
import { QUANTE, punteggi, gruppi, seconda, inComune, direzione, centro, adatteMulti, contiMulti } from "../multiesiti.js";
import { pareggioProbabile, pX } from "../pareggi.js";
import { pct, euro, barra, unaColonna, multiAttivo } from "./sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

const MAX = Math.max(...QUANTE);
// Quello che si ricorda nel browser. scelte = partite messe a mano, null = quelle consigliate; per = scelte per partita; mie = {partita: {a, b}}, cio' che
// si e' cambiato a mano (b: un gruppo, "si" = quella consigliata, "no" = nessuna); quote = quelle di Sisal; euro = puntata della multipla, cent = di ogni colonna.
const st = { n: 5, per: 2, giorno: null, scelte: null, mie: {}, quote: {}, euro: 1, cent: 0.1, ...load("pronos.multiesiti", {}) };
const salva = () => save("pronos.multiesiti", st);
let partite = [], calcolate = -1, cerca = "", elenco = false; // le partite ancora da giocare con due scelte, dalla migliore

function leggi() {
  if (calcolate !== state.calcolato) {
    calcolate = state.calcolato;
    const tutte = partiteSistema(state.grezze), vive = new Set(tutte.map((m) => m.ref));
    partite = adatteMulti(filtraPerLega(tutte, new Set(state.legheSel)));
    // quote e scelte di partite che non ci sono piu' si dimenticano (senza dati non si tocca niente)
    if (vive.size) for (const k of ["quote", "mie"]) st[k] = Object.fromEntries(Object.entries(st[k]).filter(([ref]) => vive.has(ref)));
  }
  partite = partite.filter((x) => !iniziata(x.m.quando));
}
const giorni = () => [...new Set(partite.map((x) => x.m.giorno))].sort();
// Giorno in uso: quello scelto se c'e' ancora, altrimenti il primo con abbastanza partite, altrimenti tutti ("").
function giornoAttivo() {
  const g = giorni();
  return st.giorno === "" || g.includes(st.giorno) ? st.giorno : g.find((x) => partite.filter((y) => y.m.giorno === x).length >= st.n) ?? "";
}
const delGiorno = () => { const g = giornoAttivo(); return g ? partite.filter((x) => x.m.giorno === g) : partite; };
function giocate() {
  if (st.scelte?.length && partite.length && !partite.some((x) => st.scelte.includes(x.m.ref))) st.scelte = null; // erano di ieri
  const l = st.scelte ? partite.filter((x) => st.scelte.includes(x.m.ref)) : delGiorno().slice(0, st.n);
  return [...l].sort((a, b) => a.m.quando.localeCompare(b.m.quando) || a.m.partita.localeCompare(b.m.partita, "it"));
}
// Le scelte di una partita: [prima, seconda o null]. La seconda consigliata segue la prima, anche quando e' cambiata a mano.
function idsDi({ m, ids }) {
  const mia = st.mie[m.ref] || {}, a = m.es[mia.a]?.q ? mia.a : ids[0], b = mia.b ?? (st.per === 2 ? "si" : "no");
  return [a, b === "no" ? null : m.es[b]?.q && b !== a ? b : seconda(m, a)];
}
const mia = (m, id) => st.quote[m.ref]?.[id] ?? null;
const quota = (m, id) => mia(m, id) ?? m.es[id].q;
const testoQuota = (m, id) => `${mia(m, id) ? "" : "≈"}${fmtQuota(quota(m, id))}`;
const gambe = () => giocate().map((x) => { const ids = idsDi(x).filter(Boolean); return { m: x.m, ids, quote: ids.map((id) => quota(x.m, id)) }; });
const sistema = (g) => g.some((x) => x.ids.length > 1);
const puntata = (g) => (sistema(g) ? st.cent : st.euro);

// --- pagina ------------------------------------------------------------------------------------
const spunta = (m, dentro) => `<input type="checkbox" data-cambia="mul-partita" data-k="${esc(m.ref)}" ${dentro ? "checked" : ""} aria-label="${esc(`Metti nella bolletta ${m.partita}`)}">`;
const ora = (m) => `<time title="${esc(nomeGiorno(m.giorno))}">${giornoAttivo() || giorni().length < 2 ? "" : `<small>${m.giorno.slice(8, 10)}/${m.giorno.slice(5, 7)}</small>`}${m.quando.slice(11, 16)}</time>`;
// Il menu con tutti i gruppi, divisi per multi esiti, dal piu' probabile.
function menu(x, k, id, consigliata) {
  const { m } = x, voce = (v) => `<option value="${esc(v)}" ${v === id ? "selected" : ""}>${esc(punteggi(v).join(" · "))}${v === consigliata ? " (consigliata)" : ""} · ${Math.round(m.es[v].p * 100)}% · ${testoQuota(m, v)}</option>`;
  const tutti = gruppi(m).sort((a, b) => m.es[b].p - m.es[a].p);
  return `<select data-cambia="mul-scelta" data-ref="${esc(m.ref)}" data-n="${k}" title="Cambia scelta" aria-label="${esc(`${k ? "Seconda" : "Prima"} scelta di ${m.partita}`)}">${k ? `<option value="no" ${id ? "" : "selected"}>Nessuna seconda scelta</option>` : ""}${[1, 2, 3, 4, 5].map((n) => `<optgroup label="Multi esiti ${n}">${tutti.filter((v) => v[1] === String(n)).map(voce).join("")}</optgroup>`).join("")}</select>`;
}
function scelta(x, k, ids) {
  const { m } = x, id = ids[k], altra = ids[1 - k], comuni = inComune(id, altra), consigliata = k ? seconda(m, ids[0]) : x.ids[0];
  if (!id) return `<div class="mu-s vuota"><span class="mu-t">2ª scelta<b>aggiungi</b></span>${menu(x, k, id, consigliata)}</div>`;
  return `<div class="mu-s"><div class="mu-c"><span class="mu-t">${k + 1}ª · ${mercatoEsito(id)}${id === consigliata ? "" : " · cambiata"}<i>${Math.round(m.es[id].p * 100)}%</i></span>
      <span class="mu-p">${punteggi(id).map((s) => `<b class="${comuni.includes(s) ? "due" : ""}${s === centro(m) ? " prev" : ""}">${s}</b>`).join("")}</span>${menu(x, k, id, consigliata)}</div>
    <input inputmode="decimal" autocomplete="off" data-cambia="mul-quota" data-ref="${esc(m.ref)}" data-id="${esc(id)}" value="${mia(m, id) ? fmtQuota(mia(m, id)) : ""}" placeholder="${testoQuota(m, id)}" aria-label="${esc(`Quota di Sisal per ${punteggi(id).join(", ")}, ${m.partita}`)}"></div>`;
}
function riga(x) {
  const { m } = x, ids = idsDi(x), d = direzione(m), a = analisi(m, ids.filter(Boolean));
  return `<div class="mu-r">${spunta(m, true)}${ora(m)}<div class="gi-n">${linkPartita(m.ref, m.partita)}<small>${esc(nomeLega(m.lega))}</small><small class="mu-d">Previsto <b>${m.esatto[0]}</b>, segno ${{ 1: "1", 0: "X", "-1": "2" }[d.segno]}, ${d.over ? "Over" : "Under"} 2.5</small>${pareggioProbabile(m) ? `<small class="mu-x" title="Con la X almeno al 30% la prima scelta consigliata contiene 0-0 e 1-1">Pareggio probabile, X ${Math.round(pX(m) * 100)}%, soprattutto ${centro(m)}</small>` : ""}</div>
    ${scelta(x, 0, ids)}${scelta(x, 1, ids)}<div class="mu-e"><b>${Math.round(a.almenoUno * 100)}%</b><small>almeno una</small>${ids[1] ? `<b>${a.tutti > 0.005 ? `${Math.round(a.tutti * 100)}%` : "mai"}</b><small>tutte e due</small>` : ""}</div></div>`;
}
const altra = ({ m, ids }) => `<label class="gi-al">${spunta(m, false)}${ora(m)}<span class="tronca"><b>${esc(m.partita)}</b> <small>${esc(nomeLega(m.lega))}</small></span><span class="muted">${esc(punteggi(ids[0]).join(" · "))}</span></label>`;
function htmlAltre() {
  const q = cerca.trim().toLowerCase(), dentro = new Set(giocate().map((x) => x.m.ref));
  const l = delGiorno().filter((x) => !dentro.has(x.m.ref) && (!q || `${x.m.partita} ${x.m.lega}`.toLowerCase().includes(q)));
  return l.map(altra).join("") || vuoto(q ? "Nessuna partita con questo nome." : "Nessun'altra partita.");
}
export function htmlRiepilogoMulti() {
  leggi();
  const g = gambe();
  if (!g.length) return '<div class="si-ri"><h3>La tua bolletta</h3><p class="muted">Scegli le partite.</p></div>';
  const sis = sistema(g), p = puntata(g), c = contiMulti(g, p), min = sis ? MIN_SISTEMA : MIN_BOLLETTA, note = [g.length < 2 && "Serve almeno un'altra partita.",
    c.spesa < min - 1e-9 && `Sotto i ${euro(min)} minimi di Sisal${sis ? `: metti almeno ${fmtN(Math.ceil((min / c.colonne) * 100 - 1e-9) / 100)} € a colonna` : " per una multipla"}.`,
    c.colonnaMax > MAX_COLONNA && `Una colonna può superare i ${MAX_COLONNA.toLocaleString("it-IT")} € che Sisal paga al massimo.`].filter(Boolean);
  return `<div class="si-ri"><h3>La tua bolletta</h3><div class="si-sp"><div><small>Spesa</small><b>${euro(c.spesa)}</b></div><label>${sis ? "€ a colonna" : "€ puntati"}<input inputmode="decimal" autocomplete="off" data-cambia="mul-euro" value="${fmtN(p)}"></label></div>
    <p class="muted">${sis ? `${g.map((x) => x.ids.length).join(" × ")} = ${plur(c.colonne, "colonna", "colonne")}` : `Multipla di ${plur(g.length, "partita", "partite")}`}</p>${note.map((t) => `<div class="giallo">${esc(t)}</div>`).join("")}
    ${htmlCassa("multiesiti", { pezzi: c.colonne, sistema: sis, resa: c.torna, unita: "a colonna" })}
    <h3>Quanto è probabile</h3>${barra(sis ? "Vincere almeno una colonna" : "Vincere", c.vincere)}${sis ? barra("Riprendere la spesa", c.riprendere) : ""}${barra("Incassare 10 volte la spesa", c.dieci)}
    <div class="si-max"><span>In media torna<small>per ogni euro giocato</small></span><b class="${c.torna < 1 ? "neg" : "pos"}">${euro(c.torna)}</b></div>
    ${unaColonna(c)}<div class="si-max"><span>Incasso massimo<small>${pct(c.pMax)}</small></span><b>${euro(c.max)}</b></div>
    <button type="button" class="primario" data-az="mul-invia" ${g.length < 2 ? "disabled" : ""}>Invia a BankBet</button><button type="button" data-az="mul-copia">Copia le giocate</button>
    <p class="nota">≈ quota stimata dai risultati esatti di Bet365: scrivi quella di Sisal accanto alla scelta.</p></div>`;
}
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
function htmlComandi() {
  const g = giorni(), quante = QUANTE.map((n) => [String(n), String(n)]), n = st.scelte ? "" : String(st.n);
  const voci = [...(g.length > 1 ? [["Giorno", "mul-giorno", [["", "Tutti"], ...g.map((x) => [x, nomeGiorno(x)])], giornoAttivo()]] : []),
    ["Partite", "mul-n", telefono() || !st.scelte ? quante : [["", "a mano"], ...quante], n], ["Scelte per partita", "mul-per", [["1", "1"], ["2", "2"]], String(st.per)]];
  if (!telefono()) return `<div class="si-cm">${voci.map(([t, az, l, v]) => `<label>${t}<select data-cambia="mul-menu" data-a="${az}">${l.map(([k, nome]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(nome)}</option>`).join("")}</select></label>`).join("")}<span class="muted">La seconda scelta copre altri risultati. I punteggi in comune sono evidenziati: se escono, vinci tutte e due.</span></div>`;
  const riassunto = [giornoAttivo() ? nomeGiorno(giornoAttivo()) : "Tutti i giorni", st.scelte ? "partite scelte da te" : `${st.n} partite`, plur(st.per, "scelta per partita", "scelte per partita")].join(" · ");
  return `<div class="intestazione"><h2>Bolletta multi esiti</h2><span class="conteggio">calcio</span></div><details class="rias"${$("cos-multiesiti")?.querySelector(".rias")?.open ? " open" : ""}><summary><span>${esc(riassunto)}</span><b>Cambia</b></summary><div class="si-com">${voci.map(([t, az, l, v]) => `<div><span class="et">${t}</span>${chips(l, v, az)}</div>`).join("")}</div></details>
    <p class="aiuto">La seconda scelta copre altri risultati. I punteggi in comune sono evidenziati: se escono, vinci tutte e due.</p>`;
}
export function renderMulti(forza = false) {
  const box = $("cos-multiesiti"), a = document.activeElement;
  if (!box || (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox")) return; // l'utente sta scrivendo
  leggi();
  if (!partite.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna partita di calcio con le quote che servono."); return; }
  const g = giocate(), aMano = !!st.scelte, cambiate = g.filter((x) => st.mie[x.m.ref]).length;
  const poche = !aMano && g.length < st.n ? `<div class="giallo">Ci sono solo ${plur(g.length, "partita adatta", "partite adatte")}${giornoAttivo() ? " in questo giorno: prova «Tutti»" : ""}.</div>` : "";
  box.innerHTML = `${htmlComandi()}${poche}<div class="gi-w"><div class="gi-due"><div class="gi-tb"><div class="gi-tt"><b>${aMano ? "Partite scelte da te" : "Partite consigliate"}: ${g.length}</b>
      ${cambiate ? '<button type="button" data-az="mul-scelte">Torna alle scelte consigliate</button>' : ""}${aMano ? '<button type="button" data-az="mul-rifai">Torna alle partite consigliate</button>' : ""}<button type="button" class="${elenco ? "on" : ""}" aria-expanded="${elenco}" data-az="mul-elenco">Aggiungi partite</button></div>
      ${elenco ? `<div class="gi-altre"><input type="search" class="si-cerca" data-scrivi="mul-cerca" value="${esc(cerca)}" placeholder="Cerca squadra o campionato" aria-label="Cerca una partita da aggiungere"><div id="mul-lista" class="gi-lista">${htmlAltre()}</div></div>` : ""}
      ${g.map(riga).join("") || vuoto("Nessuna partita scelta: spuntale nell'elenco.")}</div><div class="si-tel">${htmlRiepilogoMulti()}</div></div></div>`;
}

// --- azioni ------------------------------------------------------------------------------------
function ridisegna(el = null) {
  salva();
  const box = $("cos-multiesiti"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `[data-${d.az ? "az" : "cambia"}="${d.az || d.cambia}"]${["k", "n", "v", "a", "ref", "id"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  const su = $("mul-lista")?.scrollTop || 0;
  renderMulti(true);
  if ($("pan-corpo").dataset.scheda === "sistema" && multiAttivo()) $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  if ($("mul-lista")) $("mul-lista").scrollTop = su;
  if (chi) box.querySelector(chi)?.focus({ preventScroll: true });
}
cambi["mul-menu"] = (d, el) => azioni[d.a]({ v: el.value }, el);
azioni["mul-giorno"] = (d, el) => { st.giorno = d.v; st.scelte = null; ridisegna(el); };
azioni["mul-n"] = (d, el) => { if (!d.v) return; st.n = Number(d.v); st.scelte = null; ridisegna(el); };
// Cambiando il numero generale tornano a seguirlo anche le partite in cui la seconda era stata tolta o rimessa.
azioni["mul-per"] = (d, el) => {
  st.per = Number(d.v);
  st.mie = Object.fromEntries(Object.entries(st.mie).filter(([, x]) => x.a).map(([ref, x]) => [ref, { a: x.a }]));
  ridisegna(el);
};
azioni["mul-scelte"] = (d, el) => { st.mie = {}; ridisegna(el); };
azioni["mul-rifai"] = (d, el) => { st.scelte = null; elenco = false; cerca = ""; ridisegna(el); };
azioni["mul-elenco"] = (d, el) => { elenco = !elenco; cerca = ""; ridisegna(el); };
scritture["mul-cerca"] = (d, el) => { cerca = el.value; $("mul-lista").innerHTML = htmlAltre(); };
cambi["mul-partita"] = (d, el) => {
  const s = giocate().map((x) => x.m.ref);
  if (el.checked && s.length >= MAX) { toast(`La bolletta arriva a ${MAX} partite: togline prima una`); el.checked = false; return; }
  st.scelte = el.checked ? [...s, d.k] : s.filter((ref) => ref !== d.k);
  if (!el.checked) elenco = true; // tolta una partita, serve l'elenco per metterne un'altra
  ridisegna(el);
};
cambi["mul-scelta"] = (d, el) => {
  const x = partite.find((y) => y.m.ref === d.ref);
  if (!x) return;
  const [a, b] = idsDi(x), v = el.value, nuova = { ...st.mie[d.ref] };
  if (v === (d.n === "0" ? b : a)) { toast("Questo gruppo è già l'altra scelta della partita"); ridisegna(el); return; }
  if (d.n === "0") { if (v === x.ids[0]) delete nuova.a; else nuova.a = v; } else nuova.b = v === seconda(x.m, a) ? "si" : v;
  if (nuova.b === (st.per === 2 ? "si" : "no")) delete nuova.b; // e' come le altre
  const { [d.ref]: _, ...resto } = st.mie;
  st.mie = Object.keys(nuova).length ? { ...resto, [d.ref]: nuova } : resto;
  ridisegna(el);
};
// Si aspetta che il fuoco sia passato alla casella dopo, cosi' con Tab si scrivono tante quote di fila.
const dopo = () => { salva(); setTimeout(() => ridisegna(document.activeElement)); };
cambi["mul-quota"] = (d, el) => {
  const q = num(el.value), { [d.id]: _, ...resto } = st.quote[d.ref] || {};
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  st.quote = { ...st.quote, [d.ref]: q > 1 ? { ...resto, [d.id]: arrotondaQuota(q) } : resto };
  dopo();
};
usaIn.multiesiti = (v) => { st[sistema(gambe()) ? "cent" : "euro"] = v; salva(); };
cambi["mul-euro"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st[sistema(gambe()) ? "cent" : "euro"] = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi giocare");
  dopo();
};
azioni["mul-invia"] = (d, el) => {
  const prima = giocate().map((x) => x.m.ref).join();
  leggi(); // la pagina puo' essere aperta da ore
  const g = gambe();
  if (g.length < 2 || g.map((x) => x.m.ref).join() !== prima) { toast("Una partita è già iniziata: controlla la bolletta aggiornata"); ridisegna(el); return; }
  apriBankbet(buildUrl(conConto("multiesiti", multiParams(g, puntata(g), { stimata: (m, id) => !mia(m, id), vincere: contiMulti(g, puntata(g)).vincere }))), toast);
};
azioni["mul-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoGiocata(gambe()).replaceAll(" (fissa)", "")); toast("Giocate copiate"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
