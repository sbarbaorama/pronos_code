// Barra della strategia attiva e pannello per cambiarne i criteri: la stessa in Oggi, nelle sezioni e in Crea bolletta.
import { $, esc, state, save, azioni, cambi, scritture, disegna, toast, chiedi, plur, ICONE } from "./base.js";
import { normalizza, iniziali, descrivi, applica, consigli, ORDINI, SENZA_MAX } from "../strategia.js";
import { mercatiPerSport, cambia, descrivi as descriviTipi, esitiDi, esitiScelti, cambiaEsito } from "../tipi.js";
import { load } from "./base.js";
import { scriviQuota } from "../slip.js";

// Strategie salvate: {attiva, elenco}. Alla prima apertura nascono dai criteri di prima (Bolletta automatica e tipi).
function carica() {
  const s = load("pronos.strategie", null);
  if (s?.elenco?.length) return { attiva: s.attiva, elenco: s.elenco.map(normalizza) };
  // i vecchi filtri su quota, probabilita', valore e accordo ora fanno parte della strategia: si tolgono dai filtri
  const via = { quotaMin: "", quotaMax: "", senzaQuota: false, probMin: "", probMax: "", valoreMin: "", consensoMin: "", senzaContrasti: false, mercati: [] };
  state.fil = { ...state.fil, ...via };
  save("pronos.filtri", state.fil);
  const nuove = iniziali({ auto: state.auto, tipi: state.tipi });
  save("pronos.strategie", nuove);
  return nuove;
}
state.strat = carica();
const salva = () => save("pronos.strategie", state.strat);
export const attiva = () => state.strat.elenco.find((x) => x.nome === state.strat.attiva) || state.strat.elenco[0];

const QMAX = 5; // il cursore della quota arriva a 5,00: oltre vuol dire "senza limite"
const fmtQ = (q) => (q > QMAX ? "senza limite" : scriviQuota(q));

// Quanti consigli darebbe la strategia (una scelta per partita) e su quante scelte.
const conta = (s) => `${plur(consigli(state.pool, s).length, "consiglio", "consigli")} · ${plur(applica(state.pool, s).length, "scelta", "scelte")}`;

