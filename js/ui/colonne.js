// Colonne in piu' nelle tabelle delle sezioni e di "Tutte le partite": le colonne fisse restano, dal bottone
// «Colonne» si aggiungono gli altri dati della VM (in fondo, ordinabili). La scelta vale per sezione.
import { esc, state, save, load, maniglia, haLarghezze } from "./base.js";
import { formatCell, label } from "../model.js";

state.colExtra = load("pronos.colextra", {});
// Data, lega e partita sono gia' nelle colonne fisse.
const GIA = /^(date|data|league|league_name|lega|campionato|partita|match|evento)$/i;

// Dati gia' nelle colonne fisse (Partita, Scelta, Prob., Pos.), tolti dall'elenco sezione per sezione.
const RIPETUTE = { calcio_multigol: ["Home", "Away", "Pos. casa", "Pos. ospite", "Scelta", "Prob %"] };

export const disponibili = (sec) => sec.colonne.filter((c) => !GIA.test(c) && !RIPETUTE[sec.id]?.includes(c));
export const extraDi = (sec) => { const d = disponibili(sec); return (state.colExtra[sec.id] || []).filter((c) => d.includes(c)); };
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
  state.colExtra[sec.id] = cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c];
  save("pronos.colextra", state.colExtra);
}
export function nessunaExtra(sec) { delete state.colExtra[sec.id]; save("pronos.colextra", state.colExtra); }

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
