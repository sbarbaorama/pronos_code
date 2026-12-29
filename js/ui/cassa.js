// Riquadro «Puntata consigliata» nei riepiloghi di Crea bolletta: una riga per ogni conto di BankBet. I calcoli sono in js/cassa.js.
import { esc, state, load, save, azioni, cambi, disegna, fmtN, $ } from "./base.js";
import { contiCassa, consiglia, minimoDi, REGOLE, PERCENTUALI, TETTI } from "../cassa.js";
import { DEFAULT_URL } from "../bankbet.js";

const regole = { ...REGOLE, ...load("pronos.cassa", {}) };
const scelti = load("pronos.conti", {}); // il conto usato in ogni scheda
const euro = (v) => `${fmtN(v)} €`;
// Ogni scheda dice come si scrive la sua puntata: usaIn.set = (euro a pezzo) => ...
export const usaIn = {};
// Il conto scelto con «Usa», da mandare a BankBet; {} se in quella scheda non si e' scelto.
export const conConto = (scheda, params) => (scelti[scheda] ? { ...params, book: scelti[scheda] } : params);

function perche(c, x, { separate, sistema }) {
  const min = minimoDi(c.nome, sistema) * (separate || 1);
  if (x.motivo === "tetto" && !x.spesa) return `Oggi hai già giocato ${euro(c.oggi)}: il tetto è ${euro((c.saldo * regole.tetto) / 100)}. Per oggi basta.`;
  if (x.motivo === "tetto") return c.oggi ? `Ridotta: oggi hai già giocato ${euro(c.oggi)}` : `Ridotta al ${regole.tetto}% del conto, il tetto del giorno`;
  if (x.motivo === "piccolo") return `Il minimo è ${euro(min)}, troppo per questo conto: meglio meno giocate.`;
  if (x.motivo === "vuoto") return `Disponibili ${euro(Math.max(0, c.disponibile))}: non bastano.`;
  return x.motivo === "minimo" ? `È il minimo giocabile, il ${fmtN((x.spesa / c.saldo) * 100, 1)}% del conto` : `${fmtN((x.spesa / c.saldo) * 100, 1)}% del conto`;
}
// dati = quelli di consiglia(), con unita = "a colonna" o "a bolletta" quando i pezzi sono piu' di uno.
export function htmlCassa(scheda, dati = {}) {
  const testa = "<h3>Puntata consigliata</h3>", nuovo = `<a href="${DEFAULT_URL}#bankroll" target="_blank" rel="noopener">Aggiungi un conto in BankBet</a>`;
  if (!state.cassa) return `${testa}<p class="muted">Il saldo di BankBet non è ancora stato letto.</p>`;
  const conti = contiCassa(state.cassa);
  if (!conti.length) return `${testa}<p class="muted">In BankBet non c'è ancora un conto con un deposito. ${nuovo}</p>`;
  let gioca = false;
  const righe = conti.map((c) => {
    const x = consiglia(c, { ...dati, regole }), on = scelti[scheda] === c.nome;
    gioca ||= x.spesa > 0;
    return `<div class="ca-r${on ? " on" : ""}"><span><b>${esc(c.nome)}</b> <small>saldo ${euro(c.saldo)}</small><small>${perche(c, x, dati)}</small></span>
      ${x.spesa ? `<b class="ca-e">${euro(x.spesa)}${dati.pezzi > 1 ? `<small>${euro(x.pezzo)} ${dati.unita}</small>` : ""}</b>` : ""}<button type="button" aria-pressed="${on}" aria-label="${esc(`${x.spesa ? "Usa la puntata consigliata" : "Gioca"} con ${c.nome}`)}" data-az="cassa-usa" data-s="${scheda}" data-c="${esc(c.nome)}" data-v="${x.pezzo}">${x.spesa ? "Usa" : "Scegli"}</button></div>`;
  }).join("");
  const menu = (k, t, l) => `<label>${t}<select data-cambia="cassa-regola" data-k="${k}">${l.map((v) => `<option value="${v}"${regole[k] === v ? " selected" : ""}>${fmtN(v, v % 1 ? 1 : 0)}%</option>`).join("")}</select></label>`;
  return `${testa}<div class="ca">${righe}</div>${!gioca || dati.resa >= 1 ? "" : `<p class="nota">Puntata dimezzata: ${dati.resa > 0 ? "secondo i nostri numeri, in media questa giocata perde" : "manca una quota o una probabilità"}.</p>`}
    <details class="ca-re" data-g="cassa"${document.querySelector(".ca-re[open]") ? " open" : ""}><summary>Regole e conti</summary><div>${menu("perc", "Per giocata", PERCENTUALI)}${menu("tetto", "Al giorno, al massimo", TETTI)}</div>
    <p class="nota">Percentuali del saldo di ogni conto. Per un altro bookmaker registra un deposito in BankBet: il conto compare qui da solo. ${nuovo}</p></details>`;
}

const ridisegna = () => { if ($("pan-corpo").dataset.scheda) $("pan-corpo").dataset.forza = "1"; disegna.vista(); disegna.multipla(); };
azioni["cassa-usa"] = (d) => {
  scelti[d.s] = d.c;
  save("pronos.conti", scelti);
  if (Number(d.v) > 0) usaIn[d.s]?.(Number(d.v));
  ridisegna();
};
cambi["cassa-regola"] = (d, el) => { regole[d.k] = Number(el.value); save("pronos.cassa", regole); el.blur(); ridisegna(); };
