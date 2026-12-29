// Crea bolletta, scheda «Favorite»: le favorite convenienti di pallavolo in bollette da 2 a 5 partite. Stessa struttura di js/ui/set.js.
import { $, esc, state, load, save, azioni, cambi, disegna, toast, linkPartita, nomeLega, vuoto, scheletro, telefono, fmtN, plur } from "./base.js";
import { iniziata, nomeGiorno } from "../model.js";
import { filtraPerLega } from "../leghe.js";
import { num } from "../slip.js";
import { MIN_BOLLETTA } from "../girevole.js";
import { buildUrl, slipParams, MAX_GAMBE } from "../bankbet.js";
import { PARTITE, BOLLETTE, QUOTA_AUTO, favorite, conQuote, buone, componi, aMano, sposta, gambeDi, testoCombinate } from "../combinate.js";
import { pct, euro, barra, combinateAttivo } from "./sistema.js";
import { htmlCassa, usaIn, conConto } from "./cassa.js";

// Nel browser: n = partite per bolletta (0 = consigliate, quante ne servono per la quota "meta"), quante = bollette, quote = {partita: quota scritta},
// euro = a bolletta, scelte = {giorno, l: [[partite della prima bolletta], ...]} se le ha cambiate a mano, null = quelle consigliate.
const st = { n: 0, quante: 1, meta: QUOTA_AUTO, giorno: null, scelte: null, quote: {}, euro: 1, ...load("pronos.combinate", {}) };
const salva = () => save("pronos.combinate", st);
let tutte = [], calcolate = -1;

