// Crea bolletta, scheda «Favorite»: le favorite convenienti di pallavolo in bollette da 2 a 5 partite. Stessa struttura di js/ui/set.js.
import { $, esc, state, load, save, azioni, cambi, disegna, toast, linkPartita, nomeLega, vuoto, scheletro, telefono, fmtN, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num } from "../slip.js";
import { MIN_BOLLETTA } from "../girevole.js";
import { buildUrl, slipParams } from "../bankbet.js";
import { PARTITE, BOLLETTE, QUOTA_AUTO, favorite, conQuote, buone, componi, gambeDi, testoCombinate } from "../combinate.js";
import { pct, euro, barra, combinateAttivo } from "./sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

// Nel browser: n = partite per bolletta (0 = automatico), quante = bollette, fuori = partite tolte a mano, quote = {partita: quota scritta}, euro = a bolletta.
const st = { n: 0, quante: 1, giorno: null, fuori: [], quote: {}, euro: 1, ...load("pronos.combinate", {}) };
const salva = () => save("pronos.combinate", st);
let tutte = [], calcolate = -1;

function leggi() {
  if (calcolate !== state.calcolato) {
    calcolate = state.calcolato;
    const l = favorite(state.grezze.find((s) => s.id === "volley_tutte")), vive = new Set(l.map((m) => m.ref));
    tutte = filtraPerLega(l, new Set(state.legheSel));
    if (vive.size) { // senza dati non si tocca niente
      st.quote = Object.fromEntries(Object.entries(st.quote).filter(([ref]) => vive.has(ref)));
      st.fuori = st.fuori.filter((ref) => vive.has(ref));
    }
  }
  tutte = tutte.filter((m) => !iniziata(m.quando));
}
const partite = () => conQuote(tutte, st.quote);
const giorni = () => [...new Set(partite().filter((m) => mostra(m)).map((m) => m.giorno))].sort();
// In elenco le convenienti e quelle con una quota scritta a mano, che si vedono anche se sotto la minima.
const mostra = (m) => buone([m]).length > 0 || m.mia;
const giorno = () => { const g = giorni(); return g.includes(st.giorno) ? st.giorno : g.find((x) => buone(partite().filter((m) => m.giorno === x)).length > 1) ?? g[0] ?? ""; };
const delGiorno = () => partite().filter((m) => m.giorno === giorno() && mostra(m)).sort((a, b) => b.p * b.q - a.p * a.q);
const bollette = () => componi(delGiorno().filter((m) => !st.fuori.includes(m.ref)), st.n, st.quante);
const nomePartita = (m) => { const p = state.partiteTutte.find((x) => x.sport === "Pallavolo" && x.partita === m.partita && x.giorno === m.giorno); return p ? linkPartita(p.ref, m.partita) : `<b>${esc(m.partita)}</b>`; };
const minima = (m) => Math.ceil(100 / m.p - 1e-9) / 100;
const media = (l) => l.reduce((a, b) => a + b.resa, 0) / l.length;

