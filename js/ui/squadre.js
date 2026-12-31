// Le squadre di una partita: le maglie accanto ai nomi, l'immagine del loro sport, la riga di classifica.
import { esc, ico, state, linkPartita } from "./base.js";
import { magliaDi } from "../maglie.js";
import { SPORT } from "../alias.js";
import { rigaClassifica as rigaCalcio } from "../tutte.js";
import { rigaSquadraGen } from "../classifiche.js";
import { formatCell } from "../model.js";

const codice = (sport) => SPORT[String(sport ?? "").toLowerCase()] || "";
export const pallone = (sport, px = 40) => (sport === "misto" ? `<span class="tondo" style="--px:${px}px">${ico("crea")}</span>` : `<img class="pallone" src="img/pallone-${sport}.webp" alt="" width="${px}" height="${px}">`);

// Sagoma della maglia: maniche corte per calcio e pallavolo, canotta per il basket.
const SAGOMA = { calcio: "M8.2 3 3 5.8l1.8 5.4L7 10.4V21h10V10.4l2.2.8L21 5.8 15.8 3c-1.4 1.9-6.2 1.9-7.6 0Z",
  basket: "M7.2 3c.3 3.8-.5 5.8-2.2 7.8V21h14V10.8C17.3 8.8 16.5 6.8 16.8 3h-2.6c0 4.4-4.4 4.4-4.4 0Z" };
const disegnata = (sport, m) => `<svg class="maglia ${m ? "" : "ignota"}" viewBox="2 2 20 20" aria-hidden="true"><path d="${SAGOMA[sport === "basket" ? "basket" : "calcio"]}"${m ? ` style="fill:${esc(m[0])}"` : ""}/>${m ? `<path class="bordo" d="M8.6 3.1c1.4 1.8 5.4 1.8 6.8 0" style="stroke:${esc(m[1])}"/>` : ""}</svg>`;
function maglia(sport, squadra, lega) {
  const m = magliaDi(sport, squadra, lega);
  return Number.isInteger(m) ? `<i class="maglia vera ${sport}" style="--n:${m}" aria-hidden="true"></i>` : disegnata(sport, m);
}
export const squadreDi = (partita) => String(partita ?? "").split(" - ").map((x) => x.trim());
export function maglie(r) {
  const sport = codice(r.sport), [c, o] = squadreDi(r.partita);
  return sport && o ? `<span class="maglie">${maglia(sport, c, r.lega)}${maglia(sport, o, r.lega)}</span>` : "";
}
export const magliaSquadra = (sport, squadra, lega) => maglia(codice(sport), squadra, lega);
// Maglie, nomi (aprono la scheda) e sotto il resto.
export const nomiPartita = (r, sotto, chiave = r.ref) => `<div class="pt">${maglie(r)}<div class="pt-t">${chiave ? linkPartita(chiave, r.partita, r.partita) : esc(r.partita)}${sotto}</div></div>`;

// Riga di classifica di una squadra della partita, uguale per i tre sport; null se non si trova.
export function rigaClassifica(p, squadra) {
  const sport = codice(p.sport);
  if (sport === "calcio") {
    const r = rigaCalcio({ calcio: state.class, alias: state.aliasEff }, "calcio", p.lega, squadra);
    return r && { pos: r.pos, testo: `${r.pt} punti in ${r.g} · gol ${r.gf}-${r.gs}`, casa: r.casa, fuori: r.fuori, forma: r.forma, lega: r.lega, riga: r.riga, sport };
  }
  const x = rigaSquadraGen(state.class2[sport]?.leghe || [], sport, p.lega, squadra, state.aliasEff);
  if (!x) return null;
  const g = (c) => x.riga[x.lega.colonne.indexOf(c)] || "";
  return { pos: g("Pos"), testo: `${g("V")} vinte, ${g("P")} perse · ${x.lega.lega}`, casa: g("Casa"), fuori: g("Fuori"), forma: g("Forma"), lega: x.lega, riga: x.riga, sport };
}
export const formaHtml = (v) => { const f = formatCell("Form", v || "").text; return f ? `<span class="forma-box">${[...f].map((x) => `<span class="f f-${x}">${x}</span>`).join("")}</span>` : ""; };

// Le due squadre in classifica, sotto la riga aperta di una tabella.
export function classificaPartita(p) {
  const righe = squadreDi(p.partita).map((t) => [t, rigaClassifica(p, t)]).filter(([, c]) => c);
  if (!righe.length) return "";
  const leghe = [...new Set(righe.map(([, c]) => c.lega))];
  return `<div class="cl-partita"><div class="cl-testa"><b>In classifica</b>${leghe.map((l) => `<button type="button" class="lk" data-az="cerca-squadra" data-s="${righe[0][1].sport}" data-id="${esc(l.id)}">Apri la classifica${leghe.length > 1 ? ` ${esc(l.lega)}` : ""}</button>`).join("")}</div>
    <div class="cl-due">${righe.map(([t, c]) => `<div>${maglia(c.sport, t, p.lega)}<b class="cl-n">${esc(c.pos)}ª</b><span><b>${esc(t)}</b><small>${esc(c.testo)}</small></span>${formaHtml(c.forma)}</div>`).join("")}</div></div>`;
}

const NOMI = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo" };
// Fascia con l'immagine dello sport sopra una sezione.
export function fasciaSport(sport, sotto) {
  return NOMI[sport] ? `<div class="fascia-sport no-tel"><div><b>${NOMI[sport]}</b><small>${esc(sotto)}</small></div><img src="img/scena-${sport}.webp" alt=""></div>` : "";
}
