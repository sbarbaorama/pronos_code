// Colonne in piu' nelle tabelle delle sezioni e di "Tutte le partite": le colonne fisse restano, dal bottone
// «Colonne» si aggiungono gli altri dati della VM (in fondo, ordinabili). La scelta vale per sezione.
import { esc, state, save, load, maniglia, haLarghezze } from "./base.js";
import { MULTI, SQUADRA, COMBO, CARTELLINI, COLONNE_GRUPPI, CORNER_SQUADRE } from "../mercati.js";
import { VOCI } from "../linee.js";
import { FAVORITE } from "../favorite.js";
import { formatCell, label } from "../model.js";

state.colExtra = load("pronos.colextra", {});
// Data, lega e partita sono gia' nelle colonne fisse.
const GIA = /^(date|data|league|league_name|lega|campionato|partita|match|evento)$/i;

// Dati gia' nelle colonne fisse (Partita, Scelta, Prob., Quota, Valore, Pos.), tolti dall'elenco: restano in «Dettagli».
// In Doppia chance e Over / Under "Prob %" resta: puo' essere diversa da quella in tabella, che viene dalle scelte delle 10:30.
// Lo stesso per "Finale %" e "Valore %" in Favorita, se la partita e' anche in Segno 1 o 2 (la tabella mostra quelli di quella sezione).
const SQUADRE = /^(home|away|home_team|away_team|casa|ospite|pos\. casa|pos\. ospite)$/i;
const CANDIDATE = ["Mercato", "Selezione", "Quota", "Prob %", "Valore %"];
const RIPETUTE = {
  calcio_favorita: ["Segno", "Favorita", "Q.Bet365"], calcio_segno1: ["Segno", "Finale %", "Q.Bet365", "Valore %"], calcio_segno2: ["Segno", "Finale %", "Q.Bet365", "Valore %"],
  calcio_prime_ultime: ["H Rk", "A Rk", "Segno", "Finale %", "Q.Bet365", "Valore %"], calcio_quote_basse: ["Pick", "Squadra", "Quota"],
  calcio_doppia: ["Scelta", "Quota"], calcio_ou: ["Scelta", "Quota"], calcio_multigol: ["Scelta", "Prob %"],
  calcio_goal: ["Pick", "Prob %", "Q.Bet365", "Valore %"], calcio_primo_tempo: ["Scelta", "Prob %"], calcio_esatto: ["Scelta", "Prob %"],
  [SQUADRA]: ["Scelta", "Prob %"], [COMBO]: ["Scelta", "Prob %", "Segno"],
  // i gruppi cambiano da un multi esiti all'altro: come colonne non si leggerebbero, sono in «Dettagli»
  [MULTI]: ["Multi esiti", "Scelta", "Prob %", ...COLONNE_GRUPPI],
  calcio_candidate: CANDIDATE, basket_candidate: CANDIDATE, volley_candidate: CANDIDATE,
  basket_favorite: ["favorite", "favorite_team", "favorite_prob"], volley_giocate: ["game", "market", "pick", "p", "odds"],
  [FAVORITE]: ["Scelta", "Prob %", "Quota"],
};

// "Tutte le partite" mostra gia' quasi tutto: si aggiungono solo i dati delle sezioni tolte dal menu (sec.aggiunte).
// Una sezione con una voce scelta (linee.js) ha colonne sue: anche le colonne accese si ricordano a parte.
const idColonne = (sec) => (sec.linea ? `${sec.id}_linea` : sec.id);
export const disponibili = (sec) => (sec.tutte ? sec.aggiunte || [] : sec.colonne.filter((c) => !GIA.test(c) && !SQUADRE.test(c) && !(sec.linea ? ["Scelta", "Prob %", "Quota"] : RIPETUTE[sec.id] || []).includes(c)));
// Colonne accese di partenza, finche' non si tocca il menu: nei multi esiti la quota equa, da confrontare con quella di Sisal;
// nei corner quanti ne fanno e ne subiscono le due squadre.
const INIZIALI = { ...Object.fromEntries(Object.entries(VOCI).map(([id, v]) => [`${id}_linea`, v.accese])), [MULTI]: ["Quota equa"], [SQUADRA]: ["Quota equa"], [COMBO]: ["Quota equa"], calcio_corner: CORNER_SQUADRE, [CARTELLINI]: ["Cartellini attesi", "Arbitro", "Media arbitro", "Gare arbitro"], [FAVORITE]: ["Quota minima", "Bookmaker"] };
export const extraDi = (sec) => { const d = disponibili(sec); return (state.colExtra[idColonne(sec)] || INIZIALI[idColonne(sec)] || []).filter((c) => d.includes(c)); };
export const chiaveExtra = (c) => `x:${c}`;
export const eExtra = (k) => String(k).startsWith("x:");

