// Sezione «Meteo» del calcio: la previsione di ogni partita e la citta' da cui viene. Dove la VM non trova la citta' (o ne
// prende una sbagliata) si sceglie qui; l'abbinamento resta nel repo dati e la VM lo usa dal suo aggiornamento successivo.
import { $, esc, state, repo, azioni, scritture, warn, toast, disegna, linkPartita, vuoto, quandoHtml, plur, chipCoppe, chipInCorso, ico } from "./base.js";
import { filterRows, nomeGiorno, nomeLega, quanteInCorso } from "../model.js";
import { cercaLuoghi, salvaLuogo, corto, luogoTesto } from "../meteo.js";
import { messaggioErrore } from "../repo.js";
import { chiaveTutte } from "./tutte.js";

export const METEO = "meteo_calcio";
const ORARI = "alle 7:20 e poi ogni ora dalle 11:20 alle 20:20";
const casaDi = (r) => r.partita.split(" - ")[0].trim();

// La sezione nel menu, dalle stesse righe di "Tutte le partite"; null se la VM non manda ancora il meteo.
export function sezioneMeteo(righe) {
  const con = righe.filter((r) => r.meteo !== undefined);
  return con.length ? { id: METEO, titolo: "Meteo", sport: "calcio", tutte: con, colonne: ["Data", "Lega", "Partita"], righe: con.map((r) => [r.quando, r.lega, r.partita]) } : null;
}

// Una ricerca aperta alla volta: squadra (id), testo scritto e luoghi trovati (null = non ancora cercato).
let ricerca = null;
const chiudi = () => { ricerca = null; };

function cercatore(id, squadra) {
  const { testo, luoghi, attesa, errore } = ricerca;
  const esito = attesa ? '<p class="aiuto">Cerco…</p>' : errore ? `<p class="aiuto">${esc(errore)}</p>` : !luoghi ? "" : !luoghi.length ? '<p class="aiuto">Nessun luogo con questo nome. Prova a scriverlo in un altro modo, o la città più vicina.</p>'
    : `<div class="mt-luoghi">${luoghi.map((l, i) => `<button type="button" class="piccolo" data-az="mt-scegli" data-i="${i}">${esc(luogoTesto(l))}</button>`).join("")}</div>`;
  return `<div class="mt-cerca" data-id="${esc(id)}"><input type="search" data-scrivi="mt-testo" value="${esc(testo)}" aria-label="Città di ${esc(squadra)}" placeholder="Città o paese">
    <button type="button" class="piccolo primario" data-az="mt-cerca">Cerca</button><button type="button" class="piccolo" data-az="mt-chiudi">Chiudi</button></div>${esito}`;
}

