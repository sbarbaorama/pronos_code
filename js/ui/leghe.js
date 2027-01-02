// Filtro per campionato: il foglio con l'elenco dei campionati e la striscia del filtro attivo sopra le pagine.
import { eTennis } from "./tennis.js";
import { $, esc, ico, save, state, azioni, cambi, scritture, disegna, plur, nomeLega } from "./base.js";
import { nomeNudo } from "../leghe.js";

const SPORT = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo", "": "Senza partite ora" };
// pagine dove il filtro vale (lo Storico e le classifiche restano complete)
const VALE = ["oggi", "sezione", "costruttore"];
let cerca = "";

const norma = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ridisegna: anche l'elenco del foglio (serve solo se cambiano piu' caselle insieme, come con "Mostra tutti";
// dopo una spunta si aggiorna solo il conteggio, cosi' l'elenco non perde scorrimento e fuoco)
function imposta(scelti, ridisegna = true) {
  state.legheSel = [...new Set(scelti)];
  save("pronos.leghe", state.legheSel);
  disegna.ricalcola();
  if (!$("dlg-leghe").open) return;
  if (ridisegna) renderLeghe(); else conto();
}
const conto = () => { const n = state.legheSel.length; $("lg-conto").textContent = n ? plur(n, "campionato scelto", "campionati scelti") : "Tutti i campionati"; };

// Elenco del foglio: per sport, una casella per campionato con bandiera, paese e partite in programma.
export function renderLeghe() {
  const q = norma(cerca.trim()), sel = new Set(state.legheSel);
  const voci = state.elencoLeghe.filter((x) => !q || norma(`${nomeNudo(x.lega)} ${x.lega} ${x.paese}`).includes(q));
  const gruppi = Object.keys(SPORT).map((k) => [k, voci.filter((x) => x.sport === k)]).filter(([, v]) => v.length);
  $("lg-corpo").innerHTML = !state.elencoLeghe.length ? '<p class="vuoto">Nessun campionato: i dati non sono ancora arrivati.</p>'
    : !voci.length ? `<p class="vuoto">Nessun campionato con «${esc(cerca)}».</p>`
    : gruppi.map(([k, v]) => `<fieldset class="lg-gruppo"><legend>${k ? ico(k) : ""} ${SPORT[k]} <small>${plur(v.length, "campionato", "campionati")}</small></legend>${v.map((x) =>
      `<label class="lg-voce ${x.n ? "" : "spenta"}"><input type="checkbox" data-cambia="lega" value="${esc(x.lega)}" ${sel.has(x.lega) ? "checked" : ""}><span class="lg-nome">${esc(nomeLega(x.lega))}${x.paese ? `<small>${esc(x.paese)}</small>` : ""}</span><span class="n">${x.n ? plur(x.n, "partita", "partite") : "nessuna partita"}</span></label>`).join("")}</fieldset>`).join("");
  conto();
}

// Striscia sopra la pagina: quali campionati si stanno guardando, ognuno togliibile.
export function renderStriscia() {
  const n = state.legheSel.length, box = $("striscia-leghe");
  $("n-leghe").hidden = !n;
  $("n-leghe").textContent = n;
  $("b-leghe").classList.toggle("on", n > 0);
  $("b-leghe").setAttribute("aria-label", n ? `Campionati: ${plur(n, "scelto", "scelti")}` : "Campionati: tutti");
  // la striscia si vede solo col filtro attivo (il pulsante e' in alto)
  box.hidden = !VALE.includes(state.vista) || (state.vista === "sezione" && eTennis(state.sec)); // il tennis ha i suoi filtri
  box.classList.toggle("vuota", !n);
  if (box.hidden) { box.innerHTML = ""; return; }
  const nomi = state.legheSel.map(nomeNudo).join(", ");
  box.innerHTML = (n ? `<div class="lg-desk"><span class="et">Solo</span>${state.legheSel.map((l) => `<button type="button" class="chip on lg-chip" data-az="lega-togli" data-v="${esc(l)}" aria-label="Togli ${esc(nomeNudo(l))} dal filtro">${esc(nomeLega(l))} ${ico("chiudi")}</button>`).join("")}<button type="button" class="lk" data-az="leghe">Cambia</button><button type="button" class="lk" data-az="leghe-tutti">Mostra tutti</button></div>` : "")
    + `<div class="lg-tel"><button type="button" class="lg-apri ${n ? "on" : ""}" data-az="leghe" aria-haspopup="dialog">${ico("campionati")}<span>${n ? `<b>${esc(plur(n, "campionato", "campionati"))}</b> ${esc(nomi)}` : "Tutti i campionati"}</span></button>${n ? `<button type="button" class="icona lg-via" data-az="leghe-tutti" aria-label="Mostra tutti i campionati">${ico("chiudi")}</button>` : ""}</div>`;
}

azioni.leghe = () => {
  cerca = "";
  $("lg-cerca").value = "";
  renderLeghe();
  $("dlg-leghe").showModal();
};
azioni["leghe-tutti"] = () => imposta([]);
azioni["lega-togli"] = (d) => imposta(state.legheSel.filter((l) => l !== d.v));
cambi.lega = (d, el) => imposta(el.checked ? [...state.legheSel, el.value] : state.legheSel.filter((l) => l !== el.value), false);
scritture["leghe-cerca"] = (d, el) => { cerca = el.value; renderLeghe(); };
$("dlg-leghe").addEventListener("click", (e) => { if (e.target === $("dlg-leghe")) $("dlg-leghe").close(); });