// Barra: menu della strategia, criteri in breve, pulsante per cambiarli. extra: controlli in piu' della vista.
export function barra(extra = "") {
  const s = attiva(), aperto = state.stratAperta;
  return `<div class="strat"><div class="strat-barra"><label class="strat-nome"><span>Strategia</span><select data-cambia="strat-scegli" aria-label="Strategia attiva">${state.strat.elenco.map((x) => `<option${x.nome === s.nome ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>
    <span class="strat-criteri">${descrivi(s).map((t) => `<span class="crit">${esc(t)}</span>`).join("")}</span><span class="grow"></span>${extra}
    <button type="button" data-az="strat-apri" aria-expanded="${aperto}">${aperto ? "Chiudi" : "Modifica"}</button></div>${aperto ? editor(s) : ""}</div>`;
}

function editor(s) {
  const per = mercatiPerSport(state.pool), t = s.tipi;
  const sport = ["Calcio", "Basket", "Pallavolo", ...Object.keys(per).filter((x) => !["Calcio", "Basket", "Pallavolo"].includes(x))].filter((x) => per[x] || t[x]);
  const mercati = (x) => [...(per[x] || []), ...(t[x] || []).filter((m) => !(per[x] || []).some(([y]) => y.toLowerCase() === m.toLowerCase())).map((m) => [m, 0])];
  const chip = (x, v, testo, on, n = "") => `<button type="button" class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-az="strat-tipo" data-s="${esc(x)}" data-v="${esc(v)}">${esc(testo)}${n ? ` <small>${n}</small>` : ""}</button>`;
  const cursore = (k, min, max, passo, v, testo) => `<label class="cursore"><span>${testo} <b data-val="${k}">${k.startsWith("quota") ? fmtQ(v) : `${v}%`}</b></span>
    <input type="range" min="${min}" max="${max}" step="${passo}" value="${Math.min(max, v)}" data-scrivi="strat-cursore" data-cambia="strat-campo" data-k="${k}"></label>`;
  return `<div class="strat-ed" id="strat-ed">
    <div class="strat-griglia">
      <div><h4>Probabilità del modello</h4>${cursore("probMin", 0, 100, 5, s.probMin, "da")}${cursore("probMax", 0, 100, 5, s.probMax, "a")}</div>
      <div><h4>Quota</h4>${cursore("quotaMin", 1, QMAX, 0.05, s.quotaMin, "da")}${cursore("quotaMax", 1, QMAX + 0.05, 0.05, s.quotaMax >= SENZA_MAX ? QMAX + 0.05 : s.quotaMax, "a")}
        <label class="spunta"><input type="checkbox" data-cambia="strat-campo" data-k="soloConQuota" ${s.soloConQuota ? "checked" : ""}> Solo scelte con quota</label></div>
      <div><h4>Valore e accordo</h4>
        <label class="riga-campo">Valore almeno<select data-cambia="strat-campo" data-k="valoreMin">${[["", "qualsiasi"], ["0", "0% (quota giusta)"], ["5", "+5%"], ["10", "+10%"], ["20", "+20%"]].map(([v, x]) => `<option value="${v}"${String(s.valoreMin ?? "") === v ? " selected" : ""}>${x}</option>`).join("")}</select></label>
        <label class="riga-campo">Sezioni d'accordo<select data-cambia="strat-campo" data-k="consensoMin">${[1, 2, 3, 4].map((v) => `<option value="${v}"${s.consensoMin === v ? " selected" : ""}>${v === 1 ? "qualsiasi" : `almeno ${v}`}</option>`).join("")}</select></label>
        <label class="spunta"><input type="checkbox" data-cambia="strat-campo" data-k="evitaContrasti" ${s.evitaContrasti ? "checked" : ""}> Escludi le scelte in contrasto</label>
        <label class="riga-campo">Ordina i consigli per<select data-cambia="strat-campo" data-k="ordine">${Object.entries(ORDINI).map(([v, x]) => `<option value="${v}"${s.ordine === v ? " selected" : ""}>${x}</option>`).join("")}</select></label></div>
    </div>
    <h4>Tipi di scommessa <small>${esc(descriviTipi(t) || "tutti i mercati")}</small></h4>
    <p class="aiuto">Scegli uno o più mercati: sotto compaiono i loro esiti (Over 2.5, No Goal, corner Over, 1-X-2…) per tenerne solo alcuni.</p>
    <div class="tipi-righe">${sport.map((x) => { const l = t[x], tutti = !Array.isArray(l), nessuno = Array.isArray(l) && !l.length;
      return `<div class="tipi-riga"><span class="tipi-sport">${ICONE[x] || ""} ${esc(x)}</span><div class="chips">${chip(x, "tutti", "Tutti", tutti)}${mercati(x).map(([m, n]) => chip(x, m, m, !tutti && l.some((y) => y.toLowerCase() === m.toLowerCase()), n)).join("")}${chip(x, "nessuno", "Escludi", nessuno)}</div>${!tutti ? l.map((m) => esitiRiga(s, x, m)).join("") : ""}</div>`; }).join("") || '<p class="aiuto">I mercati compaiono quando arrivano i pronostici.</p>'}</div>
    <div class="strat-piede"><span class="conteggio" id="strat-conta">Con questi criteri oggi: ${conta(s)}</span><span class="grow"></span>
      <button type="button" class="piccolo" data-az="strat-nuova">Salva come nuova…</button><button type="button" class="piccolo" data-az="strat-rinomina">Rinomina</button>
      ${state.strat.elenco.length > 1 ? '<button type="button" class="piccolo" data-az="strat-elimina">Elimina</button>' : ""}</div>
    <p class="aiuto">Le modifiche valgono subito per Oggi, Crea bolletta, la Bolletta automatica e le sezioni che usano la strategia. Le probabilità sono stime dei modelli.</p></div>`;
}

// Esiti di un mercato scelto: "Tutti" o solo alcuni, con quante scelte ha ciascuno adesso.
function esitiRiga(s, sport, mercato) {
  const scelti = esitiScelti(s.esiti, sport, mercato) || [], tutti = !scelti.length;
  const voci = [...esitiDi(state.pool, sport, mercato), ...scelti.filter((e) => !esitiDi(state.pool, sport, mercato).some(([x]) => x.toLowerCase() === e.toLowerCase())).map((e) => [e, 0])];
  if (!voci.length) return "";
  const chip = (v, testo, on, n = "") => `<button type="button" class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-az="strat-esito" data-s="${esc(sport)}" data-m="${esc(mercato)}" data-v="${esc(v)}">${esc(testo)}${n !== "" ? ` <small>${n}</small>` : ""}</button>`;
  return `<div class="esiti-riga"><span class="esiti-nome">${esc(mercato)}</span><div class="chips">${chip("tutti", "Tutti", tutti)}${voci.map(([e, n]) => chip(e, e, scelti.some((x) => x.toLowerCase() === e.toLowerCase()), n)).join("")}</div></div>`;
}

// Cambia la strategia attiva e ridisegna la vista.
function aggiorna(patch, ridisegna = true) {
  const s = attiva(), nuova = normalizza({ ...s, ...patch });
  state.strat.elenco = state.strat.elenco.map((x) => (x === s ? nuova : x));
  state.strat.attiva = nuova.nome;
  state.proposte = null;
  salva();
  if (ridisegna) disegna.vista();
}
const valore = (k, v) => {
  if (k === "quotaMax") return Number(v) > QMAX ? SENZA_MAX : Number(v);
  if (k === "valoreMin") return v === "" ? null : Number(v);
  return ["evitaContrasti", "soloConQuota"].includes(k) ? v : k === "ordine" ? v : Number(v);
};
// Mentre si trascina un cursore si aggiornano solo il numero e il conteggio; al rilascio si ridisegna.
scritture["strat-cursore"] = (d, el) => {
  const v = valore(d.k, el.value), s = normalizza({ ...attiva(), [d.k]: v });
  document.querySelector(`[data-val="${d.k}"]`).textContent = d.k.startsWith("quota") ? fmtQ(v) : `${v}%`;
  $("strat-conta").textContent = `Con questi criteri oggi: ${conta(s)}`;
};
cambi["strat-campo"] = (d, el) => aggiorna({ [d.k]: valore(d.k, el.type === "checkbox" ? el.checked : el.value) });
cambi["strat-scegli"] = (d, el) => { state.strat.attiva = el.value; state.proposte = null; salva(); disegna.vista(); toast(`Strategia «${el.value}»`); };
azioni["strat-apri"] = () => { state.stratAperta = !state.stratAperta; disegna.vista(); };
azioni["strat-tipo"] = (d) => aggiorna({ tipi: cambia(attiva().tipi, d.s, d.v) });
azioni["strat-esito"] = (d) => aggiorna({ esiti: cambiaEsito(attiva().esiti, d.s, d.m, d.v) });
azioni["strat-nuova"] = async () => {
  const nome = await chiedi({ titolo: "Nuova strategia", testo: "Parte dai criteri di adesso: poi la cambi come vuoi.", campo: `${attiva().nome} (copia)`, ok: "Salva" });
  if (!nome) return;
  if (state.strat.elenco.some((x) => x.nome === nome)) { toast("Esiste già una strategia con questo nome"); return; }
  state.strat.elenco = [...state.strat.elenco, normalizza({ ...attiva(), nome })];
  state.strat.attiva = nome;
  salva();
  disegna.vista();
};
azioni["strat-rinomina"] = async () => {
  const s = attiva(), nome = await chiedi({ titolo: "Rinomina strategia", campo: s.nome, ok: "Rinomina" });
  if (!nome || nome === s.nome) return;
  if (state.strat.elenco.some((x) => x.nome === nome)) { toast("Esiste già una strategia con questo nome"); return; }
  aggiorna({ nome });
};
azioni["strat-elimina"] = async () => {
  const s = attiva(), prima = state.strat;
  state.strat = { attiva: prima.elenco.find((x) => x !== s).nome, elenco: prima.elenco.filter((x) => x !== s) };
  salva();
  disegna.vista();
  toast(`Strategia «${s.nome}» eliminata`, "Annulla", () => { state.strat = prima; salva(); disegna.vista(); });
};