export function cella(f) {
  if (f.cls.startsWith("badge")) return `<span class="${f.cls}">${esc(f.text)}</span>`;
  if (f.cls === "forma") return `<span class="forma-box">${[...f.text].map((c) => `<span class="f f-${c}">${c}</span>`).join("")}</span>`;
  return esc(f.text);
}

// Valore per ordinare: numero se lo e', altrimenti testo; vuoto = null.
export function valoreExtra(sec, riga, k) {
  const v = String(riga?.[sec.colonne.indexOf(String(k).slice(2))] ?? "").trim().replace(/^≈/, "").replace(/%$/, "");
  if (!v) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : v;
}

export function thExtra(sec, c, sort, az) {
  const k = chiaveExtra(c), on = sort.col === k, l = label(c);
  return `<th data-col="${esc(k)}" class="extra"${on ? ` aria-sort="${sort.dir === "asc" ? "ascending" : "descending"}"` : ""}><button type="button" class="th" data-az="${az}" data-c="${esc(k)}" title="Ordina per ${esc(l)}"><span>${esc(l)}</span><span class="fr">${on ? (sort.dir === "asc" ? "▲" : "▼") : "⇅"}</span></button>${maniglia(sec.id, k, l)}</th>`;
}

export function tdExtra(sec, riga, c) {
  const f = formatCell(c, riga?.[sec.colonne.indexOf(c)]);
  return `<td class="extra ${f.cls.startsWith("num") ? f.cls : f.cls === "forma" ? "cl-f" : ""}">${cella(f)}</td>`;
}

export function popColonne(sec) {
  const scelte = extraDi(sec), tutte = disponibili(sec);
  if (!tutte.length) return "";
  return `<details class="pop no-tel" id="colonne"><summary>Colonne${scelte.length ? ` <small>+${scelte.length}</small>` : ""}</summary><div class="pop-box">
    <div class="azioni">${scelte.length ? '<button type="button" class="piccolo" data-az="col-nessuna">Solo quelle fisse</button>' : ""}${haLarghezze(sec.id) ? '<button type="button" class="piccolo" data-az="larghezze">Larghezze originali</button>' : ""}</div>
    <span class="aiuto">Aggiungi in fondo alla tabella gli altri dati della VM. Trascina il bordo destro di un'intestazione per allargarla.</span>
    ${tutte.map((c) => `<label><input type="checkbox" data-cambia="col-extra" data-c="${esc(c)}" ${scelte.includes(c) ? "checked" : ""}> ${esc(label(c))}</label>`).join("")}</div></details>`;
}

export function cambiaExtra(sec, c) {
  const cur = extraDi(sec);
  state.colExtra[idColonne(sec)] = cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c];
  save("pronos.colextra", state.colExtra);
}
export function nessunaExtra(sec) { const k = idColonne(sec); if (INIZIALI[k]) state.colExtra[k] = []; else delete state.colExtra[k]; save("pronos.colextra", state.colExtra); }

// I riquadri a comparsa (Colonne) si aprono dal lato dove c'e' spazio: il bottone puo' stare a destra o, se l'intestazione
// va a capo, a sinistra.
document.addEventListener("toggle", (e) => {
  const d = e.target, box = d?.classList?.contains("pop") && d.open ? d.querySelector(".pop-box") : null;
  if (!box) return;
  box.style.left = ""; box.style.right = "";
  const r = box.getBoundingClientRect(), lato = d.closest(".centro")?.getBoundingClientRect() || { left: 0, right: innerWidth };
  if (r.left < lato.left + 4) { box.style.left = "0"; box.style.right = "auto"; }
  else if (r.right > Math.min(innerWidth, lato.right) - 4) { box.style.right = "0"; box.style.left = "auto"; }
}, true);