// --- pagina ------------------------------------------------------------------------------------
function riga(m, l) {
  const i = l.findIndex((b) => b.gambe.some((x) => x.ref === m.ref)), fuori = st.fuori.includes(m.ref), bassa = m.q < minima(m);
  return `<div class="pa-r co-r${i < 0 ? " co-no" : ""}"><input type="checkbox" data-cambia="com-partita" data-k="${esc(m.ref)}" ${fuori ? "" : "checked"} aria-label="${esc(`Usa ${m.partita}`)}"><time>${m.quando.slice(11, 16)}</time>
    <div class="gi-n">${nomePartita(m)}<small>${esc(nomeLega(m.lega))}</small><small>Vince ${esc(m.fav)}</small>${bassa ? `<small class="se-no">Sotto la quota minima ${fmtN(minima(m))}: non si gioca</small>` : ""}</div>
    <span class="pa-x"><small>prob.</small>${Math.round(m.p * 100)}%</span>
    <label class="pa-q"><small>${m.mia ? "Tua quota" : `Quota${m.book ? ` ${esc(m.book.replace(/\.it$/, ""))}` : ""}`}</small><input inputmode="decimal" autocomplete="off" data-cambia="com-quota" data-ref="${esc(m.ref)}" value="${fmtN(m.q)}" aria-label="${esc(`Quota di ${m.fav}, minima ${fmtN(minima(m))}`)}"></label>
    <span class="pa-a"><small>bolletta</small>${i < 0 ? "–" : l.length > 1 ? i + 1 : "sì"}</span></div>`;
}
function htmlBollette(l) {
  return l.map((b, n) => `<div class="pa-c co-b"><span class="pa-n">${n + 1}</span><span class="pa-d">${b.gambe.map((m) => `<span>${esc(m.partita)} <b>${esc(m.fav)}</b> ${fmtN(m.q)}</span>`).join("")}</span>
    <span class="pa-v"><b>${euro(b.quota * st.euro)}</b><small>quota ${fmtN(b.quota)} · ${pct(b.p)}</small><button type="button" class="piccolo primario" data-az="com-invia" data-n="${n}">Invia a BankBet</button></span></div>`).join("");
}
export function htmlRiepilogoCombinate() {
  leggi();
  const l = bollette(), n = l.length, testa = `<h3>${n > 1 ? `Le tue ${n} bollette` : "La tua bolletta"}</h3>`;
  if (!n) return `<div class="si-ri">${testa}<p class="muted">Non ci sono abbastanza partite.</p></div>`;
  const almeno = 1 - l.reduce((a, b) => a * (1 - b.p), 1), q = l.map((b) => b.quota * st.euro);
  return `<div class="si-ri">${testa}<div class="si-sp"><div><small>Spesa</small><b>${euro(st.euro * n)}</b></div><label>${n > 1 ? "€ a bolletta" : "€ puntati"}<input inputmode="decimal" autocomplete="off" data-cambia="com-euro" value="${fmtN(st.euro)}"></label></div>
    <p class="muted">${l.map((b) => plur(b.gambe.length, "partita", "partite")).join(" + ")}</p>${st.euro < MIN_BOLLETTA ? `<div class="giallo">Sotto ${euro(MIN_BOLLETTA)}: è il minimo di Sisal per una multipla.</div>` : ""}
    ${htmlCassa("combinate", { pezzi: n, separate: n, resa: media(l), unita: "a bolletta" })}
    <h3>Quanto è probabile</h3>${barra(n > 1 ? "Vincere almeno una bolletta" : "Vincere", almeno)}${n > 1 ? barra("Vincerle tutte", l.reduce((a, b) => a * b.p, 1)) : ""}
    <div class="si-max"><span>${n > 1 ? "Incasso di una bolletta" : "Incasso"}</span><b>${euro(Math.min(...q))}${Math.max(...q) - Math.min(...q) > 0.004 ? ` – ${euro(Math.max(...q))}` : ""}</b></div>
    <div class="si-max"><span>In media torna<small>per ogni euro, con le nostre probabilità</small></span><b class="${media(l) < 1 ? "neg" : "pos"}">${euro(media(l))}</b></div>
    ${n > 1 ? "" : '<button type="button" class="primario" data-az="com-invia" data-n="0">Invia a BankBet</button>'}<button type="button" data-az="com-copia">Copia ${n > 1 ? "le bollette" : "la bolletta"}</button>
    <p class="nota">Basta una favorita persa e la bolletta è persa: più partite metti, più la quota sale e la probabilità scende. Controlla ogni quota prima di giocare.</p></div>`;
}
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
function htmlComandi() {
  const g = giorni(), auto = `Le favorite convenienti dello stesso giorno, prima quelle che rendono di più. «Automatico» aggiunge partite fino a quota ${fmtN(QUOTA_AUTO)}, da 2 a 5. Nessuna partita sta in due bollette.`;
  const voci = [...(g.length > 1 ? [["Giorno", "com-giorno", g.map((x) => [x, nomeGiorno(x)]), giorno()]] : []), ["Partite per bolletta", "com-n", [["0", "Automatico"], ...PARTITE.map((n) => [String(n), String(n)])], String(st.n)],
    ["Bollette", "com-quante", BOLLETTE.map((n) => [String(n), String(n)]), String(st.quante)]];
  if (!telefono()) return `<div class="si-cm">${voci.map(([t, az, l, v]) => `<label>${t}<select data-cambia="com-menu" data-a="${az}">${l.map(([k, nome]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(nome)}</option>`).join("")}</select></label>`).join("")}<span class="muted">${auto}</span></div>`;
  const riassunto = [nomeGiorno(giorno()), st.n ? `${st.n} partite` : "partite in automatico", plur(st.quante, "bolletta", "bollette")].join(" · ");
  return `<div class="intestazione"><h2>Favorite</h2><span class="conteggio">pallavolo</span></div><details class="rias"${$("cos-combinate")?.querySelector(".rias")?.open ? " open" : ""}><summary><span>${esc(riassunto)}</span><b>Cambia</b></summary><div class="si-com">${voci.map(([t, az, l, v]) => `<div><span class="et">${t}</span>${chips(l, v, az)}</div>`).join("")}</div></details><p class="aiuto">${auto}</p>`;
}
function avviso(l, tot) {
  if (l.length >= st.quante) return "";
  if (!l.length) return `<div class="giallo">${tot < 2 ? "Serve un'altra favorita conveniente in questo giorno: per ora non c'è una bolletta da proporre." : `Le partite usabili sono ${tot}: ne servono ${st.n || 2} per una bolletta.`}</div>`;
  return `<div class="giallo">Le partite bastano per ${plur(l.length, "bolletta", "bollette")}, non per ${st.quante}.</div>`;
}
export function renderCombinate(forza = false) {
  const box = $("cos-combinate"), a = document.activeElement;
  if (!box || (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox")) return; // l'utente sta scrivendo
  leggi();
  const g = delGiorno();
  if (!g.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna favorita conveniente di pallavolo ancora da giocare."); return; }
  const l = bollette(), usabili = buone(g).filter((m) => !st.fuori.includes(m.ref)).length;
  box.innerHTML = `${htmlComandi()}${avviso(l, usabili)}<div class="gi-w"><div class="gi-due"><div class="gi-tb"><div class="gi-tt"><b>Favorite convenienti: ${g.length}</b>${g.some((m) => st.fuori.includes(m.ref) || m.mia) ? '<button type="button" data-az="com-rifai">Rimetti tutto</button>' : ""}</div>${g.map((m) => riga(m, l)).join("")}</div>
    <div class="si-tel">${htmlRiepilogoCombinate()}</div>${l.length > 1 ? `<div class="gi-bo"><div class="gi-tb"><div class="gi-tt"><b>Le bollette: ${l.length}</b></div>${htmlBollette(l)}</div></div>` : ""}</div></div>`;
}

// --- azioni ------------------------------------------------------------------------------------
function ridisegna(el = null) {
  salva();
  const box = $("cos-combinate"), d = el?.dataset || {};
  const chi = d.az || d.cambia ? `[data-${d.az ? "az" : "cambia"}="${d.az || d.cambia}"]${["k", "n", "v", "a", "ref"].filter((x) => d[x] !== undefined).map((x) => `[data-${x}="${CSS.escape(d[x])}"]`).join("")}` : null;
  renderCombinate(true);
  if ($("pan-corpo").dataset.scheda === "sistema" && combinateAttivo()) $("pan-corpo").dataset.forza = "1";
  disegna.multipla();
  if (chi) box.querySelector(chi)?.focus({ preventScroll: true });
}
usaIn.combinate = (v) => { st.euro = v; salva(); };
cambi["com-menu"] = (d, el) => azioni[d.a]({ v: el.value }, el);
azioni["com-giorno"] = (d, el) => { st.giorno = d.v; ridisegna(el); };
azioni["com-n"] = (d, el) => { st.n = Number(d.v); ridisegna(el); };
azioni["com-quante"] = (d, el) => { st.quante = Number(d.v); ridisegna(el); };
azioni["com-rifai"] = (d, el) => { const g = new Set(delGiorno().map((m) => m.ref)); st.fuori = st.fuori.filter((r) => !g.has(r)); st.quote = Object.fromEntries(Object.entries(st.quote).filter(([r]) => !g.has(r))); ridisegna(el); };
cambi["com-partita"] = (d, el) => { st.fuori = el.checked ? st.fuori.filter((r) => r !== d.k) : [...st.fuori, d.k]; ridisegna(el); };
// Si aspetta che il fuoco sia passato alla casella dopo, cosi' con Tab si scrivono tante quote di fila.
const dopo = () => { salva(); setTimeout(() => ridisegna(document.activeElement)); };
cambi["com-quota"] = (d, el) => {
  const q = num(el.value), { [d.ref]: _, ...resto } = st.quote;
  if (el.value.trim() && !(q > 1)) toast("La quota deve essere un numero maggiore di 1");
  st.quote = q > 1 ? { ...resto, [d.ref]: Math.round(q * 100) / 100 } : resto; // casella vuota: torna quella della VM
  dopo();
};
cambi["com-euro"] = (d, el) => {
  const v = num(el.value);
  if (v >= 0.01) st.euro = Math.round(v * 100) / 100; else toast("Scrivi quanti euro vuoi giocare");
  dopo();
};
const firma = (l) => l.map((b) => b.gambe.map((m) => m.ref).join()).join("|");
azioni["com-invia"] = (d, el) => {
  const prima = firma(bollette());
  leggi(); // la pagina puo' essere aperta da ore
  const l = bollette(), b = l[Number(d.n)];
  if (!b || firma(l) !== prima) { toast("Una partita è già iniziata: controlla le bollette aggiornate"); ridisegna(el); return; }
  const g = b.gambe[0].giorno, ev = `Favorite pallavolo ${g.slice(8, 10)}/${g.slice(5, 7)}${l.length > 1 ? `, bolletta ${Number(d.n) + 1} di ${l.length}` : ` (${b.gambe.length} partite)`}`;
  window.open(buildUrl(conConto("combinate", { ...slipParams(gambeDi(b), new Date(), st.euro), ev, tags: "favorite volley app" })), "_blank", "noopener");
};
azioni["com-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoCombinate(bollette())); toast("Copiato"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
