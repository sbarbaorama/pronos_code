// Le squadre di una partita: i loghi accanto ai nomi, l'immagine del loro sport, la riga di classifica.
import { esc, ico, state, linkPartita } from "./base.js";
import { scegliLogo, postoLogo, divisaDi } from "../loghi.js";
import { magliaSvg } from "../maglia.js";
import { SPORT, trovaAlias } from "../alias.js";
import { rigaClassifica as rigaCalcio } from "../tutte.js";
import { rigaSquadraGen } from "../classifiche.js";
import { formatCell } from "../model.js";

const codice = (sport) => SPORT[String(sport ?? "").toLowerCase()] || "";
export const pallone = (sport, px = 40) => (sport === "misto" ? `<span class="tondo" style="--px:${px}px">${ico("crea")}</span>` : `<img class="pallone" src="img/pallone-${sport}.webp" alt="" width="${px}" height="${px}">`);

// Chi non ha il logo ha una maglia neutra: maniche corte per calcio e pallavolo, canotta per il basket.
const SAGOMA = { calcio: "M8.2 3 3 5.8l1.8 5.4L7 10.4V21h10V10.4l2.2.8L21 5.8 15.8 3c-1.4 1.9-6.2 1.9-7.6 0Z",
  basket: "M7.2 3c.3 3.8-.5 5.8-2.2 7.8V21h14V10.8C17.3 8.8 16.5 6.8 16.8 3h-2.6c0 4.4-4.4 4.4-4.4 0Z" };
const neutra = (sport) => `<svg class="logo" viewBox="2 2 20 20" aria-hidden="true"><path d="${SAGOMA[sport === "basket" ? "basket" : "calcio"]}"/></svg>`;
// Il disegno di un logo scelto: quello fatto a mano (immagine o maglia), quello del club o la maglia neutra.
export function disegnoLogo(x, sport) {
  if (!x) return neutra(sport);
  if (x.mio) return x.mio.img ? `<i class="logo mio" aria-hidden="true"><img src="${esc(x.mio.img)}" alt=""></i>` : magliaSvg(x.mio.maglia);
  const [c, r] = postoLogo(x.club);
  return `<i class="logo vero" style="--x:${c};--y:${r}" aria-hidden="true"></i>`;
}
// Se nei pronostici la squadra ha un nome diverso, vale il logo di quella abbinata in classifica.
function trova(sport, squadra, lega) {
  const x = scegliLogo(sport, squadra, lega), a = x || !state.aliasEff ? null : trovaAlias(state.aliasEff, sport, lega, squadra);
  return x || (a ? scegliLogo(sport, a.squadra, a.lega) : null);
}
const logo = (sport, squadra, lega) => disegnoLogo(trova(sport, squadra, lega), sport);
export const squadreDi = (partita) => String(partita ?? "").split(" - ").map((x) => x.trim());
export function loghi(r) {
  const sport = codice(r.sport), [c, o] = squadreDi(r.partita);
  return sport && o ? `<span class="loghi">${logo(sport, c, r.lega)}${logo(sport, o, r.lega)}</span>` : "";
}
export const logoSquadra = (sport, squadra, lega) => logo(codice(sport), squadra, lega);
// La divisa di una squadra NBA, per le tabelle dei giocatori; senza immagine la canotta neutra.
export const divisaNba = (squadra) => { const x = divisaDi(squadra); return x ? `<i class="logo divisa" aria-hidden="true"><img src="${esc(x)}" alt=""></i>` : neutra("basket"); };
// Il nome di una squadra in classifica con il suo logo; "sotto" = campionato e forma, sul telefono.
export const nomeConLogo = (sport, squadra, lega, sotto = "") => `<span class="cl-logo">${logo(sport, squadra, lega)}<span>${esc(squadra)}${sotto}</span></span>`;
// Lo stesso nella pagina Classifiche, dove il nome apre la finestra del logo (js/ui/logo.js).
export function nomeApriLogo(sport, squadra, lega, sotto = "") {
  const c = scegliLogo(sport, squadra, lega);
  return `<button type="button" class="cl-logo cl-apri${c ? "" : " manca"}" data-az="logo" data-s="${sport}" data-n="${esc(squadra)}" data-l="${esc(lega)}" title="${esc(`${squadra}: ${c ? "cambia" : "aggiungi"} il logo o la maglia`)}">${disegnoLogo(c, sport)}<span>${esc(squadra)}${sotto}</span></button>`;
}
// Loghi, nomi (aprono la scheda) e sotto il resto.
export const nomiPartita = (r, sotto, chiave = r.ref) => `<div class="pt">${loghi(r)}<div class="pt-t">${chiave ? linkPartita(chiave, r.partita, r.partita) : esc(r.partita)}${sotto}</div></div>`;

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
    <div class="cl-due">${righe.map(([t, c]) => `<div>${logo(c.sport, t, p.lega)}<b class="cl-n">${esc(c.pos)}ª</b><span><b>${esc(t)}</b><small>${esc(c.testo)}</small></span>${formaHtml(c.forma)}</div>`).join("")}</div></div>`;
}

const NOMI = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo" };
// Fascia con l'immagine dello sport sopra una sezione.
export function fasciaSport(sport, sotto) {
  return NOMI[sport] ? `<div class="fascia-sport no-tel"><div><b>${NOMI[sport]}</b><small>${esc(sotto)}</small></div><img src="img/scena-${sport}.webp" alt=""></div>` : "";
}
