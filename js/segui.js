// Come sta andando ogni pronostico mentre si gioca: il risultato della partita (ESPN nel browser, live.json e live_volley.json della VM)
// e il giudizio sulla scelta. Le regole sono quelle della scheda Live (js/bankbet/diretta.js). Funzioni pure, usate da js/ui/segui.js.
import { trova, daVm, daVolley, andamento } from "./bankbet/diretta.js";

const SPORT = { calcio: "Calcio", basket: "Basket", volley: "Pallavolo", pallavolo: "Pallavolo" };
export const sportDi = (s) => SPORT[String(s ?? "").toLowerCase()] || "";

// Cerca le partite fra quelle lette: prima ESPN, che e' piu' fresca e ha i corner, poi la VM. Ogni partita si cerca una volta sola.
export function cercatore(espn, calcio, volley, ora = Date.now()) {
  const vm = [...daVm(calcio, ora), ...daVolley(volley, ora)], note = new Map();
  return ({ sport, quando, partita }) => {
    const sp = sportDi(sport), k = `${sp}|${quando}|${partita}`;
    if (!note.has(k)) {
      const chi = { evento: partita, sport: sp, data: String(quando ?? "").slice(0, 10), quando: String(quando ?? "") };
      note.set(k, trova(espn, chi) || trova(vm, chi));
    }
    return note.get(k);
  };
}

const dice = (x) => (x ? "won" : "lost");
// "Lakers over 112.5 punti": i punti di una squadra sola, che la scheda Live non ha.
function puntiSquadra(r, p) {
  const m = /^(.+) (over|under) (\d+(?:[.,]\d+)?) punti$/i.exec(r.selezione || ""), lato = m ? r.partita.split(" - ").indexOf(m[1]) : -1;
  if (lato < 0 || !p.punti) return null;
  const linea = Number(m[3].replace(",", ".")), over = /over/i.test(m[2]), n = p.punti[lato], su = n > linea, manca = Math.floor(linea - n) + 1;
  if (su || p.fase === "fine") return { stato: n === linea ? "void" : dice(su === over), serve: "" };
  return over ? { stato: "no", serve: manca === 1 ? "manca 1 punto" : `mancano ${manca} punti` } : { stato: "si", serve: `regge altri ${manca - 1} punti` };
}

// { stato, serve } di una scelta { sport, partita, mercato, selezione } con la sua partita p; null se non si puo' dire.
// stato: won, lost, void (decisi), si, no, pari, bilico (se finisse adesso). esito = quello gia' dato dalla VM: vale sempre lui.
export function comeVa(r, p, esito = null) {
  if (esito) return { stato: esito, serve: "" };
  if (!p || !r.selezione || p.fase === "pre" || p.fase === "stop") return null;
  if (r.mercato === "Punti squadra") return puntiSquadra(r, p);
  const { stato, serve } = andamento({ market: r.mercato, selection: r.selezione }, r.partita, p.sport, p);
  if (stato === "ignoto") return null;
  // corner e cartellini non si leggono dal punteggio: si dice quanti sono
  const n = { Corner: p.corner, Cartellini: p.cartellini }[r.mercato];
  return { stato, serve: n === undefined ? serve : [`${n} ${p.fase === "fine" ? "in tutto" : "finora"}`, serve].filter(Boolean).join(", ") };
}

// Quante scelte per stato, nell'ordine in cui si leggono; quelle senza giudizio in fondo.
const VOCI = [["won", "presa", "prese"], ["lost", "persa", "perse"], ["void", "rimborsata", "rimborsate"], ["si", "per ora sì"], ["no", "per ora no"], ["pari", "per ora rimborso"], ["bilico", "in equilibrio"]];
export function conta(stati) {
  const n = (k) => stati.filter((s) => s === k).length, senza = stati.filter((s) => !s).length;
  return [...VOCI.map(([k, uno, tanti = uno]) => [k, n(k), n(k) === 1 ? uno : tanti]), ["", senza, "senza risultato"]].filter(([, q]) => q);
}