export function renderMeteo(sec) {
  const box = $("v-sezione"), giorni = state.feed?.giorni || [];
  // sta scrivendo il nome di una citta': l'aggiornamento automatico non gli toglie il campo
  if (box.dataset.sec === sec.id && document.activeElement?.dataset?.scrivi === "mt-testo" && box.contains(document.activeElement)) return;
  if (state.day && !giorni.includes(state.day)) state.day = "";
  const rows = filterRows(sec, { day: state.day, q: state.q, senzaCoppe: state.senzaCoppe }).map(({ i }) => sec.tutte[i]);
  const scelto = (r) => state.luoghi.get(r.idCasa), aperta = (r, dove) => ricerca?.id === r.idCasa && ricerca.dove === dove;
  // una riga per squadra di casa, da tutte le partite: i filtri della pagina non nascondono quelle da sistemare
  const mancanti = [...new Map(sec.tutte.filter((r) => r.meteo?.manca && r.idCasa && !scelto(r)).map((r) => [r.idCasa, r])).values()];
  const daFare = mancanti.map((r) => `<li><span><b>${esc(casaDi(r))}</b> <small>${esc(nomeLega(r.lega))}${r.meteo.citta ? ` · città indicata: ${esc(r.meteo.citta)}` : ""}</small></span>
    ${aperta(r, "su") ? `<div>${cercatore(r.idCasa, casaDi(r))}</div>` : `<button type="button" class="piccolo primario" data-az="mt-apri" data-dove="su" data-id="${esc(r.idCasa)}">Scegli la città</button>`}</li>`).join("");
  const tempo = (r) => {
    const m = r.meteo;
    if (!m || m.manca) return `<span class="muted">${m && scelto(r) ? "Arriva al prossimo aggiornamento" : m ? "Città da scegliere" : "Non ancora disponibile"}</span>`;
    return `${m.cielo ? ico(m.cielo.icona, m.cielo.testo) : ""} ${esc(corto(m))}${m.avviso ? ` <span class="meteo-avv">${esc(m.avviso)}</span>` : ""}`;
  };
  const citta = (r) => {
    const s = scelto(r), ora = r.meteo && !r.meteo.manca ? r.meteo.citta : "";
    if (aperta(r, "giu")) return cercatore(r.idCasa, casaDi(r));
    const testo = s && s.nome !== ora ? `${ora ? `${esc(ora)} → ` : ""}<b>${esc(s.nome)}</b>` : esc(ora || "–");
    return `<span class="mt-citta">${testo}${r.idCasa ? ` <button type="button" class="piccolo" data-az="mt-apri" data-dove="giu" data-id="${esc(r.idCasa)}" aria-label="Cambia la città di ${esc(casaDi(r))}">Cambia</button>` : ""}</span>`;
  };
  const lista = rows.map((r) => `<li><div>${linkPartita(chiaveTutte(r), r.partita, r.partita)}<small>${quandoHtml(r.quando)} · ${esc(nomeLega(r.lega))}</small></div><div class="meteo">${tempo(r)}</div><div>${citta(r)}</div></li>`).join("");
  const fatti = [...state.luoghi].map(([id, l]) => `<li><span>${esc(l.squadra || id)} → <b>${esc(l.nome)}</b></span><button type="button" class="piccolo" data-az="mt-via" data-id="${esc(id)}">Annulla</button></li>`).join("");
  const aperti = box.querySelector("#mt-fatti")?.open;
  box.dataset.sec = sec.id;
  box.className = "vista calcio";
  box.innerHTML = `<div class="intestazione"><h2>Meteo</h2><span class="conteggio">${plur(rows.length, "partita", "partite")}</span>
    <div class="chips">${[["", "Tutti"], ...giorni.map((g) => [g, nomeGiorno(g)])].map(([g, x]) => `<button type="button" class="chip ${state.day === g ? "on" : ""}" data-az="giorno" data-g="${g}">${x}</button>`).join("")}</div>${chipCoppe(sec)}${chipInCorso(quanteInCorso(sec, state.day))}</div>
    ${daFare ? `<div class="card alias mt-fare"><h3>Città da abbinare (${mancanti.length})</h3><p class="aiuto">Scegli dove gioca in casa la squadra: vale per tutte le sue partite in casa, su ogni dispositivo.</p><ul>${daFare}</ul></div>` : ""}
    ${lista ? `<ul class="mt-lista">${lista}</ul>` : vuoto(state.q ? `Nessuna partita con «${esc(state.q)}».` : "Nessuna partita in questo giorno.")}
    ${fatti ? `<details class="card alias" id="mt-fatti" ${aperti ? "open" : ""}><summary>Città scelte a mano (${state.luoghi.size})</summary><ul>${fatti}</ul></details>` : ""}
    <p class="nota">Temperatura all'inizio, probabilità di pioggia e vento durante la partita. La VM aggiorna il meteo ${ORARI}: una città cambiata qui vale dal giro successivo. Non cambia i pronostici. Dati <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0).</p>`;
}

const fuoco = () => { const i = $("v-sezione").querySelector("[data-scrivi=mt-testo]"); i?.focus(); i?.select(); };
azioni["mt-apri"] = (d) => {
  const r = state.sections.find((s) => s.id === METEO)?.tutte.find((x) => x.idCasa === d.id);
  if (!r) return;
  ricerca = { id: d.id, dove: d.dove, squadra: casaDi(r), testo: state.luoghi.get(d.id)?.nome || r.meteo?.citta || "", luoghi: null };
  disegna.vista();
  fuoco();
};
azioni["mt-chiudi"] = () => { chiudi(); disegna.vista(); };
scritture["mt-testo"] = (d, el) => { if (ricerca) ricerca.testo = el.value; };
azioni["mt-cerca"] = async () => {
  const mia = ricerca;
  if (!mia || mia.testo.trim().length < 2) return;
  const ridisegna = () => { if (ricerca === mia) { document.activeElement?.blur?.(); disegna.vista(); } };
  Object.assign(mia, { attesa: true, errore: "", luoghi: null });
  ridisegna();
  try { mia.luoghi = await cercaLuoghi(mia.testo); } catch { mia.errore = "La ricerca non risponde: riprova tra poco."; }
  mia.attesa = false;
  ridisegna();
};
$("v-sezione").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset?.scrivi === "mt-testo") { e.preventDefault(); azioni["mt-cerca"](); } });

async function salva(id, valore) {
  try {
    state.luoghi = await salvaLuogo(repo(), id, valore);
    chiudi();
    disegna.vista();
    toast(valore ? `${valore.squadra}: ${valore.nome}. Il meteo arriva al prossimo aggiornamento della VM` : "Abbinamento tolto");
  } catch (e) { warn(`Città non salvata: ${messaggioErrore(e)}`); }
}
azioni["mt-scegli"] = (d) => { const l = ricerca?.luoghi?.[Number(d.i)]; if (l) salva(ricerca.id, { nome: l.nome, lat: l.lat, lon: l.lon, squadra: ricerca.squadra }); };
azioni["mt-via"] = (d) => salva(d.id, undefined);