function leggi() {
  if (calcolate !== state.calcolato) {
    calcolate = state.calcolato;
    const l = favorite(state.grezze.find((s) => s.id === "volley_tutte")), vive = new Set(l.map((m) => m.ref));
    tutte = filtraPerLega(l, new Set(state.legheSel));
    if (vive.size) { // senza dati non si tocca niente
      st.quote = Object.fromEntries(Object.entries(st.quote).filter(([ref]) => vive.has(ref)));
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
const mano = () => st.scelte?.giorno === giorno() && aMano(delGiorno(), st.scelte.l).some((b) => b.gambe.length);
const consigliate = () => componi(delGiorno(), st.n, st.quante, st.meta);
// Con il loro numero (n); a mano una bolletta puo' essere vuota e non si mostra.
const bollette = () => (mano() ? aMano(delGiorno(), st.scelte.l) : consigliate()).map((b, n) => ({ ...b, n })).filter((b) => b.gambe.length);
const corta = (l) => l.some((b) => b.gambe.length < 2);
const nomePartita = (m) => { const p = state.partiteTutte.find((x) => x.sport === "Pallavolo" && x.partita === m.partita && x.giorno === m.giorno); return p ? linkPartita(p.ref, m.partita) : `<b>${esc(m.partita)}</b>`; };
const minima = (m) => Math.ceil(100 / m.p - 1e-9) / 100;
const media = (l) => l.reduce((a, b) => a + b.resa, 0) / l.length;

// --- pagina ------------------------------------------------------------------------------------
function riga(m, l) {
  const b = l.find((x) => x.gambe.some((g) => g.ref === m.ref)), bassa = m.q < minima(m);
  return `<div class="pa-r co-r${b ? "" : " co-no"}"><input type="checkbox" data-cambia="com-partita" data-k="${esc(m.ref)}" ${b ? "checked" : ""} aria-label="${esc(`Gioca ${m.partita}`)}"><time>${m.quando.slice(11, 16)}</time>
    <div class="gi-n">${nomePartita(m)}<small>${esc(nomeLega(m.lega))}</small><small>Vince <b>${esc(m.fav)}</b></small>${bassa ? `<small class="se-no">Sotto la quota minima ${fmtN(minima(m))}: non conviene</small>` : ""}</div>
    <span class="pa-x"><small>prob.</small>${Math.round(m.p * 100)}%</span>
    <label class="pa-q"><small>${m.mia ? "Tua quota" : `Quota${m.book ? ` ${esc(m.book.replace(/\.it$/, ""))}` : ""}`}</small><input inputmode="decimal" autocomplete="off" data-cambia="com-quota" data-ref="${esc(m.ref)}" value="${fmtN(m.q)}" aria-label="${esc(`Quota di ${m.fav}, minima ${fmtN(minima(m))}`)}"></label>
    ${st.quante > 1 ? `<label class="pa-a co-s"><small>bolletta</small><select data-cambia="com-sposta" data-k="${esc(m.ref)}" aria-label="${esc(`Bolletta di ${m.partita}`)}"><option value="-1">–</option>${Array.from({ length: st.quante }, (_, n) => `<option value="${n}"${b?.n === n ? " selected" : ""}>${n + 1}</option>`).join("")}</select></label>` : ""}</div>`;
}
// Prima le partite da giocare, bolletta per bolletta, poi le altre.
function htmlPartite(g, l) {
  const altre = g.filter((m) => !l.some((b) => b.gambe.some((x) => x.ref === m.ref)));
  return `${l.map((b) => `<div class="gi-tb co-b"><div class="gi-tt co-si"><b>Da giocare${st.quante > 1 ? `, bolletta ${b.n + 1}` : ""}: ${plur(b.gambe.length, "partita", "partite")}</b><span>quota ${fmtN(b.quota)} · ${pct(b.p)}</span>${l.length > 1 ? `<button type="button" data-az="com-invia" data-n="${b.n}" ${b.gambe.length < 2 ? "disabled" : ""}>Invia a BankBet</button><button type="button" data-az="com-piano" data-n="${b.n}">In un Masaniello o ciclo</button>` : ""}</div>${b.gambe.map((m) => riga(m, l)).join("")}</div>`).join("")}
    ${altre.length ? `<div class="gi-tb"><div class="gi-tt"><b>Non in bolletta: ${plur(altre.length, "partita", "partite")}</b><span class="muted">spuntane una per aggiungerla</span></div>${altre.map((m) => riga(m, l)).join("")}</div>` : ""}`;
}
export function htmlRiepilogoCombinate() {
  leggi();
  const l = bollette(), n = l.length, testa = `<h3>${n > 1 ? `Le tue ${n} bollette` : "La tua bolletta"}</h3>`;
  if (!n || corta(l)) return `<div class="si-ri">${testa}<p class="muted">${n ? "Ogni bolletta deve avere almeno due partite: aggiungine una." : "Non ci sono abbastanza partite."}</p></div>`;
  const almeno = 1 - l.reduce((a, b) => a * (1 - b.p), 1), q = l.map((b) => b.quota * st.euro);
  return `<div class="si-ri">${testa}<div class="si-sp"><div><small>Spesa</small><b>${euro(st.euro * n)}</b></div><label>${n > 1 ? "€ a bolletta" : "€ puntati"}<input inputmode="decimal" autocomplete="off" data-cambia="com-euro" value="${fmtN(st.euro)}"></label></div>
    <p class="muted">${l.map((b) => plur(b.gambe.length, "partita", "partite")).join(" + ")}</p>${st.euro < MIN_BOLLETTA ? `<div class="giallo">Sotto ${euro(MIN_BOLLETTA)}: è il minimo di Sisal per una multipla.</div>` : ""}
    ${htmlCassa("combinate", { pezzi: n, separate: n, resa: media(l), unita: "a bolletta" })}
    <h3>Quanto è probabile</h3>${barra(n > 1 ? "Vincere almeno una bolletta" : "Vincere", almeno)}${n > 1 ? barra("Vincerle tutte", l.reduce((a, b) => a * b.p, 1)) : ""}
    <div class="si-max"><span>${n > 1 ? "Incasso di una bolletta" : "Incasso"}</span><b>${euro(Math.min(...q))}${Math.max(...q) - Math.min(...q) > 0.004 ? ` – ${euro(Math.max(...q))}` : ""}</b></div>
    <div class="si-max"><span>In media torna<small>per ogni euro, con le nostre probabilità</small></span><b class="${media(l) < 1 ? "neg" : "pos"}">${euro(media(l))}</b></div>
    ${n > 1 ? "" : `<button type="button" class="primario" data-az="com-invia" data-n="${l[0].n}">Invia a BankBet</button><button type="button" data-az="com-piano" data-n="${l[0].n}">In un Masaniello o ciclo</button>`}<button type="button" data-az="com-copia">Copia ${n > 1 ? "le bollette" : "la bolletta"}</button>
    <p class="nota">Basta una favorita persa e la bolletta è persa: più partite metti, più la quota sale e la probabilità scende. Controlla ogni quota prima di giocare.</p></div>`;
}
const chips = (l, sel, az) => `<div class="chips">${l.map(([v, t]) => `<button type="button" class="chip ${sel === v ? "on" : ""}" aria-pressed="${sel === v}" data-az="${az}" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div>`;
function htmlComandi() {
  const g = giorni(), m = mano(), cons = componi(delGiorno(), 0, st.quante, st.meta).map((b) => b.gambe.length).join(" + ");
  const auto = m ? "Partite scelte da te. Per tornare a quelle consigliate premi «Rimetti le consigliate»." : `Metto in bolletta le favorite che rendono di più${st.n ? "" : `, da 2 a 5: quante ne servono per arrivare a quota ${fmtN(st.meta)}`}. Con le spunte aggiungi o togli le partite.`;
  const voci = [...(g.length > 1 ? [["Giorno", "com-giorno", g.map((x) => [x, nomeGiorno(x)]), giorno()]] : []), ["Partite per bolletta", "com-n", [...(m ? [["", "a mano"]] : []), ["0", `Consigliate${cons ? ` (${cons})` : ""}`], ...PARTITE.map((n) => [String(n), String(n)])], m ? "" : String(st.n)],
    ["Bollette", "com-quante", BOLLETTE.map((n) => [String(n), String(n)]), String(st.quante)]];
  const meta = `<input class="co-m" inputmode="decimal" autocomplete="off" data-cambia="com-meta" value="${fmtN(st.meta)}" aria-label="Quota da raggiungere">`;
  if (!telefono()) return `<div class="si-cm">${voci.map(([t, az, l, v]) => `<label>${t}<select data-cambia="com-menu" data-a="${az}">${l.map(([k, nome]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(nome)}</option>`).join("")}</select></label>`).join("")}<label>Quota da raggiungere${meta}</label><span class="muted">${auto}</span></div>`;
  const riassunto = [nomeGiorno(giorno()), m ? "partite scelte da te" : st.n ? `${st.n} partite` : `quota ${fmtN(st.meta)}`, plur(st.quante, "bolletta", "bollette")].join(" · ");
  return `<div class="intestazione"><h2>Favorite</h2><span class="conteggio">pallavolo</span></div><details class="rias"${$("cos-combinate")?.querySelector(".rias")?.open ? " open" : ""}><summary><span>${esc(riassunto)}</span><b>Cambia</b></summary><div class="si-com">${voci.map(([t, az, l, v]) => `<div><span class="et">${t}</span>${chips(l.filter(([k]) => k), v, az)}</div>`).join("")}<div><span class="et">Quota da raggiungere</span>${meta}</div></div></details><p class="aiuto">${auto}</p>`;
}
function avviso(l, tot) {
  const giallo = (t) => `<div class="giallo">${t}</div>`;
  if (mano()) return corta(l) ? giallo("Ogni bolletta deve avere almeno due partite.") : "";
  if (!l.length) return giallo(tot < 2 ? "Serve un'altra favorita conveniente in questo giorno: per ora non c'è una bolletta da proporre." : `Le partite convenienti sono ${tot}: ne servono ${st.n || 2} per una bolletta.`);
  if (l.length < st.quante) return giallo(`Le partite bastano per ${plur(l.length, "bolletta", "bollette")}, non per ${st.quante}: abbassa ${st.n ? "le partite per bolletta" : "la quota da raggiungere"} o spostale a mano.`);
  const sotto = st.n ? [] : l.filter((b) => b.quota < st.meta - 1e-9);
  return sotto.length ? giallo(`${l.length > 1 ? `La bolletta ${sotto.map((b) => b.n + 1).join(" e la ")} non arriva` : "Non si arriva"} a quota ${fmtN(st.meta)}: ${sotto[0].gambe.length === PARTITE.at(-1) ? `ne metto al massimo ${PARTITE.at(-1)}. Se vuoi, aggiungine altre a mano` : "non ci sono altre favorite convenienti"}.`) : "";
}
export function renderCombinate(forza = false) {
  const box = $("cos-combinate"), a = document.activeElement;
  if (!box || (!forza && box.contains(a) && a.tagName === "INPUT" && a.type !== "checkbox")) return; // l'utente sta scrivendo
  leggi();
  const g = delGiorno();
  if (!g.length) { box.innerHTML = state.caricamento ? scheletro() : vuoto("Nessuna favorita conveniente di pallavolo ancora da giocare."); return; }
  const l = bollette();
  box.innerHTML = `${htmlComandi()}${avviso(l, buone(g).length)}${mano() || g.some((m) => m.mia) ? '<div class="azioni co-az"><button type="button" data-az="com-rifai">Rimetti le consigliate</button></div>' : ""}<div class="gi-w"><div class="gi-due"><div class="co-l">${htmlPartite(g, l)}</div>
    <div class="si-tel">${htmlRiepilogoCombinate()}</div></div></div>`;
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
azioni["com-n"] = (d, el) => { if (d.v !== "") { st.n = Number(d.v); st.scelte = null; } ridisegna(el); };
azioni["com-quante"] = (d, el) => { st.quante = Number(d.v); st.scelte = null; ridisegna(el); };
azioni["com-rifai"] = (d, el) => { const g = new Set(delGiorno().map((m) => m.ref)); st.scelte = null; st.quote = Object.fromEntries(Object.entries(st.quote).filter(([r]) => !g.has(r))); ridisegna(el); };
// Da qui in poi le partite sono quelle scelte a mano: si parte dalle bollette che si vedono.
function metti(ref, n) {
  const l = bollette(), scelte = Array.from({ length: st.quante }, (_, i) => l.find((b) => b.n === i)?.gambe.map((m) => m.ref) || []);
  if (n >= 0 && scelte[n].length >= MAX_GAMBE) { toast(`BankBet legge al massimo ${MAX_GAMBE} partite per bolletta`); return; }
  st.scelte = { giorno: giorno(), l: sposta(scelte, ref, n) };
}
// Con la spunta la partita va nella bolletta che ne ha meno.
cambi["com-partita"] = (d, el) => {
  const l = bollette(), quante = (n) => l.find((b) => b.n === n)?.gambe.length || 0;
  metti(d.k, el.checked ? Array.from({ length: st.quante }, (_, n) => n).sort((a, b) => quante(a) - quante(b))[0] : -1);
  ridisegna(el);
};
cambi["com-sposta"] = (d, el) => { metti(d.k, Number(el.value)); ridisegna(el); };
cambi["com-meta"] = (d, el) => {
  const q = num(el.value);
  if (q > 1 && q <= 100) { st.meta = Math.round(q * 100) / 100; st.n = 0; st.scelte = null; } else toast("La quota da raggiungere deve essere maggiore di 1");
  dopo();
};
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
  const l = bollette(), b = l.find((x) => x.n === Number(d.n));
  if (!b || b.gambe.length < 2 || firma(l) !== prima) { toast("Una partita è già iniziata: controlla le bollette aggiornate"); ridisegna(el); return; }
  const g = b.gambe[0].giorno, ev = `Favorite pallavolo ${g.slice(8, 10)}/${g.slice(5, 7)}${l.length > 1 ? `, bolletta ${b.n + 1} di ${st.quante}` : ` (${b.gambe.length} partite)`}`;
  window.open(buildUrl(conConto("combinate", { ...slipParams(gambeDi(b), new Date(), st.euro), ev, tags: "favorite volley app" })), "_blank", "noopener");
};
azioni["com-piano"] = (d) => { leggi(); const b = bollette().find((x) => x.n === Number(d.n)); if (b) disegna.versoMultipla(gambeDi(b)); };
azioni["com-copia"] = async () => {
  try { await navigator.clipboard.writeText(testoCombinate(bollette())); toast("Copiato"); } catch { toast("Copia non riuscita: il browser non lo permette"); }
};
