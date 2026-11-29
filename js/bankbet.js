// Link "nuova scommessa" di BankBet: stesso formato di core/bankbet.py (url) e core/bolletta_mista.py.
import { totalOdds, riepilogo, importo } from "./slip.js";

export const DEFAULT_URL = "https://sbarbaorama.github.io/bankbet/";
export const MAX_GAMBE = 20; // BankBet legge solo le prime 20

// Come urllib.parse.quote: lascia solo lettere, cifre e _.-~/
export function quote(s) {
  return encodeURIComponent(String(s))
    .replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())
    .replace(/%2F/g, "/");
}

export function buildUrl(params, base = DEFAULT_URL) {
  const clean = Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== "");
  const qs = clean.map(([k, v]) => `${quote(k)}=${quote(v)}`).join("&");
  return (base || DEFAULT_URL).split("#")[0] + "#new?" + qs;
}

const dd = (n) => String(n).padStart(2, "0");
const unici = (a) => [...new Set(a.filter(Boolean))];

// Parametri per la multipla scelta nell'app; la quota totale resta vuota se manca una quota. Con una gamba sola BankBet
// ignora "legs": si manda una singola con mercato e scelta.
export function slipParams(legs, now = new Date(), puntata = null) {
  const total = totalOdds(legs), known = total !== null, r = riepilogo(legs), st = importo(puntata);
  const oggi = `${now.getFullYear()}-${dd(now.getMonth() + 1)}-${dd(now.getDate())}`;
  const sports = unici(legs.map((l) => l.sp));
  const note = [known ? "" : legs.length === 1 ? "quota da inserire" : "quota da inserire per qualche evento",
    st ? `puntata prevista ${st.toFixed(2).replace(".", ",")} €` : ""].filter(Boolean).join(" · ");
  const uno = legs.length === 1 ? legs[0] : null;
  return {
    src: "pronos",
    sport: sports.length === 1 && legs.every((l) => l.sp) ? sports[0] : "Misto",
    ev: uno ? uno.e : `Multipla ${dd(now.getDate())}/${dd(now.getMonth() + 1)} (${legs.length} eventi)`,
    comp: uno ? uno.l || "" : unici(legs.map((l) => l.m)).join(" + "),
    mkt: uno ? uno.m : "",
    sel: uno ? uno.s : "",
    odds: known ? total.toFixed(2) : "",
    stake: st ? st.toFixed(2) : "",
    prob: r.prob === null ? "" : String(Math.round(r.prob * 10) / 10),
    date: legs.map((l) => String(l.q || "").slice(0, 10)).filter(Boolean).sort()[0] || oggi,
    tags: uno ? "singola app" : "multipla app",
    note,
    legs: uno ? "" : JSON.stringify(legs.map((l) => ({ e: l.e, m: l.m, s: l.s, o: Number(l.o) > 1 ? Math.round(l.o * 100) / 100 : 0 }))),
  };
}
